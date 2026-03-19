import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { type PlanSlug } from "@/lib/stripe/plans";

export type SubscriptionStatus = "active" | "canceling" | "canceled";

export async function upsertSubscription(args: {
  id: string; // Stripe subscription id
  userId: string;
  plan: PlanSlug;
  status: SubscriptionStatus;
  currentPeriodEnd: string | null;
}) {
  const { id, userId, plan, status, currentPeriodEnd } = args;

  const supabaseAdmin = createSupabaseAdminClient();
  const { error } = await supabaseAdmin.from("subscriptions").upsert(
    {
      id,
      user_id: userId,
      plan,
      status,
      current_period_end: currentPeriodEnd,
    },
    { onConflict: "id" }
  );

  if (error) throw error;
}

export async function getSubscriptionByUserId(userId: string) {
  const supabaseAdmin = createSupabaseAdminClient();
  const { data, error } = await supabaseAdmin
    .from("subscriptions")
    .select("id, user_id, plan, status, current_period_end")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  return data;
}

export async function getSubscriptionById(subscriptionId: string) {
  const supabaseAdmin = createSupabaseAdminClient();
  const { data, error } = await supabaseAdmin
    .from("subscriptions")
    .select("id, user_id, plan, status, current_period_end")
    .eq("id", subscriptionId)
    .maybeSingle();

  if (error) throw error;
  return data;
}

