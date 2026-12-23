// Browser end-to-end run on a local fork of Robinhood Chain (needs playwright and a local Chrome).
//   1. node scripts/rpc-relay.mjs 7381            (DoH relay to the official RPC)
//   2. anvil --port 7382 --chain-id 4663 --fork-url http://127.0.0.1:7381
//   3. node scripts/deploy-anvil.mjs http://127.0.0.1:7382 <the five test wallets below> > e2e.json
//   4. build + start the site with NEXT_PUBLIC_ROBINHOOD_RPC_URL=ROBINHOOD_RPC_URL=http://127.0.0.1:7382 and
//      NEXT_PUBLIC_SLEIGH_LOCAL_GIFTS / NEXT_PUBLIC_SLEIGH_LOCAL_EXCHANGE from e2e.json (process environment only)
//   5. node scripts/e2e-browser.mjs e2e.json
// What it does with fake EIP-6963 wallets (MetaMask + Phantom) backed by anvil's unlocked dev accounts: wallet dialog, add chain,
// chip, menu, disconnect; a Secret Santa with the default 25 Dec 2026 dates (invite link, four members, one leaves, one never
// reveals, a non-member delivers, balances checked, browser re-run equals loopOf); a three-row send; two claim links (one
// claimed, one returned after expiry); no sideways scroll or clipped text at 360-1440 before and after connect.
// Playwright is loaded from PLAYWRIGHT_PATH when set (absolute path to the package), else from node resolution.
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || "playwright");
const E = JSON.parse(readFileSync(process.argv.find((a) => a.endsWith(".json")) ?? "e2e.json", "utf8"));
const BASE = process.env.E2E_BASE ?? "http://localhost:7380";
const ANVIL = process.env.E2E_ANVIL ?? "http://127.0.0.1:7382";
// anvil's public dev accounts 1-5 (printed by anvil itself); unlocked on the local node only.
export const WALLETS = ["0x70997970C51812dc3A010C7d01b50e0d17dc79C8", "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC", "0x90F79bf6EB2c4f870365E785982E1f101E93b906", "0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65", "0x9965507D1a55bcC2695C58ba16FB37d819B0A4dc"];
const [A, B, C, D, X] = WALLETS;
const USDG = "0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168";
const NVDA = "0xd0601CE157Db5bdC3162BbaC2a2C8aF5320D9EEC";
const results = [];
const ok = (name, cond, detail = "") => {
  results.push([cond ? "PASS" : "FAIL", name, detail]);
  console.log(cond ? "PASS" : "FAIL", name, detail);
};
const rpc = async (method, params = []) => {
  const j = await fetch(ANVIL, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) }).then((r) => r.json());
  if (j.error) throw new Error(`anvil ${method}: ${j.error.message}`);
  return j.result;
};
const balanceOf = async (token, who) => BigInt(await rpc("eth_call", [{ to: token, data: `0x70a08231${who.slice(2).toLowerCase().padStart(64, "0")}` }, "latest"]));
const chainTime = async () => Number(BigInt((await rpc("eth_getBlockByNumber", ["latest", false])).timestamp));
const warpTo = async (t) => {
  await rpc("evm_setNextBlockTimestamp", [`0x${t.toString(16)}`]);
  await rpc("evm_mine", []);
};

