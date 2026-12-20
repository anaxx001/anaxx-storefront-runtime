/** Shared UTC-safe 72-hour "new product" window. */
export const NEW_PRODUCT_WINDOW_MS = 72 * 60 * 60 * 1000;

export function isNewWithin72Hours(createdAt: unknown, now = Date.now()): boolean {
  if (typeof createdAt !== 'string' || !createdAt.trim()) return false;
  const timestamp = Date.parse(createdAt);
  return Number.isFinite(timestamp) && timestamp <= now && now - timestamp <= NEW_PRODUCT_WINDOW_MS;
}

export function newestFirst<T extends { created_at?: string | null }>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    const left = Date.parse(a.created_at || '');
    const right = Date.parse(b.created_at || '');
    return (Number.isFinite(right) ? right : 0) - (Number.isFinite(left) ? left : 0);
  });
}
