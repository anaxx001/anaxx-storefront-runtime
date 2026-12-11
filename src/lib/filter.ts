/**
 * Catalogue filtering. Pure, shared by the server (tests, no-JS fallbacks) and
 * the client bundle, so the search box and the category chips can never drift
 * apart: the browser runs exactly the function the unit tests exercise.
 *
 * Rules:
 *   - matching is case-insensitive and substring, over NAME and CATEGORY only
 *   - an empty (or whitespace) query matches everything, so clearing the box
 *     restores the full grid exactly as it was served
 *   - category and query are ANDed, so a chip plus a search narrows twice
 */

export interface Filterable {
  name: string;
  category: string;
}

export const ALL_CATEGORIES = 'all';

export function normaliseQuery(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().toLowerCase();
}

export function normaliseCategory(raw: unknown): string {
  if (typeof raw !== 'string') return ALL_CATEGORIES;
  const value = raw.trim();
  return value ? value : ALL_CATEGORIES;
}

/** Query matches the name or the category. Empty query matches everything. */
export function matchesQuery(item: Filterable, query: string): boolean {
  const q = normaliseQuery(query);
  if (!q) return true;
  const name = (item.name || '').toLowerCase();
  const category = (item.category || '').toLowerCase();
  return name.includes(q) || category.includes(q);
}

/** 'all' (or empty) matches every category; comparison is case-insensitive. */
export function matchesCategory(item: Filterable, category: string): boolean {
  const c = normaliseCategory(category);
  if (c === ALL_CATEGORIES) return true;
  return (item.category || '').toLowerCase() === c.toLowerCase();
}

export interface FilterOptions {
  query?: string;
  category?: string | null;
}

export function matchesFilter(item: Filterable, opts: FilterOptions = {}): boolean {
  return matchesCategory(item, opts.category ?? ALL_CATEGORIES) && matchesQuery(item, opts.query ?? '');
}

export function filterItems<T extends Filterable>(items: readonly T[], opts: FilterOptions = {}): T[] {
  return items.filter((item) => matchesFilter(item, opts));
}

/** Status line under the grid. Says which filter is on, and never lies about it. */
export function filterStatus(shown: number, total: number, opts: FilterOptions = {}): string {
  const q = normaliseQuery(opts.query);
  const category = normaliseCategory(opts.category);
  const noun = shown === 1 ? 'piece' : 'pieces';
  if (q && category !== ALL_CATEGORIES) return `${shown} of ${total} ${noun} in ${category} matching "${q}"`;
  if (q) return `${shown} of ${total} ${noun} matching "${q}"`;
  if (category !== ALL_CATEGORIES) return `${shown} ${noun} in ${category}`;
  return `Showing all ${total} ${noun}`;
}
