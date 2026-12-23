"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { decodeEventLog, type Hex } from "viem";
import { useWallet } from "@/components/wallet/WalletProvider";
import { GateButton, Status } from "@/components/app/Gate";
import { call } from "@/components/app/tx";
import { CONTRACTS, PARAMS, exchangeLive } from "@/config/contracts";
import { ASSET_RISKS } from "@/config/assets";
import { EXCHANGE_ABI } from "@/lib/abi";
import { explain } from "@/lib/client";
import { giftAssets } from "@/lib/reads";
import { newKey, toUnits } from "@/lib/sleigh";
import { defaultSchedule } from "@/lib/schedule";
import { saveInvite } from "@/lib/localKeys";
import { unixNow } from "@/lib/time";

const pad = (n: number) => String(n).padStart(2, "0");
/** Seconds to the "YYYY-MM-DDTHH:MM" text of a UTC datetime-local field. */
const toField = (t: number) => {
  const d = new Date(t * 1000);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
};
const fromField = (s: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(s);
  return m ? Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) / 1000 : NaN;
};
const local = (t: number) => (Number.isFinite(t) ? new Date(t * 1000).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "—");

/** Defaults come from lib/schedule (the home timeline shows the same dates). */
const defaults = () => defaultSchedule(unixNow());

const bytes = (s: string) => new TextEncoder().encode(s).length;

