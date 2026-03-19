import { NextResponse } from "next/server";
import { getStripeClient } from "@/lib/stripe/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { STRIPE_PRICE_IDS, type PlanSlug } from "@/lib/stripe/plans";

function isValidPlan(value: unknown): value is PlanSlug {
  return value === "starter" || value === "pro";
}

export async function POST(req: Request) {
  const stripe = getStripeClient();
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await req.json().catch(() => null)) as
    | { plan?: unknown }
    | null;

  if (!body?.plan || !isValidPlan(body.plan)) {
    return NextResponse.json({ error: "Invalid plan" }, { status: 400 });
  }

  const plan = body.plan;
  const priceId = STRIPE_PRICE_IDS[plan];
  if (!priceId) {
    return NextResponse.json(
      { error: "Stripe price IDs are not configured" },
      { status: 500 }
    );
  }
  if (!priceId.startsWith("price_")) {
    return NextResponse.json(
      {
        error:
          "Invalid Stripe Price ID. Use a `price_...` value (not `prod_...`) in STRIPE_PRICE_STARTER_ID/STRIPE_PRICE_PRO_ID.",
      },
      { status: 400 }
    );
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL;
  if (!appUrl) {
    return NextResponse.json(
      { error: "Missing NEXT_PUBLIC_APP_URL env var" },
      { status: 500 }
    );
  }

  // Create a subscription checkout session and persist plan/user info
  // via Stripe metadata for the webhook handler.
  let session;
  try {
    session = await stripe.checkout.sessions.create({
      mode: "subscription",
      payment_method_types: ["card"],
      line_items: [{ price: priceId, quantity: 1 }],
      metadata: {
        user_id: user.id,
        plan,
      },
      subscription_data: {
        metadata: {
          user_id: user.id,
          plan,
        },
      },
      success_url: `${appUrl}/account?checkout_session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${appUrl}/pricing`,
    });
  } catch {
    return NextResponse.json(
      {
        error:
          "Stripe checkout session creation failed. Verify STRIPE_SECRET_KEY and that STRIPE_PRICE_* values are valid `price_...` IDs in the same Stripe mode (test/live).",
      },
      { status: 500 }
    );
  }

  if (!session.url) {
    return NextResponse.json(
      { error: "Stripe did not return a checkout URL" },
      { status: 500 }
    );
  }

  return NextResponse.json({ url: session.url });
}

