import { getCollection, type CollectionKey } from 'astro:content';

// Published entries, newest first. Drafts appear only in `npm run dev`.
export async function published<C extends 'projects' | 'diary' | 'reviews'>(name: C & CollectionKey) {
  const all = await getCollection(name, ({ data }) => import.meta.env.DEV || import.meta.env.PUBLIC_SHOW_DRAFTS === "1" || !data.draft);
  return all.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
}

export const fmtDate = (d: Date) =>
  d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' });

export const stars = (r: number) => '★'.repeat(Math.floor(r)) + (r % 1 ? '½' : '');

export const categories = [
  { key: 'movie', slug: 'movies', label: 'Movies' },
  { key: 'music', slug: 'music', label: 'Music' },
  { key: 'clothes', slug: 'clothes', label: 'Clothes' },
] as const;
export const catSlug = (key: string) => categories.find((c) => c.key === key)!.slug;
