/**
 * The Content-Security-Policy, shared by next.config.ts (every response) and the proxy (pages of
 * the welcome address, where the configured panel addresses are read when the server starts).
 * A full policy (script-src with nonces) is a follow-up: a strict one breaks `next dev`, so for now
 * it only covers framing, plugins and form targets.
 * `formTargets`: other origins a form may post to — the panel addresses, for the sign-in handoff.
 */
export function contentSecurityPolicy(formTargets: readonly string[] = []): string {
  const targets = ["'self'", ...formTargets].join(" ");
  return `frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action ${targets}`;
}
