"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useWallet } from "@/components/wallet/WalletProvider";
import { GateButton, Status } from "@/components/app/Gate";
import { Postcard } from "@/components/app/Postcard";
import { call, ensureAllowance } from "@/components/app/tx";
import { explorerTx, isAddress, shortAddress } from "@/config/brand";
import { CONTRACTS, PARAMS, giftsLive } from "@/config/contracts";
import { GIFTS_ABI } from "@/lib/abi";
import { explain } from "@/lib/client";
import { assetOf, giftAssets, readBalances, readBlock, readLink } from "@/lib/reads";
import { fromUnits, newKey, toUnits } from "@/lib/sleigh";
import { loadLinks, saveLinks, type SavedLink } from "@/lib/localKeys";
import type { GiftAsset } from "@/config/assets";
import { MANIFEST_HANDOFF, parseHandoff } from "@/lib/manifest";

type Row = { to: string; amount: string; symbol: string };
const blank = (symbol: string): Row => ({ to: "", amount: "", symbol });
const bytes = (s: string) => new TextEncoder().encode(s).length;

function Balances({ owner, assets }: { owner: string; assets: GiftAsset[] }) {
  const [b, setB] = useState<(bigint | null)[] | null>(null);
  const key = assets.map((a) => a.symbol).join(",");
  useEffect(() => {
    if (!owner || !assets.length) return;
    readBalances(owner, assets)
      .then((r) => setB(r.map((x) => x.balance)))
      .catch(() => setB(null));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [owner, key]);
  if (!owner || !b) return null;
  return (
    <p className="sl-note" data-testid="send-balances">
      Your balance: {assets.map((a, i) => `${typeof b[i] === "bigint" ? fromUnits(b[i] as bigint, a.decimals) : "…"} ${a.symbol}`).join(" · ")}
    </p>
  );
}

function Direct() {
  const w = useWallet();
  const assets = useMemo(() => giftAssets(), []);
  const [rows, setRows] = useState<Row[]>([blank("USDG"), blank("USDG")]);
  // Lines handed over in sessionStorage (this tab only) by an earlier page, used once.
  useEffect(() => {
    let handed: Row[] = [];
    try {
      handed = parseHandoff(sessionStorage.getItem(MANIFEST_HANDOFF), assets.map((a) => a.symbol));
      sessionStorage.removeItem(MANIFEST_HANDOFF);
    } catch {
      /* storage blocked */
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser-only values (URL fragment, storage, clock) are read after mount
    if (handed.length) setRows(handed);
  }, [assets]);
  const [bulk, setBulk] = useState("");
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState("");
  const [bad, setBad] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [card, setCard] = useState<{ block: number; n: number; note: string } | null>(null);

  const parsed = rows.map((r) => {
    const a = assets.find((x) => x.symbol === r.symbol) ?? assets[0];
    const units = toUnits(r.amount, a.decimals);
    const toOk = isAddress(r.to.trim()) && r.to.trim().toLowerCase() !== w.address?.toLowerCase() && !/^0x0{40}$/.test(r.to.trim());
    return { r, a, units, toOk };
  });
  const filled = parsed.filter((p) => p.r.to.trim() || p.r.amount.trim());
  const problems: string[] = [];
  filled.forEach((p, i) => {
    if (!p.toOk) problems.push(`Row ${i + 1}: the address must be 0x + 40 hex characters, and not your own.`);
    if (!p.units) problems.push(`Row ${i + 1}: the amount must be positive, with at most ${p.a.decimals} decimals.`);
  });
  if (filled.length === 0) problems.push("Add at least one receiver.");
  if (filled.length > PARAMS.maxRows) problems.push(`At most ${PARAMS.maxRows} rows per transaction.`);
  if (bytes(note) > PARAMS.maxBatchNoteBytes) problems.push(`The note is limited to ${PARAMS.maxBatchNoteBytes} bytes.`);
  const totals = new Map<string, { a: GiftAsset; sum: bigint }>();
  for (const p of filled) if (p.units) totals.set(p.a.symbol, { a: p.a, sum: (totals.get(p.a.symbol)?.sum ?? 0n) + p.units });

  function importBulk() {
    const out: Row[] = [];
    for (const line of bulk.split(/\n/)) {
      const parts = line.split(/[,;\s\t]+/).filter(Boolean);
      if (parts.length < 2) continue;
      const sym = parts[2]?.toUpperCase();
      out.push({ to: parts[0], amount: parts[1], symbol: assets.some((a) => a.symbol === sym) ? (sym as string) : (rows[0]?.symbol ?? "USDG") });
    }
    if (out.length) {
      setRows(out.slice(0, PARAMS.maxRows));
      setBulk("");
    }
  }

  async function send() {
    if (!w.address || problems.length) return;
    setBusy(true);
    setBad(false);
    setDone(null);
    setCard(null);
    try {
      for (const { a, sum } of totals.values()) await ensureAllowance(w.sendTransaction, a.address, w.address, CONTRACTS.gifts, sum, setMsg, a.symbol);
      const r = await call(
        w.sendTransaction,
        CONTRACTS.gifts,
        GIFTS_ABI,
        "send",
        [filled.map((p) => ({ token: p.a.address, to: p.r.to.trim(), amount: p.units as bigint })), note.trim()],
        setMsg,
        `Send ${filled.length} gift${filled.length === 1 ? "" : "s"}`,
      );
      setMsg(`Delivered ${filled.length} gift${filled.length === 1 ? "" : "s"} in block ${r.blockNumber.toLocaleString("en-US")}.`);
      setDone(r.hash);
      setCard({ block: r.blockNumber, n: filled.length, note: note.trim() });
    } catch (e) {
      setBad(true);
      setMsg(explain(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-6" data-testid="send-direct">
      <div className="grid gap-3">
        {rows.map((r, i) => (
          <div key={i} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_36px] gap-x-3 gap-y-1 sm:grid-cols-[minmax(0,1fr)_130px_110px_36px]">
            <input className="sl-line mono col-span-3 sm:col-span-1" placeholder="0x… receiver" aria-label={`Receiver ${i + 1}`} value={r.to} onChange={(e) => setRows(rows.map((x, k) => (k === i ? { ...x, to: e.target.value } : x)))} data-testid={`row-to-${i}`} />
            <input className="sl-line sl-num text-right" placeholder="Amount" inputMode="decimal" aria-label={`Amount ${i + 1}`} value={r.amount} onChange={(e) => setRows(rows.map((x, k) => (k === i ? { ...x, amount: e.target.value } : x)))} data-testid={`row-amount-${i}`} />
            <select className="sl-line" aria-label={`Asset ${i + 1}`} value={r.symbol} onChange={(e) => setRows(rows.map((x, k) => (k === i ? { ...x, symbol: e.target.value } : x)))}>
              {assets.map((a) => (
                <option key={a.symbol}>{a.symbol}</option>
              ))}
            </select>
            <button type="button" className="qs-iconbtn self-center" aria-label={`Remove row ${i + 1}`} onClick={() => setRows(rows.length > 1 ? rows.filter((_, k) => k !== i) : [blank(r.symbol)])}>
              ×
            </button>
          </div>
        ))}
        <div className="flex flex-wrap gap-2">
          <button type="button" className="sl-pill sl-light" onClick={() => rows.length < PARAMS.maxRows && setRows([...rows, blank(rows[rows.length - 1]?.symbol ?? "USDG")])} data-testid="row-add">
            Add a receiver
          </button>
          <span className="sl-note self-center">
            {filled.length} of {PARAMS.maxRows} rows
          </span>
        </div>
      </div>
      <details className="sl-card-w p-4">
        <summary className="cursor-pointer text-[15px] font-medium">Paste a list instead</summary>
        <p className="sl-note mt-2">One gift per line: address, amount, and optionally the asset symbol (USDG when left out).</p>
        <textarea className="sl-input mono mt-3" rows={5} value={bulk} onChange={(e) => setBulk(e.target.value)} placeholder={"0xabc…, 15\n0xdef…, 0.05, NVDA"} />
        <button type="button" className="sl-pill sl-light mt-3" onClick={importBulk}>
          Use these rows
        </button>
      </details>
      <label className="sl-field">
        <span className="sl-label">Note on chain (optional, public, {PARAMS.maxBatchNoteBytes} bytes)</span>
        <input className="sl-input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Happy holidays from the team" />
      </label>
      {w.address ? <Balances owner={w.address} assets={[...totals.values()].map((t) => t.a)} /> : null}
      {totals.size ? (
        <p className="text-[15px]" data-testid="send-total">
          Total: {[...totals.values()].map((t) => `${fromUnits(t.sum, t.a.decimals)} ${t.a.symbol}`).join(" + ")}
        </p>
      ) : null}
      {problems.length && filled.length ? (
        <ul className="grid gap-1 text-[14px] text-[var(--color-cran2)]">
          {problems.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      ) : null}
      <div className="flex flex-wrap items-center gap-3">
        <GateButton live={giftsLive()} onClick={send} disabled={busy || problems.length > 0} testid="send-btn">
          Send {filled.length || ""} gift{filled.length === 1 ? "" : "s"}
        </GateButton>
        <span className="sl-note">One approval per asset (exact total), then one transaction for every row.</span>
      </div>
      <Status msg={msg} tone={bad ? "bad" : done ? "good" : undefined} testid="send-status" />
      {done && card ? (
        <Postcard
          title={`${card.n} gift${card.n === 1 ? "" : "s"} delivered.`}
          caption="Sent with SLEIGH"
          note={card.note ? [card.note] : [`${card.n} gift${card.n === 1 ? "" : "s"},`, "straight to your wallet.", "Merry Christmas!"]}
          block={card.block}
          tx={done}
          testid="send-postcard"
        />
      ) : done ? (
        <a className="sl-u text-[14px]" href={explorerTx(done)} target="_blank" rel="noreferrer">
          View the transaction
        </a>
      ) : null}
    </div>
  );
}

const EXPIRY = [
  { label: "1 day", sec: 86400 },
  { label: "7 days", sec: 7 * 86400 },
  { label: "30 days", sec: 30 * 86400 },
  { label: "90 days", sec: 90 * 86400 - 600 },
];

function Links() {
  const w = useWallet();
  const assets = useMemo(() => giftAssets(), []);
  const [symbol, setSymbol] = useState("USDG");
  const [amount, setAmount] = useState("10");
  const [count, setCount] = useState("3");
  const [expiry, setExpiry] = useState(EXPIRY[1].sec);
  const [msg, setMsg] = useState("");
  const [bad, setBad] = useState(false);
  const [busy, setBusy] = useState(false);
  const [mine, setMine] = useState<(SavedLink & { state?: number })[]>([]);
  const [fresh, setFresh] = useState<string[]>([]);
  const [chainNow, setChainNow] = useState(0);

  const a = assets.find((x) => x.symbol === symbol) ?? assets[0];
  const units = toUnits(amount, a.decimals);
  const n = Number(count);
  const problems: string[] = [];
  if (!units) problems.push(`Amount: positive, at most ${a.decimals} decimals.`);
  if (!Number.isInteger(n) || n < 1 || n > PARAMS.maxLinksPerCall) problems.push(`Links: 1 to ${PARAMS.maxLinksPerCall} at a time.`);

  const refresh = useCallback(async () => {
    if (!w.address || !giftsLive()) return;
    const list = loadLinks(CONTRACTS.gifts, w.address);
    const b = await readBlock().catch(() => null);
    if (b) setChainNow(b.time);
    const states = await Promise.all(list.map((l) => readLink(l.key).catch(() => null)));
    setMine(list.map((l, i) => ({ ...l, state: states[i]?.state })).reverse());
  }, [w.address]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser-only values (URL fragment, storage, clock) are read after mount
    refresh();
  }, [refresh]);

  async function make() {
    if (!w.address || !units || problems.length) return;
    setBusy(true);
    setBad(false);
    try {
      const keys = Array.from({ length: n }, () => newKey());
      const b = await readBlock();
      const exp = b.time + expiry;
      await ensureAllowance(w.sendTransaction, a.address, w.address, CONTRACTS.gifts, units * BigInt(n), setMsg, a.symbol);
      // Save before sending: if the page closes mid-way, the keys of links that did land are not lost.
      const saved: SavedLink[] = keys.map((k) => ({ key: k.address, pk: k.pk, token: a.address, amount: units.toString(), expiry: exp, made: b.time }));
      saveLinks(CONTRACTS.gifts, w.address, [...loadLinks(CONTRACTS.gifts, w.address), ...saved]);
      if (n === 1) await call(w.sendTransaction, CONTRACTS.gifts, GIFTS_ABI, "link", [a.address, units, keys[0].address, exp], setMsg, "Create the link");
      else await call(w.sendTransaction, CONTRACTS.gifts, GIFTS_ABI, "linkMany", [a.address, units, keys.map((k) => k.address), exp], setMsg, `Create ${n} links`);
      setFresh(keys.map((k) => `${window.location.origin}/c#k=${k.pk}`));
      setMsg(`${n} link${n === 1 ? "" : "s"} ready. Each one pays ${amount} ${a.symbol} to whoever opens it first and picks an address.`);
      refresh();
    } catch (e) {
      setBad(true);
      setMsg(explain(e));
    } finally {
      setBusy(false);
    }
  }

  async function reclaim(key: string) {
    setBusy(true);
    try {
      await call(w.sendTransaction, CONTRACTS.gifts, GIFTS_ABI, "reclaim", [key], setMsg, "Return the link to you");
      setMsg("Returned to your wallet.");
      refresh();
    } catch (e) {
      setBad(true);
      setMsg(explain(e));
    } finally {
      setBusy(false);
    }
  }

  const STATE = ["unknown", "open", "claimed", "returned"];
  return (
    <div className="grid gap-6" data-testid="send-links">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        <label className="sl-field">
          <span className="sl-label">Asset</span>
          <select className="sl-input" value={symbol} onChange={(e) => setSymbol(e.target.value)} data-testid="link-asset">
            {assets.map((x) => (
              <option key={x.symbol}>{x.symbol}</option>
            ))}
          </select>
        </label>
        <label className="sl-field">
          <span className="sl-label">Each link pays</span>
          <input className="sl-input" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} data-testid="link-amount" />
        </label>
        <label className="sl-field">
          <span className="sl-label">How many links</span>
          <input className="sl-input" inputMode="numeric" value={count} onChange={(e) => setCount(e.target.value)} data-testid="link-count" />
        </label>
        <label className="sl-field">
          <span className="sl-label">Back to you after</span>
          <select className="sl-input" value={expiry} onChange={(e) => setExpiry(Number(e.target.value))}>
            {EXPIRY.map((x) => (
              <option key={x.sec} value={x.sec}>
                {x.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      {problems.length ? <p className="text-[14px] text-[var(--color-cran2)]">{problems.join(" ")}</p> : null}
      <div className="flex flex-wrap items-center gap-3">
        <GateButton live={giftsLive()} onClick={make} disabled={busy || problems.length > 0} testid="link-btn">
          Create {Number.isInteger(n) && n > 0 ? n : ""} link{n === 1 ? "" : "s"}
        </GateButton>
        <span className="sl-note">The tokens wait in SleighGifts until claimed, or come back to you after expiry.</span>
      </div>
      <Status msg={msg} tone={bad ? "bad" : undefined} testid="link-status" />
      {fresh.length ? (
        <div className="sl-card-w grid gap-2 p-5" data-testid="link-fresh">
          <p className="sl-label">New links: send each one privately. Anyone holding a link can claim it.</p>
          {fresh.map((l) => (
            <div key={l} className="flex items-center gap-2">
              <span className="sl-addr min-w-0 flex-1 text-[12px]">{l}</span>
              <button type="button" className="sl-pill sl-light shrink-0" onClick={() => navigator.clipboard?.writeText(l)}>
                Copy
              </button>
            </div>
          ))}
        </div>
      ) : null}
      {mine.length ? (
        <div className="grid gap-2" data-testid="link-mine">
          <h3 className="sl-h3">Links made in this browser</h3>
          {mine.map((l) => {
            const asset = assetOf(l.token);
            const expired = chainNow >= l.expiry;
            return (
              <div key={l.key} className="sl-card-w flex flex-wrap items-center gap-3 px-4 py-3 text-[14px]">
                <span className="sl-addr">{shortAddress(l.key)}</span>
                <span>
                  {fromUnits(BigInt(l.amount), asset?.decimals ?? 18)} {asset?.symbol}
                </span>
                <span className={`sl-tag ${l.state === 2 ? "ok" : ""}`}>{l.state === undefined ? "not on chain" : STATE[l.state]}</span>
                <span className="sl-note">{expired ? "expired" : `until ${new Date(l.expiry * 1000).toUTCString().slice(5, 22)} UTC`}</span>
                {l.state === 1 && !expired ? (
                  <button type="button" className="sl-pill sl-light ml-auto" onClick={() => navigator.clipboard?.writeText(`${window.location.origin}/c#k=${l.pk}`)}>
                    Copy link
                  </button>
                ) : null}
                {l.state === 1 && expired ? (
                  <button type="button" className="sl-pill sl-dark ml-auto" onClick={() => reclaim(l.key)} disabled={busy}>
                    Take it back
                  </button>
                ) : null}
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

export function SendGifts() {
  const [mode, setMode] = useState<"direct" | "links">("direct");
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser-only values (URL fragment, storage, clock) are read after mount
    if (window.location.hash === "#links") setMode("links");
  }, []);
  return (
    <div className="grid gap-8">
      <div className="sl-seg justify-self-center" role="group" aria-label="How to send">
        <button type="button" aria-pressed={mode === "direct"} onClick={() => setMode("direct")} data-testid="mode-direct">
          To addresses
        </button>
        <button type="button" aria-pressed={mode === "links"} onClick={() => setMode("links")} data-testid="mode-links">
          As claim links
        </button>
      </div>
      {mode === "direct" ? <Direct /> : <Links />}
    </div>
  );
}

