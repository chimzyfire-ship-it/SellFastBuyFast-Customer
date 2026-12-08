export const LEGACY_CATEGORY_ALIASES: Record<string, { name: string; icon: string; roots: string[] }> = {
  'home-office': { name: 'Home & Office', icon: 'business-outline', roots: ['home', 'kitchen', 'office'] },
  'home-living': { name: 'Home & Living', icon: 'home-outline', roots: ['home'] },
  'health-beauty': { name: 'Health & Beauty', icon: 'sparkles-outline', roots: ['health', 'beauty'] },
};

export function categorySlugsForFilter(slug: string): string[] {
  return LEGACY_CATEGORY_ALIASES[slug]?.roots ?? [slug];
}
