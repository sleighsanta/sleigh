"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CHAIN, explorerAddress, shortAddress } from "@/config/brand";
import { CONTRACTS, exchangeLive, giftsLive } from "@/config/contracts";
import { readBlock, readCounters, type Counters } from "@/lib/reads";
import { ArrowRight } from "@/components/site/Icons";

/* "Live from Robinhood Chain": the two contracts' own counters, read in the browser, with the block they were read at. */
export function LiveCounters() {
  const [c, setC] = useState<Counters | null>(null);
  const [block, setBlock] = useState<number | null>(null);
  const [err, setErr] = useState(false);
  const any = giftsLive() || exchangeLive();
  useEffect(() => {
    if (!any) return;
    const load = () =>
      Promise.all([readCounters(), readBlock()])
        .then(([x, b]) => {
          setC(x);
          setBlock(b.number);
          setErr(false);
        })
        .catch(() => setErr(true));
    load();
    const t = setInterval(() => document.visibilityState === "visible" && load(), 30_000);
    return () => clearInterval(t);
  }, [any]);

  const cards = [
    {
      name: "SleighGifts",
      addr: CONTRACTS.gifts,
      live: giftsLive(),
      rows: c?.gifts
        ? [
            ["Gifts sent", c.gifts.giftsSent],
            ["Send transactions", c.gifts.batches],
            ["Claim links made", c.gifts.linksCreated],
            ["Links claimed", c.gifts.linksClaimed],
          ]
        : null,
    },
    {
      name: "SleighExchange",
      addr: CONTRACTS.exchange,
      live: exchangeLive(),
      rows: c?.exchange
        ? [
            ["Exchanges created", c.exchange.exchangeCount],
            ["Exchanges delivered", c.exchange.deliveredCount],
            ["Gifts delivered", c.exchange.giftsDelivered],
            ["Exchanges refunded", c.exchange.refundedCount],
          ]
        : null,
    },
  ];

  return (
    <div className="grid min-w-0 grid-cols-1 gap-10 xl:grid-cols-2" data-testid="live-counters">
      {cards.map((k) => (
        <div key={k.name} className="grid content-start" data-reveal>
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-b border-[var(--color-ink)] pb-2">
            <p className="sl-h3">{k.name === "SleighGifts" ? "Sends and claim links" : "Secret Santa exchanges"}</p>
            <p className="sl-note min-w-0">
              {k.live ? (
                <a className="sl-u" href={explorerAddress(k.addr)} target="_blank" rel="noreferrer">
                  {k.name} {shortAddress(k.addr)}
                </a>
              ) : (
                k.name
              )}
            </p>
          </div>
          {k.live ? (
            k.rows ? (
              <dl>
                {k.rows.map(([label, v]) => (
                  <div key={label as string} className="flex items-baseline justify-between gap-4 border-b border-[var(--color-line)] py-2.5">
                    <dt className="text-[15px] text-[var(--color-body)]">{label}</dt>
                    <dd className="sl-num text-[17px]">
                      <span className="sl-roll">
                        <span key={String(v)}>{(v as number).toLocaleString("en-US")}</span>
                      </span>
                    </dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="sl-note sl-reading py-3">{err ? "The chain did not answer just now. Retrying every 30 seconds." : `Reading from ${CHAIN.name}…`}</p>
            )
          ) : (
            <p className="py-3 text-[15px] text-[var(--color-body)]" data-testid={`counter-${k.name}-pending`}>
              Not deployed yet. The counters appear here, read from the contract, once it is live.
            </p>
          )}
          {k.live && block ? <p className="sl-note mt-2">Read at block {block.toLocaleString("en-US")}.</p> : null}
        </div>
      ))}
      <Link href="/evidence" className="sl-textlink text-[15px] text-[var(--color-chip)] xl:col-span-2">
        Full evidence page <ArrowRight size={14} />
      </Link>
    </div>
  );
}
