import { NextResponse } from "next/server";
import Stripe from "stripe";
import { getStripeClient } from "@/lib/stripe/server";
import { planFromPriceId, type PlanSlug } from "@/lib/stripe/plans";
import { getSubscriptionById, upsertSubscription } from "@/lib/subscriptions/db";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function getPeriodEndIso(value: unknown): string | null {
  const unix = (value as { current_period_end?: number | null })?.current_period_end;
  const itemUnix = (value as {
    items?: { data?: Array<{ current_period_end?: number | null }> };
  })?.items?.data?.[0]?.current_period_end;
  const resolvedUnix = unix ?? itemUnix;
  if (!resolvedUnix) return null;
  return new Date(resolvedUnix * 1000).toISOString();
}

export async function POST(req: Request) {
  const stripe = getStripeClient();
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!webhookSecret) {
    return NextResponse.json(
      { error: "Missing STRIPE_WEBHOOK_SECRET env var" },
      { status: 500 }
    );
  }

  const sig = req.headers.get("stripe-signature");
  if (!sig) {
    return NextResponse.json({ error: "Missing signature" }, { status: 400 });
  }

  const payload = await req.text();

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(payload, sig, webhookSecret);
  } catch {
    return NextResponse.json(
      { error: "Webhook signature verification failed" },
      { status: 400 }
    );
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        const subscriptionId = session.subscription as string | null;
        const userId = session.metadata?.user_id as string | undefined;
        const plan = session.metadata?.plan as PlanSlug | undefined;

        if (!subscriptionId || !userId || !plan) break;
        const stripeSub = await stripe.subscriptions.retrieve(subscriptionId);

        await upsertSubscription({
          id: subscriptionId,
          userId,
          plan,
          status: stripeSub.cancel_at_period_end ? "canceling" : "active",
          currentPeriodEnd: getPeriodEndIso(stripeSub),
        });
        break;
      }

      case "invoice.paid": {
        const invoice = event.data.object as Stripe.Invoice;
        // Stripe's Invoice typings don't always expose `subscription`, but
        // the webhook payload includes it for recurring invoices.
        const subscriptionId = (invoice as Stripe.Invoice & { subscription?: string | null })
          .subscription as string | null;

        type InvoiceLineWithPrice = {
          price?: { id?: string | null } | null;
          plan?: { id?: string | null } | null;
        };
        const firstLine = invoice.lines.data[0] as unknown as InvoiceLineWithPrice;
        const priceId = firstLine.price?.id ?? firstLine.plan?.id;
        if (!subscriptionId || !priceId) break;

        const plan = planFromPriceId(priceId);
        if (!plan) break;

        const existing = await getSubscriptionById(subscriptionId);
        if (!existing?.user_id) break;
        const stripeSub = await stripe.subscriptions.retrieve(subscriptionId);

        await upsertSubscription({
          id: subscriptionId,
          userId: existing.user_id,
          plan,
          status: stripeSub.cancel_at_period_end ? "canceling" : "active",
          currentPeriodEnd: getPeriodEndIso(stripeSub),
        });
        break;
      }

      case "customer.subscription.deleted": {
        const sub = event.data.object as Stripe.Subscription;
        const subscriptionId = sub.id;

        const userId =
          (sub.metadata?.user_id as string | undefined) ?? undefined;
        const existing =
          !userId && subscriptionId ? await getSubscriptionById(subscriptionId) : null;

        const itemsPriceId = sub.items.data[0]?.price?.id;
        const plan = itemsPriceId ? planFromPriceId(itemsPriceId) : null;
        if (!plan || !(userId ?? existing?.user_id)) break;

        await upsertSubscription({
          id: subscriptionId,
          userId: (userId ?? existing!.user_id) as string,
          plan,
          status: "canceled",
          currentPeriodEnd: sub.ended_at
            ? new Date(sub.ended_at * 1000).toISOString()
            : getPeriodEndIso(sub),
        });
        break;
      }

      case "customer.subscription.updated": {
        const sub = event.data.object as Stripe.Subscription;
        const subscriptionId = sub.id;
        const itemsPriceId = sub.items.data[0]?.price?.id;
        const plan = itemsPriceId ? planFromPriceId(itemsPriceId) : null;
        if (!plan) break;

        const existing = await getSubscriptionById(subscriptionId);
        const userId =
          (sub.metadata?.user_id as string | undefined) ?? existing?.user_id;
        if (!userId) break;

        const status = sub.cancel_at_period_end ? "canceling" : "active";
        await upsertSubscription({
          id: subscriptionId,
          userId,
          plan,
          status,
          currentPeriodEnd: getPeriodEndIso(sub),
        });
        break;
      }
    }
  } catch (err) {
    // Webhook should never fail just because our DB update encountered an issue.
    // Log the error for debugging.
    console.error("Stripe webhook handler error:", err);
  }

  return NextResponse.json({ received: true });
}

