/* Seeded star field for the night scene: the same seed always gives the same sky, on the server and in the browser. */

/** Small deterministic generator (LCG). */
export function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const r1 = (n: number) => Math.round(n * 10) / 10;

export type Star = { x: number; y: number; r: number; d: number; warm: boolean };

/** Scattered stars inside a box, with a twinkle delay each. */
export function stars(n: number, box: { x: number; y: number; w: number; h: number }, seed: number): Star[] {
  const rand = rng(seed);
  return Array.from({ length: n }, () => ({
    x: r1(box.x + rand() * box.w),
    y: r1(box.y + rand() * box.h),
    r: r1(rand() < 0.12 ? 2 + rand() * 1.4 : 0.8 + rand() * 1.1),
    d: r1(rand() * 6),
    warm: rand() < 0.55,
  }));
}