const wallet = (acct) => `(() => {
  const ANVIL = ${JSON.stringify(ANVIL)}; const acct = ${JSON.stringify(acct)};
  // The selected network survives a reload, as in a real wallet.
  let chain = sessionStorage.getItem("__chain") || "0x1"; const listeners = {};
  const emit = (ev, v) => (listeners[ev] || []).forEach((f) => f(v));
  const fwd = async (method, params) => { const r = await fetch(ANVIL, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) }).then((x) => x.json()); if (r.error) throw Object.assign(new Error(r.error.message), { code: r.error.code, data: r.error.data }); return r.result; };
  const mm = { isMetaMask: true, on(ev, f) { (listeners[ev] = listeners[ev] || []).push(f); }, removeListener() {}, async request({ method, params }) {
    if (method === "eth_requestAccounts" || method === "eth_accounts") return [acct];
    if (method === "eth_chainId") return chain;
    if (method === "wallet_switchEthereumChain") { if (params[0].chainId !== "0x1237" || !window.__added) throw Object.assign(new Error("Unrecognized chain"), { code: 4902 }); chain = "0x1237"; sessionStorage.setItem("__chain", chain); emit("chainChanged", chain); return null; }
    if (method === "wallet_addEthereumChain") { window.__added = params[0]; chain = params[0].chainId; sessionStorage.setItem("__chain", chain); emit("chainChanged", chain); return null; }
    if (method === "wallet_revokePermissions") return null;
    if (method === "wallet_getCapabilities") throw Object.assign(new Error("not supported"), { code: 4200 });
    if (method === "personal_sign") { window.__signed = (window.__signed || 0) + 1; return fwd("personal_sign", [params[0], acct]); }
    if (method === "eth_sendTransaction") { window.__sent = (window.__sent || 0) + 1; return fwd(method, [{ ...params[0], from: acct }]); }
    return fwd(method, params || []);
  } };
  const ph = { isPhantom: true, on() {}, removeListener() {}, async request() { throw new Error("no"); } };
  const icon = "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg'/>";
  const announce = () => {
    window.dispatchEvent(new CustomEvent("eip6963:announceProvider", { detail: Object.freeze({ info: { uuid: "1", name: "MetaMask", icon, rdns: "io.metamask" }, provider: mm }) }));
    window.dispatchEvent(new CustomEvent("eip6963:announceProvider", { detail: Object.freeze({ info: { uuid: "2", name: "Phantom", icon, rdns: "app.phantom" }, provider: ph }) }));
  };
  window.addEventListener("eip6963:requestProvider", announce); announce();
})();`;

const clippedText = (page) =>
  page.evaluate(() => {
    const out = [];
    const walker = document.createTreeWalker(document.querySelector("main"), NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const text = n.textContent.trim();
      const el = n.parentElement;
      if (!text || !el || el.closest("[hidden],.sr-only,[aria-hidden=true],details:not([open]),.sl-marquee")) continue;
      const range = document.createRange();
      range.selectNodeContents(n);
      const rects = [...range.getClientRects()].filter((r) => r.width > 0);
      if (!rects.length) continue;
      const box = { l: Math.min(...rects.map((r) => r.left)), r: Math.max(...rects.map((r) => r.right)) };
      for (let a = el; a && a !== document.documentElement; a = a.parentElement) {
        const s = getComputedStyle(a);
        if (s.textOverflow === "ellipsis") break;
        if (s.overflowX === "visible") continue;
        const c = a.getBoundingClientRect();
        if (box.l < c.left + a.clientLeft - 1 || box.r > c.left + a.clientLeft + a.clientWidth + 1) out.push(`"${text.slice(0, 40)}" (${a.className || a.tagName})`);
        break;
      }
    }
    return [...new Set(out)];
  });

const browser = await chromium.launch({ channel: "chrome" });
async function actor(acct, width = 1280) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, bypassCSP: true });
  if (acct) await ctx.addInitScript(wallet(acct));
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.log("pageerror", e.message));
  return { ctx, page };
}
const visibleConnect = (page) => page.locator("[data-testid=nav-connect]:visible").first();
async function connect(page) {
  await visibleConnect(page).click();
  await page.waitForSelector("[data-testid=wallet-dialog]");
  const phantom = page.locator('[data-testid="wallet-app.phantom"]');
  const phantomOff = (await phantom.count()) > 0 && (await phantom.first().isDisabled());
  await page.locator('[data-testid="wallet-io.metamask"]').click();
  await page.waitForSelector("[data-testid=account-chip]:visible", { timeout: 20000 });
  return phantomOff;
}
const waitMsg = (page, testid, re, timeout = 120000) =>
  page.waitForFunction(([t, src]) => new RegExp(src, "i").test(document.querySelector(`[data-testid=${t}]`)?.textContent ?? ""), [testid, re.source], { timeout }).then(
    () => page.locator(`[data-testid=${testid}]`).textContent(),
    async () => `timeout: ${await page.locator(`[data-testid=${testid}]`).textContent().catch(() => "")}`,
  );

