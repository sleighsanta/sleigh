/*
 * Read-through cache with single flight: concurrent callers share one in-flight build, a good result is cached for `ttlSec`,
 * and a result marked bad (for example "the chain did not answer") is returned but never cached. Storage is injected, so the
 * routes use the shared store and the tests use a map.
 */
export type FlightDeps<T> = {
  build: () => Promise<T>;
  get: (key: string) => Promise<string | null>;
  set: (key: string, value: string, ttlSec: number) => Promise<void>;
  cacheable: (value: T) => boolean;
};

export function cachedFlight<T>(key: string, ttlSec: number, deps: FlightDeps<T>) {
  let inflight: Promise<T> | null = null;
  return async function read(): Promise<T> {
    const hit = await deps.get(key).catch(() => null);
    if (hit) return JSON.parse(hit) as T;
    if (inflight) return inflight;
    inflight = (async () => {
      try {
        const v = await deps.build();
        if (deps.cacheable(v)) await deps.set(key, JSON.stringify(v), ttlSec).catch(() => undefined);
        return v;
      } finally {
        inflight = null;
      }
    })();
    return inflight;
  };
}
