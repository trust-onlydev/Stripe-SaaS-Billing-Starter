import { NextResponse } from "next/server";
import { getStripeClient } from "@/lib/stripe/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSubscriptionByUserId, upsertSubscription } from "@/lib/subscriptions/db";

function getPeriodEndIso(value: unknown): string | null {
  const unix = (value as { current_period_end?: number | null })?.current_period_end;
  const itemUnix = (value as {
    items?: { data?: Array<{ current_period_end?: number | null }> };
  })?.items?.data?.[0]?.current_period_end;
  const resolvedUnix = unix ?? itemUnix;
  if (!resolvedUnix) return null;
  return new Date(resolvedUnix * 1000).toISOString();
}

export async function POST() {
  const stripe = getStripeClient();
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const subscription = await getSubscriptionByUserId(user.id);
  if (!subscription) {
    return NextResponse.json(
      { error: "No subscription found for this user" },
      { status: 400 }
    );
  }

  const stripeSubscriptionId = subscription.id;

  const stripeSub = await stripe.subscriptions.update(stripeSubscriptionId, {
    cancel_at_period_end: true,
  });

  await upsertSubscription({
    id: stripeSub.id,
    userId: user.id,
    plan: subscription.plan,
    status: stripeSub.cancel_at_period_end ? "canceling" : "active",
    currentPeriodEnd: getPeriodEndIso(stripeSub),
  });

  return NextResponse.json({ ok: true });
}

