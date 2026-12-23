"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CHAIN, shortAddress } from "@/config/brand";
import { exchangeLive } from "@/config/contracts";
import { explain } from "@/lib/client";
import { assetOf, readBlock, readExchangeList, type ExchangeRow } from "@/lib/reads";
import { fromUnits, phaseOf } from "@/lib/sleigh";

const WORDS = { join: "Open for joining", reveal: "Reveal window", deliver: "Ready to deliver", delivered: "Delivered", refunded: "Refunded" } as const;

export function ExchangeList() {
  const [rows, setRows] = useState<ExchangeRow[] | null>(null);
  const [count, setCount] = useState(0);
  const [now, setNow] = useState(0);
  const [block, setBlock] = useState(0);
  const [err, setErr] = useState("");
  useEffect(() => {
    if (!exchangeLive()) return;
    Promise.all([readExchangeList(40), readBlock()])
      .then(([l, b]) => {
        setRows(l.rows);
        setCount(l.count);
        setNow(b.time);
        setBlock(b.number);
      })
      .catch((e) => setErr(explain(e)));
  }, []);
  if (!exchangeLive()) return <p className="sl-status" data-testid="list-not-deployed">SleighExchange is not deployed yet. Exchanges appear here, read from the contract, as soon as it is live.</p>;
  if (err) return <p className="sl-status bad">{err}</p>;
  if (!rows) return <p className="sl-note sl-shimmer">Reading exchanges from {CHAIN.name}…</p>;
  if (rows.length === 0)
    return (
      <p className="sl-status" data-testid="list-empty">
        No exchange has been created yet.{" "}
        <Link className="sl-u" href="/new-exchange">
          Start the first one
        </Link>
        .
      </p>
    );
  return (
    <div className="grid gap-3" data-testid="ex-list">
      <p className="sl-note">
        {count} exchange{count === 1 ? "" : "s"} on the contract, newest first · read at block {block.toLocaleString("en-US")}
      </p>
      {rows.map((r) => {
        const a = assetOf(r.view.asset);
        const ph = phaseOf(r.view, now);
        return (
          <Link key={r.id.toString()} href={`/exchange/${r.id}`} className="sl-card-w grid grid-cols-1 gap-2 px-5 py-4 transition-colors hover:bg-[var(--color-panel)] sm:grid-cols-[60px_minmax(0,1fr)_auto_auto] sm:items-center sm:gap-5">
            <span className="sl-mono text-[var(--color-muted)]">#{r.id.toString()}</span>
            <span className="min-w-0 truncate font-medium">{r.title || `Secret Santa #${r.id}`}</span>
            <span className="text-[14px] text-[var(--color-body)]">
              {fromUnits(r.view.amount, a?.decimals ?? 18)} {a?.symbol ?? shortAddress(r.view.asset)} · {r.view.members}/{r.view.maxMembers}
            </span>
            <span className={`sl-tag ${ph === "delivered" ? "ok" : ph === "refunded" ? "no" : ""} justify-self-start`}>{WORDS[ph]}</span>
          </Link>
        );
      })}
    </div>
  );
}
