"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import Link from "next/link";

export default function SignupPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    async function checkSession() {
      const { data } = await supabase.auth.getSession();
      if (data.session) router.replace("/account");
    }
    checkSession();
  }, [router]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setSubmitting(false);
      setError("Supabase env vars are not configured.");
      return;
    }

    const { error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
    });

    setSubmitting(false);

    if (error) {
      setError(error.message);
      return;
    }

    // If email confirmations are disabled, we will be redirected by the session effect.
    router.push("/login");
  }

  return (
    <main className="app-shell flex min-h-screen items-center justify-center px-4 py-12">
      <div className="surface-card w-full max-w-md p-8 sm:p-9">
        <div className="mb-6">
          <p className="eyebrow">
            Get started
          </p>
          <h1 className="page-title text-[1.9rem] leading-9">
            Create your account
          </h1>
          <p className="page-subtitle mt-2 max-w-none">
            Set up billing in minutes and subscribe to your plan instantly.
          </p>
        </div>

        <form className="flex flex-col gap-4" onSubmit={onSubmit}>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">Email</span>
            <input
              className="input"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">Password</span>
            <input
              className="input"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
            />
          </label>

          {error ? (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {error}
            </div>
          ) : null}

          <button
            className="btn-primary mt-1 px-4 py-2.5 text-sm disabled:opacity-60"
            type="submit"
            disabled={submitting}
          >
            {submitting ? "Creating..." : "Create account"}
          </button>
        </form>

        <p className="muted mt-6 text-center text-sm">
          Already have an account?{" "}
          <Link className="font-semibold hover:underline" href="/login">
            Log in
          </Link>
        </p>
      </div>
    </main>
  );
}

