"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { SubscriptionStatus } from "@/lib/subscriptions/db";

const PRICING = [
  { slug: "starter", title: "Starter", priceLabel: "$9/month" },
  { slug: "pro", title: "Pro", priceLabel: "$29/month" },
] as const;

type PlanSlug = (typeof PRICING)[number]["slug"];

export default function PricingClient({
  isAuthed,
  currentPlan,
  subscriptionStatus,
}: {
  isAuthed: boolean;
  currentPlan: PlanSlug | null;
  subscriptionStatus: SubscriptionStatus | null;
}) {
  const router = useRouter();
  const [submittingPlan, setSubmittingPlan] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const hasActiveSubscription =
    subscriptionStatus === "active" || subscriptionStatus === "canceling";

  async function onSubscribe(plan: PlanSlug) {
    setError(null);

    if (!isAuthed) {
      router.push("/login");
      return;
    }

    try {
      setSubmittingPlan(plan);

      const res = await fetch("/create-checkout-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error ?? "Failed to create checkout session");
      }

      const data = (await res.json()) as { url?: string };
      if (!data.url) throw new Error("Missing checkout session URL");

      window.location.href = data.url;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unknown error");
    } finally {
      setSubmittingPlan(null);
    }
  }

  return (
    <main className="page-container py-14">
      <div className="mx-auto mb-12 max-w-2xl text-center">
        <p className="eyebrow">
          Simple SaaS Billing
        </p>
        <h1 className="page-title text-[2.25rem]">
          Pricing that grows with your product
        </h1>
        <p className="page-subtitle mx-auto text-base">
          Start fast with a clean billing experience users understand instantly.
          Upgrade any time from the account dashboard.
        </p>
      </div>

      <div className="mx-auto grid max-w-4xl gap-6 md:grid-cols-2">
        {PRICING.map((p) => {
          const isCurrentPlan = hasActiveSubscription && currentPlan === p.slug;
          const buttonLabel = isCurrentPlan
            ? "Current plan"
            : submittingPlan === p.slug
              ? "Preparing checkout..."
              : isAuthed
                ? "Subscribe now"
                : "Log in to subscribe";

          return (
            <div
              key={p.slug}
              className={`surface-card flex h-full flex-col p-6 ${p.slug === "pro" ? "ring-2 ring-indigo-300" : ""}`}
            >
            <div className="flex items-start justify-between gap-4 pb-4">
              <div>
                <h2 className="text-[1.35rem] font-semibold">{p.title}</h2>
                <p className="muted mt-1 text-sm">
                  {p.slug === "starter"
                    ? "Great for new products and early teams."
                    : "Best for scaling teams and serious growth."}
                </p>
              </div>
              {p.slug === "pro" ? (
                <span className="rounded-full bg-indigo-600 px-2.5 py-1 text-xs font-semibold text-white">
                  Popular
                </span>
              ) : isCurrentPlan ? (
                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                  Current plan
                </span>
              ) : null}
            </div>

            <div className="mb-6">
              <p className="text-[2.15rem] font-semibold tracking-tight">
                {p.slug === "starter" ? "$9" : "$29"}
                <span className="muted ml-1 text-sm font-medium">/month</span>
              </p>
            </div>

            <ul className="muted mb-6 min-h-30 space-y-2 text-sm">
              <li>Unlimited customers</li>
              <li>Secure card checkout</li>
              <li>Self-serve subscription management</li>
              {p.slug === "pro" ? (
                <li>Priority support</li>
              ) : (
                <li className="invisible">Priority support</li>
              )}
            </ul>

            <div className="mt-auto pt-1">
              <button
                className="btn-primary w-full px-4 py-2.5 text-sm disabled:opacity-60"
                onClick={() => onSubscribe(p.slug)}
                disabled={submittingPlan === p.slug || isCurrentPlan}
              >
                {buttonLabel}
              </button>
            </div>
            </div>
          );
        })}
      </div>

      {error ? (
        <div className="mx-auto mt-6 w-full max-w-4xl rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      ) : null}
    </main>
  );
}

