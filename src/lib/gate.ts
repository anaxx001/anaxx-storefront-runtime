/**
 * Publishing gate.
 *
 * A storefront may only be rendered publicly when the store row says it is
 * `live`. Everything else - draft, archived, an abandoned status string, or a
 * row that came back without a status at all - is refused, because the anon
 * role is the only credential the runtime holds and a missing status is a
 * configuration failure, not a permission.
 *
 * `?preview=1` is the single explicit escape hatch for unpublished rows. It is
 * deliberately a separate function so the decision is unit-testable and cannot
 * drift back into an inline `store.status &&` check that fails open.
 */
export type StoreGateReason = 'live' | 'unpublished' | 'unknown-status';

export interface StoreGate {
  allow: boolean;
  reason: StoreGateReason;
  /** Human label used by the unavailable page. */
  status: string;
}

export function storeGate(status: string | null | undefined, preview: boolean): StoreGate {
  const value = typeof status === 'string' ? status.trim().toLowerCase() : '';

  if (value === 'live') return { allow: true, reason: 'live', status: 'live' };

  if (!value) return { allow: false, reason: 'unknown-status', status: 'unavailable' };

  return { allow: preview, reason: 'unpublished', status: value };
}
