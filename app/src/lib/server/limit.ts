import "server-only";

/**
 * A best-effort limit per visitor, kept in this server instance's memory. It stops a careless bot from emptying
 * the sponsor on new bears; the sponsor's small balance stays the real cap. The limits are generous because many
 * phones on one mobile network share an address. Off in development, so testing is never blocked.
 */
const hits = new Map<string, number[]>();

/** The visitor's network address, as the host reports it. */
export function visitor(req: Request) {
  const fwd = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return fwd || req.headers.get("x-real-ip")?.trim() || "unknown";
}

/** Counts one use of `key` and says whether it is still within `max` uses per `windowMs`. */
export function allow(key: string, max: number, windowMs: number, now = Date.now()) {
  if (process.env.NODE_ENV !== "production") return true;
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  const ok = recent.length < max;
  if (ok) recent.push(now);
  hits.set(key, recent);
  if (hits.size > 50_000) hits.clear(); // never let the map grow without bound
  return ok;
}
