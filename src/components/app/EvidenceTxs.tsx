"use client";

import { useEffect, useState } from "react";
import { explorerTx, shortAddress } from "@/config/brand";
import { EVIDENCE_TXS, giftsLive } from "@/config/contracts";
import { rpcCall } from "@/lib/client";

type Receipt = { status: string; gasUsed: string; blockNumber: string };

/* Team transactions, with gas and status read from each receipt (never typed in). Empty until real transactions exist. */
export function EvidenceTxs() {
  const [r, setR] = useState<(Receipt | null)[]>([]);
  useEffect(() => {
    if (!EVIDENCE_TXS.length) return;
    Promise.all(EVIDENCE_TXS.map((t) => rpcCall<Receipt | null>("eth_getTransactionReceipt", [t.hash]).catch(() => null))).then(setR);
  }, []);
  if (!EVIDENCE_TXS.length)
    return (
      <p className="sl-status" data-testid="evidence-txs-empty">
        {giftsLive() ? "No team transactions listed yet." : "No transactions yet: the contracts are not deployed."} Each real send, link, claim and exchange delivery by the team will be listed here with its gas read from the receipt.
      </p>
    );
  return (
    <ul className="grid gap-2">
      {EVIDENCE_TXS.map((t, i) => (
        <li key={t.hash} className="sl-card-w flex flex-wrap items-center gap-3 px-4 py-3 text-[14px]">
          <a className="sl-addr sl-u" href={explorerTx(t.hash)} target="_blank" rel="noreferrer">
            {shortAddress(t.hash, 10, 6)}
          </a>
          <span>{t.what}</span>
          <span className="sl-note ml-auto">{r[i] ? `${r[i]!.status === "0x1" ? "success" : "failed"} · ${Number(BigInt(r[i]!.gasUsed)).toLocaleString("en-US")} gas · block ${Number(BigInt(r[i]!.blockNumber)).toLocaleString("en-US")}` : "reading…"}</span>
        </li>
      ))}
    </ul>
  );
}
