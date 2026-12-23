import { test } from "node:test";
import assert from "node:assert/strict";
import { narration, parseLookup, postDate, shareUrl } from "@/lib/journey";
import { keyFromFragment } from "@/lib/sleigh";

test("postmark date is UTC and upper case", () => {
  assert.equal(postDate(Date.UTC(2026, 11, 22, 23, 59)), "22 DEC 2026");
  assert.equal(postDate(Date.UTC(2027, 0, 1, 0, 0)), "1 JAN 2027");
});

test("narration never shows a number it does not have", () => {
  const notLive = narration("Robinhood Chain", 1234567, false, null);
  assert.equal(notLive.block, "Robinhood Chain, block #1,234,567.");
  assert.match(notLive.gifts, /not deployed yet/);
  assert.doesNotMatch(notLive.gifts, /\d/);
  assert.match(narration("Robinhood Chain", null, true, null).block, /reading/);
  assert.match(narration("Robinhood Chain", null, true, null, true).block, /did not answer/);
  assert.match(narration("Robinhood Chain", 1, true, null, true).gifts, /could not be read/);
  assert.equal(narration("Robinhood Chain", 1, true, 1).gifts, "1 gift sent so far.");
  assert.equal(narration("Robinhood Chain", 1, true, 12034).gifts, "12,034 gifts sent so far.");
});

test("lookup: claim links keep only the fragment, exchanges by number or URL", () => {
  const key = `0x${"ab".repeat(32)}`;
  const r = parseLookup(`https://sleighsanta.xyz/c#k=${key}`);
  assert.deepEqual(r, { kind: "link", fragment: `#k=${key}` });
  assert.equal(r.kind === "link" ? keyFromFragment(r.fragment) : null, key);
  const signed = `#s=0x${"1".repeat(40)}-0x${"2".repeat(40)}-0x${"3".repeat(130)}`;
  assert.deepEqual(parseLookup(`/c${signed}`), { kind: "link", fragment: signed });
  assert.deepEqual(parseLookup(" 7 "), { kind: "exchange", id: "7" });
  assert.deepEqual(parseLookup("https://sleighsanta.xyz/exchange/012"), { kind: "exchange", id: "12" });
  assert.equal(parseLookup("").kind, "bad");
  assert.equal(parseLookup("https://x/c#k=0x12").kind, "bad");
  assert.equal(parseLookup("hello").kind, "bad");
});

test("share links never carry the # part (claim keys stay private)", () => {
  const key = `0x${"cd".repeat(32)}`;
  assert.equal(shareUrl(`https://sleighsanta.xyz/c#k=${key}`), "https://sleighsanta.xyz/c");
  assert.equal(shareUrl(`https://sleighsanta.xyz/c#s=0x${"1".repeat(40)}-0x${"2".repeat(40)}-0x${"3".repeat(130)}`), "https://sleighsanta.xyz/c");
  assert.equal(shareUrl("https://sleighsanta.xyz/send#links"), "https://sleighsanta.xyz/send");
  assert.equal(shareUrl("https://sleighsanta.xyz/exchange/4?x=1"), "https://sleighsanta.xyz/exchange/4?x=1");
  assert.doesNotMatch(shareUrl(`https://a.b/c?q=1#k=${key}`), /#|k=/);
});
