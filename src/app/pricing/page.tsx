import { createSupabaseServerClient } from "@/lib/supabase/server";
import PricingClient from "@/components/pricing/PricingClient";
import Link from "next/link";
import Image from "next/image";
import SignOutButton from "@/components/auth/SignOutButton";
import { getSubscriptionByUserId } from "@/lib/subscriptions/db";

export default async function PricingPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const subscription = user ? await getSubscriptionByUserId(user.id) : null;

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-4">
          <Link href="/pricing" className="text-sm font-semibold tracking-tight">
            <Image
              src="/logo-wordmark.svg"
              alt="BillingKit"
              width={170}
              height={34}
              priority
            />
          </Link>
          <div className="flex items-center gap-3 text-sm">
            <Link href="/pricing" className="muted hover:opacity-100">
              Pricing
            </Link>
            {user ? (
              <>
                <Link href="/account" className="btn-primary px-3 py-2 text-sm">
                  Dashboard
                </Link>
                <SignOutButton />
              </>
            ) : (
              <Link href="/login" className="btn-primary px-3 py-2 text-sm">
                Log in
              </Link>
            )}
          </div>
        </div>
      </header>

      <PricingClient
        isAuthed={!!user}
        currentPlan={subscription?.plan ?? null}
        subscriptionStatus={subscription?.status ?? null}
      />
    </div>
  );
}

