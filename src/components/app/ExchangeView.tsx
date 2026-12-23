"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { Hex } from "viem";
import { useWallet } from "@/components/wallet/WalletProvider";
import { GateButton, Status } from "@/components/app/Gate";
import { call, ensureAllowance } from "@/components/app/tx";
import { CHAIN, explorerAddress, shortAddress } from "@/config/brand";
import { CONTRACTS, exchangeLive } from "@/config/contracts";
import { EXCHANGE_ABI } from "@/lib/abi";
import { explain, read } from "@/lib/client";
import { assetOf, readBlock, readExchange, readHeld, type ExchangeFull } from "@/lib/reads";
import { commitOf, fromUnits, inviteDigest, keyAddress, keyFromFragment, phaseOf, rerun, secretFromSignature, secretMessage, signDigest, type Phase } from "@/lib/sleigh";
import { loadInvite, loadSecret, saveSecret } from "@/lib/localKeys";
import { LoopRing } from "@/components/app/LoopRing";

const when = (t: number) => `${new Date(t * 1000).toUTCString().replace(":00 GMT", " UTC")}`;
const PHASE_WORDS: Record<Phase, string> = {
  join: "Open for joining",
  reveal: "Reveal window",
  deliver: "Ready to deliver",
  delivered: "Delivered",
  refunded: "Refunded",
};
const ZERO = "0x0000000000000000000000000000000000000000";

function left(sec: number) {
  if (sec <= 0) return "now";
  const d = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  const m = Math.floor((sec % 3600) / 60);
  return d ? `${d} d ${h} h` : h ? `${h} h ${m} min` : `${m} min`;
}

