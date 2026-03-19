"use client";

import { useRouter } from "next/navigation";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import { useState } from "react";

export default function SignOutButton() {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);

  async function onSignOut() {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    setSubmitting(true);
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
    setSubmitting(false);
  }

  return (
    <button
      type="button"
      onClick={onSignOut}
      className="btn-secondary px-3 py-2 text-sm disabled:opacity-60"
      disabled={submitting}
    >
      {submitting ? "Signing out..." : "Sign out"}
    </button>
  );
}

