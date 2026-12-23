"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight } from "@/components/site/Icons";
import { leftUntil, stagesOf, utcStamp } from "@/lib/schedule";
import { unixNow } from "@/lib/time";

const TEXT = {
  create: {
    t: "You create it",
    d: "Pick one asset and one amount for everyone, the group size and the dates. One transaction; after it you hold no power over the exchange.",
  },
  join: {
    t: "Friends join",
    d: "Each signs a free message that becomes their secret, then deposits the gift. Anyone can leave and take it back until joining closes.",
  },
  reveal: {
    t: "Everyone reveals once",
    d: "One click and a little gas. Skip it and your own deposit comes back to you; the others still swap among themselves.",
  },
  deliver: {
    t: "Anyone delivers",
    d: "One transaction mixes the revealed secrets into the seed, draws the loop and sends every gift to its receiver.",
  },
} as const;

/*
 * The real timeline of an exchange created right now with the dates /new-exchange offers (lib/schedule), so it moves on by
 * itself after 25 December. The bar is to scale.
 */
export function Timeline() {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the visitor's clock is only known after mount
    setNow(unixNow());
    const t = setInterval(() => setNow(unixNow()), 60_000);
    return () => clearInterval(t);
  }, []);
  const st = now ? stagesOf(now) : null;
  const start = st ? st[0].at : 0;
  const end = st ? st[3].at + (st[3].at - start) * 0.08 : 1;
  const pct = (t: number) => `${(((t - start) / (end - start)) * 100).toFixed(2)}%`;
  const when = (k: number) => {
    if (!st || now === null) return "—";
    const s = st[k];
    if (s.key === "create") return `Now, ${utcStamp(now, false)}`;
    if (s.key === "join") return `Until ${utcStamp(s.until as number)}`;
    if (s.key === "reveal") return `${utcStamp(s.at, false)} to ${utcStamp(s.until as number, false)}`;
    return `From ${utcStamp(s.at)}`;
  };

  return (
    <div data-testid="timeline">
      <div className="relative mb-10 mt-2 hidden h-12 md:block" aria-hidden="true">
        {st ? (
          <>
            <div className="absolute inset-x-0 top-5 h-px bg-[var(--color-rule)]" />
            <div className="absolute top-[18px] h-[6px] bg-[var(--color-gold)]" style={{ left: 0, width: pct(st[1].until as number) }} />
            <div className="absolute top-[18px] h-[6px] bg-[var(--color-gold)]" style={{ left: pct(st[2].at), width: `calc(${pct(st[2].until as number)} - ${pct(st[2].at)})` }} />
            <div className="absolute top-[13px] size-4 -translate-x-1/2 rounded-full border-2 border-[var(--color-cran)] bg-[var(--color-snow)]" style={{ left: pct(st[3].at) }} />
            <div className="absolute top-0 h-11 w-px bg-[var(--color-ink)]" style={{ left: 0 }} />
            <span className="sl-label absolute top-[30px]" style={{ left: 6 }}>
              now
            </span>
            <span className="sl-label absolute top-[30px] -translate-x-1/2 whitespace-nowrap" style={{ left: pct(st[2].at) }}>
              joining closes
            </span>
            <span className="sl-label absolute top-[30px] -translate-x-1/2 whitespace-nowrap !text-[var(--color-cran)]" style={{ left: pct(st[3].at) }}>
              delivery
            </span>
          </>
        ) : null}
      </div>
      <ol className="grid grid-cols-1 border-t border-[var(--color-ink)] md:grid-cols-4 md:border-t-0">
        {(["create", "join", "reveal", "deliver"] as const).map((k, i) => (
          <li key={k} className="grid content-start gap-2 border-b border-[var(--color-line)] py-5 md:border-b-0 md:border-l md:px-5 md:py-0 md:first:border-l-0 md:first:pl-0" data-reveal style={{ ["--i" as string]: i }}>
            <p className={`sl-num text-[13px] ${k === "deliver" ? "text-[var(--color-cran)]" : "text-[var(--color-body)]"}`} data-testid={`tl-${k}`}>
              {when(i)}
            </p>
            <p className="sl-h3">{TEXT[k].t}</p>
            <p className="sl-copy">{TEXT[k].d}</p>
          </li>
        ))}
      </ol>
      <div className="mt-10 flex flex-wrap items-baseline gap-x-6 gap-y-3">
        <Link href="/new-exchange" className="sl-pill sl-pill-lg sl-dark" data-testid="tl-start">
          Start a Secret Santa
        </Link>
        <span className="sl-note">
          {st && now !== null && leftUntil(st[1].until as number, now) ? `Joining would stay open for ${leftUntil(st[1].until as number, now)}. ` : ""}
          Any other date works too: birthdays, a team party, the new year.
        </span>
        <Link href="/exchanges" className="sl-textlink text-[15px] text-[var(--color-chip)]">
          See open exchanges <ArrowRight size={14} />
        </Link>
      </div>
    </div>
  );
}