export function ExchangeView({ idText }: { idText: string }) {
  const w = useWallet();
  const id = /^\d{1,9}$/.test(idText) ? BigInt(idText) : null;
  const [data, setData] = useState<ExchangeFull | null | undefined>(undefined);
  const [chainTime, setChainTime] = useState<{ number: number; time: number } | null>(null);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const [bad, setBad] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [held, setHeld] = useState<bigint>(0n);
  const [invitePk, setInvitePk] = useState<Hex | null>(null);
  const [proof, setProof] = useState<ReturnType<typeof rerun> | null>(null);

  const load = useCallback(async () => {
    if (id === null || !exchangeLive()) return;
    try {
      const [x, b] = await Promise.all([readExchange(id), readBlock()]);
      setData(x);
      setChainTime(b);
      setErr("");
    } catch (e) {
      setErr(explain(e));
    }
  }, [id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser-only values (URL fragment, storage, clock) are read after mount
    load();
    const t = setInterval(() => document.visibilityState === "visible" && load(), 20_000);
    return () => clearInterval(t);
  }, [load]);

  useEffect(() => {
    if (id === null) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser-only values (URL fragment, storage, clock) are read after mount
    setInvitePk(keyFromFragment(window.location.hash) ?? (loadInvite(CONTRACTS.exchange, id) as Hex | null));
  }, [id]);

  useEffect(() => {
    if (!w.address || !data) return;
    readHeld(data.view.asset, w.address)
      .then(setHeld)
      .catch(() => setHeld(0n));
  }, [w.address, data]);

  if (id === null) return <p className="sl-status bad">Exchange numbers are whole numbers, like /exchange/1.</p>;
  if (!exchangeLive())
    return (
      <p className="sl-status" data-testid="ex-not-deployed">
        SleighExchange is not deployed yet, so there is no exchange #{idText} to show. This page reads the contract directly once it is live.
      </p>
    );
  if (err && data === undefined) return <p className="sl-status bad">{err}</p>;
  if (data === undefined) return <p className="sl-note sl-shimmer">Reading exchange #{idText} from {CHAIN.name}…</p>;
  if (data === null) return <p className="sl-status" data-testid="ex-missing">There is no exchange #{idText} on this contract yet.</p>;

  const v = data.view;
  const now = chainTime?.time ?? 0;
  const phase = phaseOf(v, now);
  const asset = assetOf(v.asset);
  const sym = asset?.symbol ?? shortAddress(v.asset);
  const dec = asset?.decimals ?? 18;
  const me = w.address?.toLowerCase() ?? "";
  const myIndex = data.members.findIndex((m) => m.toLowerCase() === me);
  const isMember = myIndex >= 0;
  const iRevealed = isMember && data.revealed[myIndex];
  const needsInvite = v.inviteKey.toLowerCase() !== ZERO;
  const inviteOk = !needsInvite || (invitePk !== null && keyAddress(invitePk).toLowerCase() === v.inviteKey.toLowerCase());
  const pairs = phase === "delivered" ? rerun(id, data.members, data.revealed, data.secrets).pairs : [];
  const step = (m: string) => {
    setBad(false);
    setMsg(m);
  };

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setBad(false);
    try {
      await fn();
      await load();
    } catch (e) {
      setBad(true);
      setMsg(explain(e));
    } finally {
      setBusy(false);
    }
  }

  /** The member's secret: the local copy, else re-derived from the same wallet signature. */
  async function mySecret(): Promise<Hex> {
    const saved = loadSecret(CONTRACTS.exchange, id!, w.address!);
    if (saved) return saved as Hex;
    step("Sign the secret message in your wallet (free, sends nothing)…");
    const sig = (await w.signMessage(secretMessage(CHAIN.id, CONTRACTS.exchange, id!, w.address!))) as Hex;
    const s = secretFromSignature(sig);
    saveSecret(CONTRACTS.exchange, id!, w.address!, s);
    return s;
  }

  const join = () =>
    run(async () => {
      const secret = await mySecret();
      const commit = commitOf(id, w.address as Hex, secret);
      let sig: Hex = "0x";
      if (needsInvite) {
        if (!invitePk) throw new Error("This exchange needs the invite link. Open the link the organiser shared (it ends with #k=…).");
        sig = await signDigest(invitePk, inviteDigest(CHAIN.id, CONTRACTS.exchange as Hex, id, w.address as Hex));
      }
      await ensureAllowance(w.sendTransaction, v.asset, w.address!, CONTRACTS.exchange, v.amount, step, sym);
      await call(w.sendTransaction, CONTRACTS.exchange, EXCHANGE_ABI, "join", [id, commit, sig, note.trim()], step, "Join and deposit");
      step(`You are in. Come back between ${when(v.joinDeadline)} and ${when(v.revealDeadline)} to reveal your secret.`);
    });

  const leave = () =>
    run(async () => {
      await call(w.sendTransaction, CONTRACTS.exchange, EXCHANGE_ABI, "leave", [id], step, "Leave and take the deposit back");
      step("You left the exchange; your deposit is back in your wallet.");
    });

  const revealMine = () =>
    run(async () => {
      const secret = await mySecret();
      const m = (await read<readonly [Hex, Hex, number, boolean]>({ to: CONTRACTS.exchange, abi: EXCHANGE_ABI, fn: "memberOf", args: [id, w.address] })) as unknown as [Hex, Hex, number, boolean];
      if (commitOf(id, w.address as Hex, secret).toLowerCase() !== m[0].toLowerCase()) {
        throw new Error("The secret in this browser does not match your commitment. Use the browser or wallet you joined with.");
      }
      await call(w.sendTransaction, CONTRACTS.exchange, EXCHANGE_ABI, "reveal", [id, w.address, secret], step, "Reveal my secret");
      step("Revealed. You will receive a gift at delivery.");
    });

  const deliver = () =>
    run(async () => {
      await call(w.sendTransaction, CONTRACTS.exchange, EXCHANGE_ABI, "distribute", [id], step, "Deliver the gifts");
      step(
        v.members >= 2 && v.revealed >= 2
          ? "Delivered. Every pair is shown below and can be re-run in the browser."
          : "Delivered: fewer than two members revealed, so every deposit went back to its owner.",
      );
    });

  const claimHeld = () =>
    run(async () => {
      await call(w.sendTransaction, CONTRACTS.exchange, EXCHANGE_ABI, "claimHeld", [v.asset], step, "Collect the waiting gift");
      step("Collected.");
    });

  const copyLink = () => navigator.clipboard?.writeText(`${window.location.origin}/exchange/${id}${needsInvite && invitePk ? `#k=${invitePk}` : ""}`);

  const timeline = [
    { label: "Joining closes", t: v.joinDeadline, on: phase === "join" },
    { label: "Reveals close, delivery opens", t: v.revealDeadline, on: phase === "reveal" },
  ];

  return (
    <div className="grid gap-10" data-testid="exchange-view">
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="sl-card grid content-start gap-5 p-6 md:p-8">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`sl-tag ${phase === "delivered" ? "ok" : phase === "refunded" ? "no" : ""}`} data-testid="ex-phase">
              {PHASE_WORDS[phase]}
            </span>
            <span className="sl-tag">#{id.toString()}</span>
            {needsInvite ? <span className="sl-tag">Invite link only</span> : <span className="sl-tag">Open to any wallet</span>}
          </div>
          <h2 className="sl-h2 !text-[34px] !leading-[40px]" data-testid="ex-name">
            {data.title || `Secret Santa #${id}`}
          </h2>
          <dl className="sl-kv">
            <dt>Gift per member</dt>
            <dd data-testid="ex-gift">
              {fromUnits(v.amount, dec)} {sym}
            </dd>
            <dt>Members</dt>
            <dd data-testid="ex-count">
              {v.members} of {v.maxMembers}
              {phase !== "join" ? ` · ${v.revealed} revealed` : ""}
            </dd>
            {timeline.map((t) => (
              <div key={t.label} className="contents">
                <dt>{t.label}</dt>
                <dd>
                  {when(t.t)}
                  {t.on ? <span className="sl-note"> · in {left(t.t - now)}</span> : null}
                </dd>
              </div>
            ))}
            <dt>Organiser</dt>
            <dd>
              <a className="sl-addr sl-u" href={explorerAddress(v.creator)} target="_blank" rel="noreferrer">
                {shortAddress(v.creator)}
              </a>{" "}
              <span className="sl-note">(no power after creating: cannot remove members, close early or take deposits)</span>
            </dd>
            <dt>Read at</dt>
            <dd className="sl-note">block {chainTime?.number.toLocaleString("en-US") ?? "…"}</dd>
          </dl>
        </div>

        <aside className="sl-card-w grid content-start gap-4 p-6" data-testid="ex-actions">
          {phase === "join" ? (
            isMember ? (
              <>
                <p className="sl-eyebrow">You are in</p>
                <p className="sl-copy">Your deposit is in the contract. Come back after joining closes to reveal your secret, or leave now and take the deposit back.</p>
                <button type="button" className="sl-pill sl-pill-lg sl-light" onClick={leave} disabled={busy} data-testid="ex-leave">
                  Leave and take it back
                </button>
              </>
            ) : (
              <>
                <p className="sl-eyebrow">Join this exchange</p>
                <p className="sl-copy">
                  Deposit {fromUnits(v.amount, dec)} {sym}. Your wallet signs a free message first: the site turns it into your secret and puts only its hash on chain.
                </p>
                {!inviteOk ? <p className="sl-status bad">This exchange needs its invite link (the one ending with #k=…). Ask the organiser for it.</p> : null}
                <label className="sl-field">
                  <span className="sl-label">Note to the group (optional, public, 140 bytes)</span>
                  <input className="sl-input" maxLength={140} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Wish list, nickname…" data-testid="ex-note" />
                </label>
                <GateButton live onClick={join} disabled={busy || !inviteOk || v.members >= v.maxMembers} testid="ex-join-btn">
                  {v.members >= v.maxMembers ? "The group is full" : `Join and deposit ${fromUnits(v.amount, dec)} ${sym}`}
                </GateButton>
              </>
            )
          ) : phase === "reveal" ? (
            isMember && !iRevealed ? (
              <>
                <p className="sl-eyebrow">Reveal your secret</p>
                <p className="sl-copy">Only members who reveal before {when(v.revealDeadline)} receive a gift. If you skip it, your own deposit comes back to you instead.</p>
                <GateButton live onClick={revealMine} disabled={busy} testid="ex-reveal-btn">
                  Reveal my secret
                </GateButton>
              </>
            ) : (
              <>
                <p className="sl-eyebrow">{isMember ? "Revealed" : "Reveals are open"}</p>
                <p className="sl-copy">
                  {isMember ? "Your secret is on chain. " : ""}
                  Delivery opens {when(v.revealDeadline)}; after that anyone can press Deliver.
                </p>
              </>
            )
          ) : phase === "deliver" ? (
            <>
              <p className="sl-eyebrow">Delivery is open</p>
              <p className="sl-copy">
                {v.members < 2 || v.revealed < 2 ? "Fewer than two members are in the draw, so delivering returns every deposit to its owner." : `The contract will draw one loop from ${v.revealed} revealed secrets and send every gift in this transaction.`} Anyone can press it.
              </p>
              <GateButton live onClick={deliver} disabled={busy} testid="ex-deliver-btn">
                Deliver the gifts
              </GateButton>
            </>
          ) : (
            <>
              <p className="sl-eyebrow">{phase === "delivered" ? "Gifts delivered" : "Deposits returned"}</p>
              <p className="sl-copy">{phase === "delivered" ? "Every revealed member gave one gift and received one gift. The pairs are below." : "Fewer than two members revealed, so everyone got their deposit back."}</p>
            </>
          )}
          {held > 0n ? (
            <div className="grid gap-2 border-l-2 border-[var(--color-gold)] bg-[var(--color-panel)] p-4">
              <p className="text-[14px]">
                {fromUnits(held, dec)} {sym} is waiting for you (the token refused the transfer at delivery).
              </p>
              <GateButton live onClick={claimHeld} disabled={busy} testid="ex-claimheld">
                Collect it
              </GateButton>
            </div>
          ) : null}
          <Status msg={msg} tone={bad ? "bad" : undefined} testid="ex-msg" />
          <button type="button" className="sl-textlink text-[14px] text-[var(--color-cran)]" onClick={copyLink}>
            Copy the link to this exchange{needsInvite && invitePk ? " (with invite key)" : ""}
          </button>
        </aside>
      </section>

      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="grid content-start gap-4">
          <h3 className="sl-h3">Members</h3>
          {data.members.length === 0 ? <p className="sl-copy">Nobody has joined yet.</p> : null}
          <ul className="grid gap-2" data-testid="ex-members">
            {data.members.map((m, i) => (
              <li key={m} className="sl-card-w flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3">
                <span className="sl-addr">{shortAddress(m)}</span>
                {m.toLowerCase() === me ? <span className="sl-tag ok">you</span> : null}
                {phase !== "join" ? <span className={`sl-tag ${data.revealed[i] ? "ok" : ""}`}>{data.revealed[i] ? "revealed" : "not revealed"}</span> : null}
                {data.notes[i] ? <span className="w-full text-[14px] text-[var(--color-muted)] [overflow-wrap:anywhere]">“{data.notes[i]}”</span> : null}
              </li>
            ))}
          </ul>
        </div>
        <div className="grid content-start gap-4">
          <h3 className="sl-h3">The draw</h3>
          {phase === "delivered" ? (
            <>
              <LoopRing loop={data.loop} me={me} />
              <ul className="grid gap-1 text-[14px]" data-testid="ex-pairs">
                {pairs.map((p) => (
                  <li key={p.giver} className="flex flex-wrap gap-2">
                    <span className="sl-addr">{shortAddress(p.giver)}</span> <span className="t-cran">gave to</span> <span className="sl-addr">{shortAddress(p.receiver)}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="sl-copy">The loop is drawn at delivery from the secrets revealed by then. Before that, nobody (organiser included) can know or choose it.</p>
          )}
          <div className="sl-card grid gap-3 p-5" data-testid="ex-proof">
            <p className="sl-eyebrow">Re-run it yourself</p>
            <p className="sl-copy">Reads the revealed secrets from the contract and recomputes the mix, the seed and the loop in this browser. No wallet needed.</p>
            <button
              type="button"
              className="sl-pill sl-dark justify-self-start"
              onClick={() => setProof(rerun(id, data.members, data.revealed, data.secrets))}
              disabled={v.revealed === 0}
              data-testid="ex-rerun"
            >
              {v.revealed === 0 ? "Nothing revealed yet" : "Re-run in my browser"}
            </button>
            {proof ? (
              <div className="grid gap-2 text-[13px]" data-testid="ex-proof-out">
                <p>
                  <span className="sl-label">mix</span> <span className="sl-addr">{proof.mix}</span>
                </p>
                <p>
                  <span className="sl-label">seed</span> <span className="sl-addr">{proof.seed}</span>
                </p>
                <p>
                  <span className="sl-label">loop</span> <span className="sl-addr">{proof.loop.map((a) => shortAddress(a)).join(" → ")}</span>
                </p>
                {(() => {
                  const same = proof.loop.length === data.loop.length && proof.loop.every((a, i) => a.toLowerCase() === data.loop[i]?.toLowerCase());
                  return (
                    <p className={`sl-tag ${same ? "ok" : "no"} justify-self-start`} data-testid="ex-proof-match">
                      {same ? "Matches the contract's loopOf()" : "Differs from the contract's loopOf()"}
                    </p>
                  );
                })()}
                {phase === "reveal" || phase === "join" ? <p className="sl-note">Not final yet: more reveals change the result until the reveal window closes.</p> : null}
              </div>
            ) : null}
          </div>
          <Link href="/method#draw" className="sl-textlink text-[14px] text-[var(--color-cran)]">
            How the draw works, and its one limit →
          </Link>
        </div>
      </section>
    </div>
  );
}
