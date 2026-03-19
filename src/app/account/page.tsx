import Link from "next/link";
import { redirect } from "next/navigation";
import Image from "next/image";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSubscriptionByUserId, upsertSubscription } from "@/lib/subscriptions/db";
import CancelSubscriptionButton from "@/components/subscriptions/CancelSubscriptionButton";
import ReactivateSubscriptionButton from "@/components/subscriptions/ReactivateSubscriptionButton";
import SignOutButton from "@/components/auth/SignOutButton";
import { getStripeClient } from "@/lib/stripe/server";
import { planFromPriceId, type PlanSlug } from "@/lib/stripe/plans";

export const dynamic = "force-dynamic";

function formatDateLabel(value: string | null | undefined) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(date);
}

function getPeriodEndIso(value: unknown): string | null {
  const unix = (value as { current_period_end?: number | null })?.current_period_end;
  const itemUnix = (value as {
    items?: { data?: Array<{ current_period_end?: number | null }> };
  })?.items?.data?.[0]?.current_period_end;
  const resolvedUnix = unix ?? itemUnix;
  if (!resolvedUnix) return null;
  return new Date(resolvedUnix * 1000).toISOString();
}

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ checkout_session_id?: string }>;
}) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { checkout_session_id: checkoutSessionId } = await searchParams;
  let subscription = await getSubscriptionByUserId(user.id);

  // Fallback sync path: when returning from Stripe checkout, sync subscription
  // immediately even if webhook delivery is delayed.
  if (checkoutSessionId) {
    try {
      const stripe = getStripeClient();
      const session = await stripe.checkout.sessions.retrieve(checkoutSessionId, {
        expand: ["subscription", "line_items.data.price"],
      });

      const stripeSubscriptionId =
        typeof session.subscription === "string"
          ? session.subscription
          : session.subscription?.id;

      if (stripeSubscriptionId) {
        // Prefer canonical status/period fields from the Stripe subscription object.
        const stripeSub =
          session.subscription && typeof session.subscription !== "string"
            ? session.subscription
            : await stripe.subscriptions.retrieve(stripeSubscriptionId);

        const priceIdFromSub = stripeSub.items.data[0]?.price?.id;
        const priceIdFromLineItem = session.line_items?.data?.[0]?.price?.id;
        const metadataPlan = session.metadata?.plan as PlanSlug | undefined;
        const plan =
          metadataPlan ??
          (priceIdFromSub ? planFromPriceId(priceIdFromSub) : null) ??
          (priceIdFromLineItem ? planFromPriceId(priceIdFromLineItem) : null);

        if (!plan) {
          throw new Error("Unable to map Stripe price to known plan");
        }

        const stripeStatus = stripeSub.cancel_at_period_end
          ? "canceling"
          : "active";

        await upsertSubscription({
          id: stripeSubscriptionId,
          userId: user.id,
          plan,
          status: stripeStatus,
          currentPeriodEnd: getPeriodEndIso(stripeSub),
        });
        subscription = await getSubscriptionByUserId(user.id);
      }
    } catch (err) {
      // Keep webhook as fallback, but log why immediate sync failed.
      console.error("Account checkout sync failed:", err);
    }
  }

  // Clear Stripe return query params and force one clean re-render with fresh data.
  if (checkoutSessionId && subscription) {
    redirect("/account");
  }

  const statusClass = subscription
    ? subscription.status === "active"
      ? "status-active"
      : subscription.status === "canceling"
        ? "status-canceling"
        : "status-canceled"
    : "";
  const periodEndLabel = formatDateLabel(subscription?.current_period_end);

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <Link href="/pricing" className="text-sm font-semibold tracking-tight">
              <Image
                src="/logo-wordmark.svg"
                alt="BillingKit"
                width={170}
                height={34}
                priority
              />
            </Link>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <Link href="/pricing" className="muted hover:opacity-100">
              Pricing
            </Link>
            <SignOutButton />
          </div>
        </div>
      </header>

      <main className="page-container py-10">
        <h1 className="page-title">Account</h1>
        <p className="page-subtitle">
          Manage plan details, billing status, and subscription lifecycle.
        </p>

        {!subscription ? (
          <div className="surface-card mt-6 max-w-2xl p-6">
            <h2 className="text-lg font-semibold">No subscription yet</h2>
            <p className="muted mt-1 text-sm">
              Pick a plan on the pricing page to get started.
            </p>
            <Link
              href="/pricing"
              className="btn-primary mt-4 inline-flex px-4 py-2 text-sm"
            >
              View pricing
            </Link>
          </div>
        ) : (
          <div className="mt-7 grid gap-5 md:grid-cols-3">
            <div className="surface-card p-5">
              <p className="muted text-sm">Signed in as</p>
              <p className="mt-1 truncate text-sm font-semibold">{user.email}</p>
            </div>
            <div className="surface-card p-5">
              <p className="muted text-sm">Current plan</p>
              <p className="mt-1 text-xl font-semibold">
                {subscription.plan === "starter" ? "Starter" : "Pro"}
              </p>
            </div>
            <div className="surface-card p-5">
              <p className="muted text-sm">Subscription status</p>
              <div className="mt-2">
                <span className={`status-badge ${statusClass}`}>{subscription.status}</span>
              </div>
              {periodEndLabel ? (
                <p className="muted mt-2 text-xs">
                  {subscription.status === "canceling"
                    ? `Access ends on ${periodEndLabel}`
                    : `Renews on ${periodEndLabel}`}
                </p>
              ) : null}
            </div>
          </div>
        )}

        {subscription ? (
          <div className="surface-card mt-6 max-w-2xl p-6">
            <h2 className="text-lg font-semibold">Billing actions</h2>
            <p className="muted mt-1 text-sm">
              Canceling keeps access until the end of your current billing period.
            </p>
            <div className="mt-5 border-t border-[var(--border)] pt-5">
              {subscription.status === "canceling" ? (
                <ReactivateSubscriptionButton canReactivate />
              ) : (
                <CancelSubscriptionButton canCancel={subscription.status === "active"} />
              )}
            </div>
          </div>
        ) : null}
      </main>
    </div>
  );
}

