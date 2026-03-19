export type PlanSlug = "starter" | "pro";

const starterPriceId = process.env.STRIPE_PRICE_STARTER_ID;
const proPriceId = process.env.STRIPE_PRICE_PRO_ID;

export const STRIPE_PRICE_IDS: Record<PlanSlug, string> = {
  starter: starterPriceId!,
  pro: proPriceId!,
};

export const PLANS: Array<{
  slug: PlanSlug;
  name: string;
  priceLabel: string;
}> = [
  { slug: "starter", name: "Starter", priceLabel: "$9/month" },
  { slug: "pro", name: "Pro", priceLabel: "$29/month" },
];

export function planFromPriceId(priceId: string): PlanSlug | null {
  const entries = Object.entries(STRIPE_PRICE_IDS) as Array<[PlanSlug, string]>;
  for (const [slug, configuredPriceId] of entries) {
    if (configuredPriceId === priceId) return slug;
  }
  return null;
}

