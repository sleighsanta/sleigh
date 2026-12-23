import { test } from "node:test";
import assert from "node:assert/strict";
import { ASSETS } from "@/config/assets";
import { XMAS_2026 } from "@/lib/sleigh";
import { defaultSchedule, leftUntil, stagesOf, utcStamp } from "@/lib/schedule";
import { checkManifest, parseHandoff } from "@/lib/manifest";
import { demoDraw, demoMembers, seedFromText } from "@/lib/loopDemo";

const DEC22 = Date.UTC(2026, 11, 22, 12, 0, 0) / 1000;

test("default schedule: before Christmas the exchange delivers 25 Dec 00:00 UTC, joining closes 24 h earlier", () => {
  assert.deepEqual(defaultSchedule(DEC22), { join: XMAS_2026 - 86400, deliver: XMAS_2026 });
  assert.equal(utcStamp(XMAS_2026 - 86400), "24 Dec 2026, 00:00 UTC");
});

test("default schedule: on 24 Dec joining closes one hour before delivery", () => {
  const t = XMAS_2026 - 5 * 3600;
  assert.deepEqual(defaultSchedule(t), { join: XMAS_2026 - 3600, deliver: XMAS_2026 });
});

test("default schedule after Christmas moves forward and stays valid (never a dead date)", () => {
  const t = XMAS_2026 + 3 * 86400 + 1234;
  const s = defaultSchedule(t);
  assert.ok(s.join >= t + 600);
  assert.equal(s.deliver - s.join, 86400);
  const st = stagesOf(t);
  assert.deepEqual(st.map((x) => x.key), ["create", "join", "reveal", "deliver"]);
  assert.ok(st.every((x, i) => i === 0 || x.at >= st[i - 1].at));
});

test("leftUntil formats the time left and is null once passed", () => {
  assert.equal(leftUntil(100 + 2 * 86400 + 4 * 3600, 100), "2 d 4 h");
  assert.equal(leftUntil(100 + 3 * 3600 + 600, 100), "3 h 10 min");
  assert.equal(leftUntil(100, 100), null);
});

test("manifest: totals per asset, only valid rows are ready, own address refused", () => {
  const me = "0x1111111111111111111111111111111111111111";
  const r = checkManifest(
    [
      { to: "0x2222222222222222222222222222222222222222", amount: "10", symbol: "USDG" },
      { to: "0x3333333333333333333333333333333333333333", amount: "2.5", symbol: "USDG" },
      { to: me, amount: "1", symbol: "NVDA" },
      { to: "", amount: "", symbol: "USDG" },
      { to: "0xabc", amount: "1.1234567", symbol: "USDG" },
    ],
    ASSETS,
    me,
  );
  assert.equal(r.filled, 4);
  assert.equal(r.ready, 2);
  assert.equal(r.allReady, false);
  const usdg = r.totals.find((t) => t.asset.symbol === "USDG");
  assert.equal(usdg?.sum, 12_500_000n);
  assert.equal(usdg?.rows, 2);
  assert.equal(r.totals.find((t) => t.asset.symbol === "NVDA")?.sum, 10n ** 18n);
});

test("handoff parsing drops malformed rows and unknown assets", () => {
  const rows = parseHandoff(JSON.stringify([{ to: "0x1", amount: "1", symbol: "USDG" }, { to: "x", amount: "1", symbol: "FAKE" }, 5, { to: "", amount: "", symbol: "USDG" }]), ["USDG"]);
  assert.deepEqual(rows, [{ to: "0x1", amount: "1", symbol: "USDG" }]);
  assert.deepEqual(parseHandoff("{bad", ["USDG"]), []);
});

test("demo draw: one loop, nobody draws themselves, same seed same loop", () => {
  for (const n of [2, 3, 6, 12]) {
    const seed = seedFromText(`seed ${n}`);
    const a = demoDraw(n, seed);
    assert.deepEqual(a, demoDraw(n, seed));
    assert.equal(new Set(a.loop).size, n);
    assert.deepEqual([...a.slot].sort((x, y) => x - y), Array.from({ length: n }, (_, i) => i));
    for (let k = 0; k < n; k++) assert.notEqual(a.loop[k], a.loop[(k + 1) % n]);
  }
  assert.equal(demoMembers(3)[0].length, 42);
  const hex = `0x${"ab".repeat(32)}`;
  assert.equal(seedFromText(hex), hex);
});