const snapshot = await rpc("evm_snapshot");
try {
 try {
  ok("contracts deployed on the fork", /^0x[0-9a-f]{40}$/.test(E.SleighGifts?.address ?? "") && /^0x[0-9a-f]{40}$/.test(E.SleighExchange?.address ?? ""));
  // 1. Wallet dialog: Phantom disabled, chain added on connect, chip, menu, disconnect.
  {
    const { ctx, page } = await actor(A);
    await page.goto(BASE + "/", { waitUntil: "domcontentloaded" });
    const phantomOff = await connect(page);
    ok("Phantom listed and disabled", phantomOff);
    ok("chain added on connect (0x1237)", await page.evaluate(() => window.__added?.chainId === "0x1237"));
    await page.locator("[data-testid=account-chip]:visible").first().click();
    ok("account menu opens with a balance", await page.locator("[data-testid=account-balance]").waitFor({ state: "visible", timeout: 8000 }).then(() => true, () => false));
    await page.locator("[data-testid=account-disconnect]").click();
    ok("disconnect returns the Connect button", await visibleConnect(page).isVisible().catch(() => false));
    await ctx.close();
  }

  // 1b. Home: Enter dives into the night scene, the narration reads the chain, a choice opens its tool; the loop re-draws.
  {
    const { ctx, page } = await actor(A);
    await page.goto(BASE + "/", { waitUntil: "domcontentloaded" });
    await page.click("[data-testid=enter]");
    ok("narration reads the block", await page.locator("[data-testid=narr-block]").filter({ hasText: /block #[\d,]+/ }).waitFor({ timeout: 10000 }).then(() => true, () => false));
    await page.locator("[data-testid=choice-send]").waitFor({ state: "visible", timeout: 15000 });
    await page.click("[data-testid=choice-send]");
    ok("the send choice opens /send", await page.waitForURL(/\/send$/, { timeout: 15000 }).then(() => true, () => false));
    await page.goto(BASE + "/new-exchange", { waitUntil: "domcontentloaded" });
    const pairs = () => page.locator("[data-testid=loop-pairs]").textContent();
    const first = await pairs();
    await page.fill("[data-testid=loop-seed]", "another seed");
    const second = await pairs();
    await page.fill("[data-testid=loop-seed]", "25 December 2026");
    ok("the loop changes with the seed and returns for the same seed", first !== second && (await pairs()) === first);
    await ctx.close();
  }

  // 2. Secret Santa with the default dates (joining closes 24 Dec 00:00 UTC, delivery 25 Dec 00:00 UTC).
  const before = {};
  for (const w of [A, B, C, D]) before[w] = await balanceOf(USDG, w);
  const a = await actor(A);
  await a.page.goto(BASE + "/new-exchange", { waitUntil: "domcontentloaded" });
  await a.page.waitForFunction(() => document.querySelector("[data-testid=ex-join]")?.value, null, { timeout: 15000 }).catch(() => null);
  ok("defaults are 24 Dec 00:00 and 25 Dec 00:00 UTC", (await a.page.inputValue("[data-testid=ex-join]")) === "2026-12-24T00:00" && (await a.page.inputValue("[data-testid=ex-deliver]")) === "2026-12-25T00:00");
  await connect(a.page);
  await a.page.fill("[data-testid=ex-title]", "E2E Secret Santa");
  await a.page.click("[data-testid=ex-create]");
  const made = await waitMsg(a.page, "ex-status", /is open|failed|refused|declined|not/);
  ok("organiser creates the exchange", /is open/.test(made), made);
  const link = (await a.page.locator("[data-testid=ex-link]").textContent())?.trim() ?? "";
  ok("share link carries the invite key in the fragment", /\/exchange\/\d+#k=0x[0-9a-f]{64}$/.test(link), link.replace(/#k=.*/, "#k=…"));
  const id = Number(/\/exchange\/(\d+)/.exec(link)?.[1] ?? 0);
  const path = new URL(link).pathname + new URL(link).hash;
  await a.ctx.close();

  // A non-member without the link cannot join.
  {
    const { ctx, page } = await actor(X);
    await page.goto(BASE + `/exchange/${id}`, { waitUntil: "domcontentloaded" });
    await connect(page);
    await page.waitForSelector("[data-testid=ex-join-btn]");
    ok("without the invite link the join button is disabled", await page.locator("[data-testid=ex-join-btn]").isDisabled());
    await ctx.close();
  }

  const members = {};
  for (const [w, note] of [
    [A, "Organiser"],
    [B, "Socks welcome"],
    [C, ""],
    [D, "Here for a minute"],
  ]) {
    const m = await actor(w);
    await m.page.goto(BASE + path, { waitUntil: "domcontentloaded" });
    await connect(m.page);
    await m.page.waitForSelector("[data-testid=ex-join-btn]");
    if (note) await m.page.fill("[data-testid=ex-note]", note);
    await m.page.click("[data-testid=ex-join-btn]");
    const r = await waitMsg(m.page, "ex-msg", /You are in|failed|refused|declined|match/);
    ok(`member ${w.slice(0, 6)} joins with the invite link`, /You are in/.test(r), r.slice(0, 90));
    members[w] = m;
  }
  ok("each join signed one secret message", (await members[B].page.evaluate(() => window.__signed)) === 1);
  // D leaves and takes the deposit back, then joins again (to be the one who never reveals).
  await members[D].page.click("[data-testid=ex-leave]");
  const left = await waitMsg(members[D].page, "ex-msg", /left|failed/);
  ok("a member leaves before the deadline", /left/.test(left), left);
  ok("the deposit is back", (await balanceOf(USDG, D)) === before[D]);
  await members[D].page.click("[data-testid=ex-join-btn]");
  ok("and joins again", /You are in/.test(await waitMsg(members[D].page, "ex-msg", /You are in|failed/)));
  ok("four deposits of 15 USDG left the members", (await balanceOf(USDG, A)) === before[A] - 15_000_000n);

  // Reveal window: A, B, C reveal (C from a fresh browser storage: the secret is re-derived from the same signature); D never does.
  await warpTo(Date.UTC(2026, 11, 24, 0, 0, 30) / 1000);
  for (const w of [A, B, C]) {
    const m = members[w];
    if (w === C) await m.page.evaluate(() => localStorage.clear());
    await m.page.reload({ waitUntil: "domcontentloaded" });
    await m.page.waitForSelector("[data-testid=account-chip]:visible, [data-testid=nav-connect]:visible", { timeout: 20000 });
    await m.page.waitForTimeout(800);
    if (await visibleConnect(m.page).isVisible().catch(() => false)) await connect(m.page);
    await m.page.waitForSelector("[data-testid=ex-reveal-btn]", { timeout: 30000 });
    await m.page.click("[data-testid=ex-reveal-btn]");
    const r = await waitMsg(m.page, "ex-msg", /Revealed|failed|match/);
    ok(`member ${w.slice(0, 6)} reveals${w === C ? " (secret re-derived from the wallet)" : ""}`, /Revealed/.test(r), r.slice(0, 90));
  }

  // Delivery: a non-member presses Deliver after 25 Dec 00:00 UTC.
  await warpTo(Date.UTC(2026, 11, 25, 0, 0, 5) / 1000);
  {
    const { ctx, page } = await actor(X);
    await page.goto(BASE + `/exchange/${id}`, { waitUntil: "domcontentloaded" });
    await connect(page);
    await page.waitForSelector("[data-testid=ex-deliver-btn]", { timeout: 30000 });
    await page.click("[data-testid=ex-deliver-btn]");
    const r = await waitMsg(page, "ex-msg", /Delivered|failed/);
    ok("a non-member delivers on 25 Dec", /Delivered/.test(r), r.slice(0, 90));
    await page.waitForSelector("[data-testid=ex-pairs] li", { timeout: 30000 });
    ok("three pairs shown (the silent member is out)", (await page.locator("[data-testid=ex-pairs] li").count()) === 3);
    await page.click("[data-testid=ex-rerun]");
    ok("browser re-run equals the contract's loopOf", /Matches/.test((await page.locator("[data-testid=ex-proof-match]").textContent()) ?? ""));
    ok("non-member sent exactly one transaction", (await page.evaluate(() => window.__sent)) === 1);
    await ctx.close();
  }
  for (const w of [A, B, C]) ok(`revealed member ${w.slice(0, 6)} gave 15 and received 15`, (await balanceOf(USDG, w)) === before[w]);
  ok("the silent member got the deposit back", (await balanceOf(USDG, D)) === before[D]);
  for (const m of Object.values(members)) await m.ctx.close();

  // 3. Send three rows (USDG and NVDA) in one transaction.
  {
    const b0 = await balanceOf(USDG, B);
    const c0 = await balanceOf(NVDA, C);
    const { ctx, page } = await actor(A);
    await page.goto(BASE + "/send", { waitUntil: "domcontentloaded" });
    await connect(page);
    await page.click("[data-testid=row-add]");
    const rows = [
      [B, "12.5", "USDG"],
      [C, "0.25", "NVDA"],
      [D, "1", "USDG"],
    ];
    for (const [i, [to, amt, sym]] of rows.entries()) {
      await page.fill(`[data-testid=row-to-${i}]`, to);
      await page.fill(`[data-testid=row-amount-${i}]`, amt);
      await page.selectOption(`[aria-label="Asset ${i + 1}"]`, sym);
    }
    await page.click("[data-testid=send-btn]");
    const r = await waitMsg(page, "send-status", /Delivered|failed|refused/);
    ok("three gifts in one send", /Delivered 3 gifts/.test(r), r);
    ok("USDG and NVDA arrived", (await balanceOf(USDG, B)) - b0 === 12_500_000n && (await balanceOf(NVDA, C)) - c0 === 250_000_000_000_000_000n);
    ok("two approvals (one per asset) and one send", (await page.evaluate(() => window.__sent)) === 3);
    ok("the send ends in the postcard with the block", /BLOCK #[\d,]+/.test((await page.locator("[data-testid=send-postcard]").textContent().catch(() => "")) ?? ""));

    // 4. Claim links: two links of 5 USDG, back after 1 day.
    await page.click("[data-testid=mode-links]");
    await page.fill("[data-testid=link-amount]", "5");
    await page.fill("[data-testid=link-count]", "2");
    await page.selectOption("select >> nth=-1", String(86400));
    await page.click("[data-testid=link-btn]");
    const lr = await waitMsg(page, "link-status", /ready|failed/);
    ok("two claim links created", /2 links ready/.test(lr), lr);
    const links = await page.locator("[data-testid=link-fresh] .sl-addr").allTextContents();
    ok("links carry the key in the fragment only", links.length === 2 && links.every((l) => /\/c#k=0x[0-9a-f]{64}$/.test(l.trim())));
    await ctx.close();

    const b1 = await balanceOf(USDG, B);
    const claimer = await actor(B);
    await claimer.page.goto(links[0].trim().replace(/^https?:\/\/[^/]+/, BASE), { waitUntil: "domcontentloaded" });
    await connect(claimer.page);
    await claimer.page.waitForSelector("[data-testid=claim-btn]");
    await claimer.page.click("[data-testid=claim-btn]");
    const cr = await waitMsg(claimer.page, "claim-status", /Claimed|failed/);
    ok("the first link is claimed to the friend's address", /Claimed/.test(cr) && (await balanceOf(USDG, B)) - b1 === 5_000_000n, cr);
    await claimer.page.reload({ waitUntil: "domcontentloaded" });
    ok("a claimed link cannot pay twice", /Already claimed/.test((await claimer.page.locator("[data-testid=claim-state]").textContent()) ?? ""));
    await claimer.ctx.close();

    const a1 = await balanceOf(USDG, A);
    await warpTo((await chainTime()) + 86400 + 60);
    const stranger = await actor(X);
    await stranger.page.goto(links[1].trim().replace(/^https?:\/\/[^/]+/, BASE), { waitUntil: "domcontentloaded" });
    await connect(stranger.page);
    await stranger.page.waitForSelector("[data-testid=claim-reclaim]");
    await stranger.page.click("[data-testid=claim-reclaim]");
    const rr = await waitMsg(stranger.page, "claim-status", /Returned|failed/);
    ok("an expired link goes back to the sender only", /Returned/.test(rr) && (await balanceOf(USDG, A)) - a1 === 5_000_000n, rr);
    await stranger.ctx.close();
  }

  // 5. Fit: no sideways scroll or clipped text at 360-1440, before and after connect.
  for (const w of [360, 390, 768, 1024, 1280, 1440]) {
    const { ctx, page } = await actor(A, w);
    for (const p of ["/", "/send", "/c", "/new-exchange", "/exchanges", `/exchange/${id}`, "/method", "/evidence", "/roadmap", "/token"]) {
      await page.goto(BASE + p, { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(300);
      const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (over > 0) ok(`no sideways scroll ${p} @${w}`, false, `${over}px`);
      const clip = await clippedText(page);
      if (clip.length) ok(`no clipped text ${p} @${w}`, false, clip.slice(0, 3).join(" | "));
    }
    ok(`all pages fit @${w}`, true);
    await page.goto(BASE + "/send", { waitUntil: "domcontentloaded" });
    await connect(page);
    const after = await page.evaluate(() => {
      const h = document.querySelector("header");
      return Math.max(h.scrollWidth - h.clientWidth, document.documentElement.scrollWidth - document.documentElement.clientWidth);
    });
    ok(`header fits after connect @${w}`, after <= 0, `${after}px`);
    await ctx.close();
  }
  } catch (e) {
    ok("run finished without an exception", false, String(e?.message ?? e).split("\n")[0]);
  }
} finally {
  const back = await rpc("evm_revert", [snapshot]).catch(() => false);
  if (!back) console.log("note: evm_revert did not apply; restart anvil before the next run");
}

await browser.close();
const fails = results.filter((r) => r[0] === "FAIL").length;
console.log(`\n${results.length - fails} passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
