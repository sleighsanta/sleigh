"use client";

import { useMemo, useState } from "react";
import type { Hex } from "viem";
import { demoDraw, seedFromText } from "@/lib/loopDemo";

const INITIAL_SEED = "25 December 2026";

function randomSeed(): string {
  const b = new Uint8Array(32);
  crypto.getRandomValues(b);
  return `0x${Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("")}`;
}

const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-3)}`;

/*
 * The Secret Santa loop, computed for real: stand-in members sit on the ring in join order and the arrows come from loopOf()
 * in src/lib/sleigh.ts (the same rule the exchange contract runs) for the seed shown. "Draw again" picks a fresh random seed and
 * the arrows ink in along the loop, one giver after the next, which is the site's one signature motion.
 */
export function LoopTag() {
  const [n, setN] = useState(6);
  const [seedText, setSeedText] = useState(INITIAL_SEED);
  const seed: Hex = useMemo(() => seedFromText(seedText || INITIAL_SEED), [seedText]);
  const { members, loop } = useMemo(() => demoDraw(n, seed), [n, seed]);

  const C = 150;
  const R = 104;
  const pos = members.map((_, i) => {
    const a = (2 * Math.PI * i) / n - Math.PI / 2;
    return { x: C + R * Math.cos(a), y: C + R * Math.sin(a), a };
  });
  const at = (addr: string) => pos[members.indexOf(addr as Hex)];
  const arcs = loop.map((g, k) => {
    const p = at(g);
    const q = at(loop[(k + 1) % n]);
    const mx = (p.x + q.x) / 2;
    const my = (p.y + q.y) / 2;
    // pull the curve towards the centre; trim both ends so the arrow stops at the node's edge
    const cx = C + (mx - C) * 0.25;
    const cy = C + (my - C) * 0.25;
    const trim = (x: number, y: number, tx: number, ty: number, d: number) => {
      const l = Math.hypot(tx - x, ty - y) || 1;
      return { x: x + ((tx - x) / l) * d, y: y + ((ty - y) / l) * d };
    };
    const s = trim(p.x, p.y, cx, cy, 11);
    const e = trim(q.x, q.y, cx, cy, 14);
    return { k, d: `M${s.x.toFixed(1)} ${s.y.toFixed(1)} Q${cx.toFixed(1)} ${cy.toFixed(1)} ${e.x.toFixed(1)} ${e.y.toFixed(1)}` };
  });

  return (
    <div className="sl-tagcard grid gap-5 p-5 sm:p-7" data-testid="loop-tag">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="sl-h3 text-[var(--color-snow)]">Who gives to whom</p>
          <p className="mt-1 text-[14px] leading-[20px] text-[rgb(253_252_250/0.72)]">
            {n} members, one loop, nobody draws themselves.
          </p>
        </div>
        {/* the tag's string hole */}
        <span aria-hidden="true" className="mt-1 size-4 shrink-0 rounded-full border-2 border-[var(--color-gold)] bg-[var(--color-snow)]" />
      </div>

      <svg viewBox="-34 0 368 300" className="mx-auto block w-full max-w-[360px]" role="img" aria-label={`Giving loop of ${n} members for the seed shown`} data-testid="loop-svg">
        <defs>
          <marker id="sl-head" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0 0L10 5L0 10z" fill="#FAD17A" />
          </marker>
        </defs>
        <circle cx={C} cy={C} r={R} fill="none" stroke="rgb(253 252 250 / 0.18)" strokeDasharray="2 5" />
        <g key={`${seed}-${n}`} className="sl-arcs go" fill="none" stroke="#FAD17A" strokeWidth="1.6" strokeLinecap="round">
          {arcs.map((a) => (
            <path key={a.k} className="sl-arc" d={a.d} pathLength={1} markerEnd="url(#sl-head)" style={{ ["--i" as string]: a.k }} />
          ))}
        </g>
        {pos.map((p, i) => {
          const lx = C + (R + 24) * Math.cos(p.a);
          const ly = C + (R + 24) * Math.sin(p.a);
          return (
            <g key={i}>
              <circle cx={p.x} cy={p.y} r="8" fill="#FDFCFA" />
              <text x={p.x} y={p.y + 3} textAnchor="middle" fontSize="8.5" fontWeight="600" fill="#01193E" fontFamily="var(--font-quicksand), sans-serif">
                {String.fromCharCode(65 + i)}
              </text>
              {n <= 8 ? (
                <text x={lx} y={ly + 3} textAnchor={Math.abs(Math.cos(p.a)) < 0.3 ? "middle" : Math.cos(p.a) > 0 ? "start" : "end"} fontSize="8" fill="rgb(253 252 250 / 0.6)" fontFamily="ui-monospace, monospace">
                  {short(members[i])}
                </text>
              ) : null}
            </g>
          );
        })}
      </svg>

      <ol className="grid grid-cols-2 gap-x-4 gap-y-0.5 text-[14px] sm:grid-cols-3" data-testid="loop-pairs">
        {loop.map((g, k) => (
          <li key={k} className="flex items-center gap-1.5">
            <b className="font-semibold">{String.fromCharCode(65 + members.indexOf(g))}</b>
            <span aria-hidden="true" className="text-[var(--color-gold)]">→</span>
            <span className="sr-only">gives to</span>
            <b className="font-semibold">{String.fromCharCode(65 + members.indexOf(loop[(k + 1) % n]))}</b>
          </li>
        ))}
      </ol>

      <div className="grid gap-3 border-t border-[rgb(253_252_250/0.2)] pt-4">
        <label className="grid gap-1">
          <span className="sl-label !text-[rgb(253_252_250/0.6)]">Seed (type your own)</span>
          <input
            className="sl-line mono !border-[rgb(253_252_250/0.35)] !text-[var(--color-snow)]"
            value={seedText}
            onChange={(e) => setSeedText(e.target.value)}
            spellCheck={false}
            autoComplete="off"
            data-testid="loop-seed"
          />
        </label>
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className="sl-pill bg-[var(--color-gold)] text-[#0a0a0a] hover:bg-[#FBF7C9]" onClick={() => setSeedText(randomSeed())} data-testid="loop-redraw">
            Draw again
          </button>
          <span className="flex items-center gap-1" role="group" aria-label="Number of members">
            <button type="button" className="sl-pill h-9 w-9 !px-0 border-[rgb(253_252_250/0.35)] text-[var(--color-snow)]" onClick={() => setN(Math.max(2, n - 1))} aria-label="One member fewer" disabled={n <= 2}>
              −
            </button>
            <span className="sl-num w-8 text-center text-[14px]" aria-live="polite">
              {n}
            </span>
            <button type="button" className="sl-pill h-9 w-9 !px-0 border-[rgb(253_252_250/0.35)] text-[var(--color-snow)]" onClick={() => setN(Math.min(12, n + 1))} aria-label="One member more" disabled={n >= 12}>
              +
            </button>
          </span>
        </div>
        <p className="text-[13px] leading-[19px] text-[rgb(253_252_250/0.66)]">
          Computed in this browser with the draw rule the exchange contract runs. In a real exchange the seed comes from every revealed member&apos;s secret, so nobody picks it.
        </p>
      </div>
    </div>
  );
}
