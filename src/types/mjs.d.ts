/**
 * Ambient types for the plain-JS modules the runtime ships at the edge.
 *
 * tsconfig has allowJs off (the worker is TS, and a JS file would only be
 * typechecked by accident), so Cloudflare-only modules written in .mjs carry
 * no inference. Declaring the exact export surface here keeps callers typed
 * instead of silently `any`, without turning on allowJs for the whole repo.
 */
declare module '*headers.mjs' {
  export function headersFor(opts: { clientFile: string; cssFile?: string | null }): string;
  export const HEADERS: string;
}
