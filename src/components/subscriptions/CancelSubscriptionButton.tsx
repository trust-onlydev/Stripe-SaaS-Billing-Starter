"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function CancelSubscriptionButton({
  canCancel,
}: {
  canCancel: boolean;
}) {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onCancel() {
    if (!canCancel) return;
    const ok = window.confirm(
      "Cancel your subscription? You'll keep access until the end of the billing period."
    );
    if (!ok) return;

    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/cancel-subscription", { method: "POST" });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error ?? "Failed to cancel subscription");
      }
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unknown error");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <button
        className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-60"
        onClick={onCancel}
        disabled={!canCancel || submitting}
      >
        {submitting ? "Canceling..." : "Cancel subscription"}
      </button>
      {error ? (
        <p className="mt-2 text-sm text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}

