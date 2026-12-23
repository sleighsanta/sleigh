import { test } from "node:test";
import assert from "node:assert/strict";
import { cachedFlight } from "./flight";

function memory() {
  const m = new Map<string, string>();
  return { get: async (k: string) => m.get(k) ?? null, set: async (k: string, v: string) => void m.set(k, v), m };
}

test("concurrent requests share one build, later ones read the cache", async () => {
  const s = memory();
  let builds = 0;
  const read = cachedFlight("proof", 30, {
    ...s,
    build: async () => {
      builds++;
      await new Promise((r) => setTimeout(r, 20));
      return { ok: true, n: builds };
    },
    cacheable: (v) => v.ok,
  });
  const all = await Promise.all(Array.from({ length: 50 }, () => read()));
  assert.equal(builds, 1);
  assert.ok(all.every((x) => x.n === 1));
  await read();
  await read();
  assert.equal(builds, 1);
});

test("a failed read is returned but not cached, so the next request tries again", async () => {
  const s = memory();
  let builds = 0;
  const read = cachedFlight("proof", 30, { ...s, build: async () => ({ ok: ++builds > 1 }), cacheable: (v) => v.ok });
  assert.equal((await read()).ok, false);
  assert.equal(s.m.size, 0);
  assert.equal((await read()).ok, true);
  await read();
  assert.equal(builds, 2);
});

test("a thrown build releases the flight", async () => {
  const s = memory();
  let n = 0;
  const read = cachedFlight("proof", 30, {
    ...s,
    build: async () => {
      if (n++ === 0) throw new Error("down");
      return { ok: true };
    },
    cacheable: () => true,
  });
  await assert.rejects(read());
  assert.deepEqual(await read(), { ok: true });
});
