"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function ReactivateSubscriptionButton({
  canReactivate,
}: {
  canReactivate: boolean;
}) {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onReactivate() {
    if (!canReactivate) return;

    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/reactivate-subscription", { method: "POST" });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error ?? "Failed to reactivate subscription");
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
        className="btn-secondary px-4 py-2 text-sm disabled:opacity-60"
        onClick={onReactivate}
        disabled={!canReactivate || submitting}
      >
        {submitting ? "Reactivating..." : "Reactivate subscription"}
      </button>
      {error ? <p className="mt-2 text-sm text-red-700">{error}</p> : null}
    </div>
  );
}