export function NewExchange() {
  const w = useWallet();
  const assets = useMemo(() => giftAssets(), []);
  const [title, setTitle] = useState("Office Secret Santa");
  const [symbol, setSymbol] = useState("USDG");
  const [amount, setAmount] = useState("15");
  const [size, setSize] = useState("8");
  // Dates are set after mount from the visitor's clock (the page itself is static).
  const [join, setJoin] = useState("");
  const [deliver, setDeliver] = useState("");
  useEffect(() => {
    const d = defaults();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser-only values (URL fragment, storage, clock) are read after mount
    setJoin(toField(d.join));
    setDeliver(toField(d.deliver));
  }, []);
  const [invite, setInvite] = useState(true);
  const [msg, setMsg] = useState("");
  const [bad, setBad] = useState(false);
  const [busy, setBusy] = useState(false);
  const [made, setMade] = useState<{ id: bigint; link: string } | null>(null);

  const asset = assets.find((a) => a.symbol === symbol) ?? assets[0];
  const units = toUnits(amount, asset.decimals);
  const joinT = fromField(join);
  const deliverT = fromField(deliver);
  const sizeN = Number(size);
  const now = unixNow();
  const problems: string[] = [];
  if (bytes(title) > PARAMS.maxTitleBytes) problems.push(`Title: at most ${PARAMS.maxTitleBytes} bytes.`);
  if (!units) problems.push(`Amount: a positive number with at most ${asset.decimals} decimals.`);
  if (!Number.isInteger(sizeN) || sizeN < 2 || sizeN > PARAMS.maxMembers) problems.push(`Group size: 2 to ${PARAMS.maxMembers}.`);
  if (!Number.isFinite(joinT) || joinT < now + PARAMS.minJoinWindowSec) problems.push("Joining must stay open for at least 10 minutes from now.");
  if (Number.isFinite(joinT) && joinT > now + PARAMS.maxJoinAheadSec) problems.push("Joining can close at most 400 days ahead.");
  if (!Number.isFinite(deliverT) || deliverT - joinT < PARAMS.minRevealWindowSec) problems.push("Delivery must be at least 1 hour after joining closes (members reveal in between).");
  if (Number.isFinite(deliverT) && deliverT - joinT > PARAMS.maxRevealWindowSec) problems.push("Delivery can be at most 14 days after joining closes.");

  async function create() {
    if (!w.address || !units || problems.length) return;
    setBusy(true);
    setBad(false);
    try {
      const key = invite ? newKey() : null;
      const r = await call(
        w.sendTransaction,
        CONTRACTS.exchange,
        EXCHANGE_ABI,
        "create",
        [asset.address, units, joinT, deliverT, sizeN, key ? key.address : "0x0000000000000000000000000000000000000000", title.trim()],
        setMsg,
        "Create the exchange",
      );
      let id: bigint | null = null;
      for (const log of r.logs) {
        if (log.address.toLowerCase() !== CONTRACTS.exchange.toLowerCase()) continue;
        try {
          const ev = decodeEventLog({ abi: EXCHANGE_ABI, data: log.data as Hex, topics: log.topics as [Hex, ...Hex[]] });
          if (ev.eventName === "Created") id = (ev.args as unknown as { id: bigint }).id;
        } catch {
          // not ours
        }
      }
      if (id === null) throw new Error(`Created in block ${r.blockNumber}, but the exchange number could not be read. Open /exchanges to find it.`);
      if (key) saveInvite(CONTRACTS.exchange, id, key.pk);
      const link = `${window.location.origin}/exchange/${id}${key ? `#k=${key.pk}` : ""}`;
      setMade({ id, link });
      setMsg(`Exchange #${id} is open. Share the link below with the group.`);
    } catch (e) {
      setBad(true);
      setMsg(explain(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="sl-card grid gap-6 p-6 md:p-8" data-testid="new-exchange-form">
        <label className="sl-field">
          <span className="sl-label">Name of the exchange (shown to members, {PARAMS.maxTitleBytes} bytes max)</span>
          <input className="sl-input" value={title} maxLength={64} onChange={(e) => setTitle(e.target.value)} data-testid="ex-title" />
        </label>
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          <label className="sl-field">
            <span className="sl-label">Gift asset</span>
            <select className="sl-input" value={symbol} onChange={(e) => setSymbol(e.target.value)} data-testid="ex-asset">
              {assets.map((a) => (
                <option key={a.symbol} value={a.symbol}>
                  {a.symbol} · {a.name}
                </option>
              ))}
            </select>
          </label>
          <label className="sl-field">
            <span className="sl-label">Gift per member ({asset.symbol})</span>
            <input className="sl-input" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} data-testid="ex-amount" />
          </label>
        </div>
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
          <label className="sl-field">
            <span className="sl-label">Group size (2–{PARAMS.maxMembers})</span>
            <input className="sl-input" inputMode="numeric" value={size} onChange={(e) => setSize(e.target.value)} data-testid="ex-size" />
          </label>
          <label className="sl-field">
            <span className="sl-label">Joining closes (UTC)</span>
            <input className="sl-input" type="datetime-local" value={join} onChange={(e) => setJoin(e.target.value)} data-testid="ex-join" />
            <span className="sl-note">Your time: {local(joinT)}</span>
          </label>
          <label className="sl-field">
            <span className="sl-label">Delivery (UTC)</span>
            <input className="sl-input" type="datetime-local" value={deliver} onChange={(e) => setDeliver(e.target.value)} data-testid="ex-deliver" />
            <span className="sl-note">Your time: {local(deliverT)}</span>
          </label>
        </div>
        <label className="flex items-start gap-3">
          <input type="checkbox" className="mt-1.5 size-4 accent-[var(--color-cran)]" checked={invite} onChange={(e) => setInvite(e.target.checked)} data-testid="ex-invite" />
          <span>
            <b className="font-semibold">Invite link only.</b>{" "}
            <span className="sl-copy">The link carries a one-time invite key after the # sign; only people with the link can join. Without it, any wallet can join until the group is full.</span>
          </span>
        </label>
        {problems.length ? (
          <ul className="grid gap-1 text-[14px] text-[var(--color-cran2)]" data-testid="ex-problems">
            {problems.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        ) : null}
        <div className="flex flex-wrap items-center gap-3">
          <GateButton live={exchangeLive()} onClick={create} disabled={busy || problems.length > 0 || Boolean(made)} testid="ex-create">
            Create the exchange
          </GateButton>
          <span className="sl-note">Creating moves no tokens. Each member deposits when they join.</span>
        </div>
        <Status msg={msg} tone={bad ? "bad" : made ? "good" : undefined} testid="ex-status" />
        {made ? (
          <div className="sl-card-w grid gap-3 p-5" data-testid="ex-made">
            <p className="sl-label">Share this link with the group{invite ? " (it contains the invite key: share it privately)" : ""}</p>
            <p className="sl-addr" data-testid="ex-link">
              {made.link}
            </p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="sl-pill sl-light" onClick={() => navigator.clipboard?.writeText(made.link)}>
                Copy link
              </button>
              <Link className="sl-pill sl-dark" href={`/exchange/${made.id}`} data-testid="ex-open">
                Open exchange #{made.id.toString()}
              </Link>
            </div>
            {invite ? <p className="sl-note">A copy of the invite key is kept in this browser only. If both the link and this browser are lost, nobody new can join; members already in are not affected.</p> : null}
          </div>
        ) : null}
      </div>
      <aside className="grid content-start gap-6">
        <div className="sl-card-w grid gap-3 p-6">
          <p className="sl-eyebrow">How the day goes</p>
          <ol className="grid gap-3 text-[15px] leading-[22px] text-[var(--color-body)]">
            <li>
              <b className="text-[var(--color-ink)]">Until joining closes:</b> members join and deposit {units ? `${amount} ${asset.symbol}` : "the gift"}. Anyone can leave and take the deposit back.
            </li>
            <li>
              <b className="text-[var(--color-ink)]">Between closing and delivery:</b> each member opens the exchange page once and reveals their secret (one click, a little gas).
            </li>
            <li>
              <b className="text-[var(--color-ink)]">At delivery:</b> anyone presses Deliver. The contract draws the loop from the revealed secrets and sends every gift. Members who did not reveal get their own deposit back.
            </li>
          </ol>
        </div>
        <div className="sl-card-w grid gap-2 p-6">
          <p className="sl-eyebrow">Before you pick an asset</p>
          <ul className="grid gap-2 text-[14px] leading-[20px] text-[var(--color-muted)]">
            {ASSET_RISKS.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </div>
      </aside>
    </div>
  );
}
