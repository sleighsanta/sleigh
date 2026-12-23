"use client";

import { useCallback, useEffect, useState } from "react";
import type { Hex } from "viem";
import { useWallet } from "@/components/wallet/WalletProvider";
import { GateButton, Status } from "@/components/app/Gate";
import { Postcard } from "@/components/app/Postcard";
import { call } from "@/components/app/tx";
import { CHAIN, explorerAddress, isAddress, shortAddress } from "@/config/brand";
import { CONTRACTS, giftsLive } from "@/config/contracts";
import { GIFTS_ABI } from "@/lib/abi";
import { explain } from "@/lib/client";
import { assetOf, readBlock, readLink, type LinkView } from "@/lib/reads";
import { claimDigest, fromUnits, keyAddress, keyFromFragment, signDigest } from "@/lib/sleigh";

/** "#s=<key>-<to>-<sig>": a claim already signed for one receiver, which anyone with gas can submit. */
function signedFromFragment(hash: string) {
  const m = /(?:^#|&)s=(0x[0-9a-fA-F]{40})-(0x[0-9a-fA-F]{40})-(0x[0-9a-fA-F]{130})(?:&|$)/.exec(hash);
  return m ? { key: m[1] as Hex, to: m[2] as Hex, sig: m[3] as Hex } : null;
}

const CLAIM_KEY = "sleigh:claim-fragment";

export function ClaimLink() {
  const w = useWallet();
  const [pk, setPk] = useState<Hex | null>(null);
  const [signed, setSigned] = useState<ReturnType<typeof signedFromFragment>>(null);
  const [link, setLink] = useState<LinkView | null | undefined>(undefined);
  const [now, setNow] = useState(0);
  const [to, setTo] = useState("");
  const [msg, setMsg] = useState("");
  const [bad, setBad] = useState(false);
  const [busy, setBusy] = useState(false);
  const [helper, setHelper] = useState("");
  const [paste, setPaste] = useState("");
  const [card, setCard] = useState<{ block: number; tx: string; to: string } | null>(null);

  useEffect(() => {
    // The key is read once from the # part, then the address bar is cleared so it cannot be copied, shared or kept in history.
    // A copy stays in this tab's sessionStorage only, so a reload of the same tab still finds the gift.
    const read = () => {
      let frag = window.location.hash;
      if (keyFromFragment(frag) || signedFromFragment(frag)) {
        try {
          sessionStorage.setItem(CLAIM_KEY, frag);
        } catch {
          /* storage off: the key lives in memory only */
        }
        history.replaceState(null, "", window.location.pathname + window.location.search);
      } else {
        try {
          frag = sessionStorage.getItem(CLAIM_KEY) ?? "";
        } catch {
          frag = "";
        }
      }
      setPk(keyFromFragment(frag));
      setSigned(signedFromFragment(frag));
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser-only values (URL fragment, storage, clock) are read after mount
    if (w.address && !to) setTo(w.address);
  }, [w.address, to]);

  const keyAddr = pk ? keyAddress(pk) : (signed?.key ?? null);
  const load = useCallback(async () => {
    if (!keyAddr || !giftsLive()) return;
    try {
      const [l, b] = await Promise.all([readLink(keyAddr), readBlock()]);
      setLink(l);
      setNow(b.time);
    } catch (e) {
      setBad(true);
      setMsg(explain(e));
    }
  }, [keyAddr]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser-only values (URL fragment, storage, clock) are read after mount
    load();
  }, [load]);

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

  if (!giftsLive()) return <p className="sl-status" data-testid="claim-not-deployed">SleighGifts is not deployed yet, so no claim link can exist yet.</p>;
  if (!keyAddr)
    return (
      <div className="sl-card grid gap-4 p-6 md:p-8" data-testid="claim-empty">
        <p className="sl-copy">Open the link you received (it ends with #k=…), or paste it here. The key after the # stays in this browser: browsers never send that part to a server.</p>
        <input className="sl-input mono" value={paste} onChange={(e) => setPaste(e.target.value)} placeholder="https://…/c#k=0x…" data-testid="claim-paste" />
        <button
          type="button"
          className="sl-pill sl-pill-lg sl-dark justify-self-start"
          onClick={() => {
            const i = paste.indexOf("#");
            if (i >= 0) window.location.hash = paste.slice(i);
          }}
        >
          Open this link
        </button>
      </div>
    );
  if (link === undefined) return <p className="sl-note sl-shimmer">Reading the link from {CHAIN.name}…</p>;
  if (link === null) return <p className="sl-status bad" data-testid="claim-missing">No gift is attached to this link on SleighGifts. Check that the whole link was copied.</p>;

  const a = assetOf(link.token);
  const amt = `${fromUnits(link.amount, a?.decimals ?? 18)} ${a?.symbol ?? shortAddress(link.token)}`;
  const expired = now >= link.expiry;
  const toOk = isAddress(to.trim());

  const claim = () =>
    run(async () => {
      if (signed) {
        const r = await call(w.sendTransaction, CONTRACTS.gifts, GIFTS_ABI, "claim", [signed.key, signed.to, signed.sig], setMsg, "Submit the claim");
        setMsg(`Claimed: ${amt} went to ${signed.to}.`);
        setCard({ block: r.blockNumber, tx: r.hash, to: signed.to });
        return;
      }
      const sig = await signDigest(pk!, claimDigest(CHAIN.id, CONTRACTS.gifts as Hex, keyAddr, to.trim() as Hex));
      const r = await call(w.sendTransaction, CONTRACTS.gifts, GIFTS_ABI, "claim", [keyAddr, to.trim(), sig], setMsg, "Claim the gift");
      setMsg(`Claimed: ${amt} is in ${to.trim()}.`);
      setCard({ block: r.blockNumber, tx: r.hash, to: to.trim() });
    });

  const reclaim = () =>
    run(async () => {
      await call(w.sendTransaction, CONTRACTS.gifts, GIFTS_ABI, "reclaim", [keyAddr], setMsg, "Return it to the sender");
      setMsg(`Returned to the sender ${link.sender}.`);
    });

  async function makeHelper() {
    if (!pk || !toOk) return;
    const sig = await signDigest(pk, claimDigest(CHAIN.id, CONTRACTS.gifts as Hex, keyAddr!, to.trim() as Hex));
    setHelper(`${window.location.origin}/c#s=${keyAddr}-${to.trim()}-${sig}`);
  }

  return (
    <div className="grid gap-6">
    {card ? <Postcard title={`${amt}, claimed.`} caption="A gift for you" note={[`${amt}`, `now in ${shortAddress(card.to)}.`, "Merry Christmas!"]} block={card.block} tx={card.tx} testid="claim-postcard" /> : null}
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]" data-testid="claim-view">
      <div className="sl-card grid content-start gap-5 p-6 md:p-8">
        <span className={`sl-tag justify-self-start ${link.state === 2 ? "ok" : link.state === 3 ? "no" : ""}`} data-testid="claim-state">
          {link.state === 1 ? (expired ? "Expired, not claimed" : "Waiting to be claimed") : link.state === 2 ? "Already claimed" : "Returned to the sender"}
        </span>
        <p className="sl-h2 !text-[40px]" data-testid="claim-amount">
          {amt}
        </p>
        <dl className="sl-kv">
          <dt>From</dt>
          <dd>
            <a className="sl-addr sl-u" href={explorerAddress(link.sender)} target="_blank" rel="noreferrer">
              {shortAddress(link.sender)}
            </a>
          </dd>
          <dt>Claim before</dt>
          <dd>{new Date(link.expiry * 1000).toUTCString().replace(" GMT", " UTC")}</dd>
          <dt>Link key</dt>
          <dd className="sl-addr">{shortAddress(keyAddr)}</dd>
        </dl>
        {signed ? <p className="sl-copy">This is a signed claim for {shortAddress(signed.to)}. Submitting it sends the gift to that address only; whoever submits pays the gas.</p> : null}
      </div>
      <aside className="sl-card-w grid content-start gap-4 p-6">
        {link.state === 1 && !expired ? (
          <>
            {!signed ? (
              <label className="sl-field">
                <span className="sl-label">Send it to</span>
                <input className="sl-input mono" value={to} onChange={(e) => setTo(e.target.value)} placeholder="0x…" data-testid="claim-to" />
              </label>
            ) : null}
            <GateButton live onClick={claim} disabled={busy || (!signed && !toOk)} testid="claim-btn">
              {signed ? "Submit this claim" : "Claim the gift"}
            </GateButton>
            <p className="sl-note">Claiming costs a little ETH on {CHAIN.name} for gas. No ETH yet? Make a signed claim for your address and send it to anyone who can submit it, such as the sender.</p>
            {!signed && pk ? (
              <button type="button" className="sl-textlink text-[14px] text-[var(--color-cran)]" onClick={makeHelper} disabled={!toOk} data-testid="claim-helper">
                Make a signed claim for this address
              </button>
            ) : null}
            {helper ? (
              <div className="grid gap-2">
                <p className="sl-addr text-[12px]" data-testid="claim-helper-link">
                  {helper}
                </p>
                <button type="button" className="sl-pill sl-light justify-self-start" onClick={() => navigator.clipboard?.writeText(helper)}>
                  Copy
                </button>
              </div>
            ) : null}
          </>
        ) : link.state === 1 && expired ? (
          <>
            <p className="sl-copy">This link expired before anyone claimed it. Anyone can return it; it can only go back to the sender.</p>
            <GateButton live onClick={reclaim} disabled={busy} testid="claim-reclaim">
              Return it to the sender
            </GateButton>
          </>
        ) : (
          <p className="sl-copy">Nothing left to do: each link pays out once.</p>
        )}
        <Status msg={msg} tone={bad ? "bad" : undefined} testid="claim-status" />
      </aside>
    </div>
    </div>
  );
}
