"use client";

import { useEffect, useState } from "react";
import { Mark } from "@/components/site/Mark";
import { CHAIN, explorerTx } from "@/config/brand";
import { postDate } from "@/lib/journey";
import { rpc } from "@/lib/rpc";
import { thump } from "@/lib/sound";

/*
 * The card shown after a real send or claim, and only then: the recto is our night scene with a caption, the verso carries a
 * handwritten note, the SLEIGH stamp and a postmark with the transaction's own block and that block's date (read from the
 * chain). Turn it over with the round arrow buttons.
 */
export function Postcard({ title, caption, note, block, tx, testid = "postcard" }: { title: string; caption: string; note: string[]; block: number; tx: string; testid?: string }) {
  const [side, setSide] = useState<"recto" | "verso">("recto");
  const [when, setWhen] = useState<number | null>(null);
  useEffect(() => {
    rpc<{ timestamp: string } | null>("eth_getBlockByNumber", [`0x${block.toString(16)}`, false])
      .then((b) => b && setWhen(parseInt(b.timestamp, 16) * 1000))
      .catch(() => setWhen(null));
  }, [block]);
  const turn = (to: "recto" | "verso") => {
    setSide(to);
    if (to === "verso") setTimeout(thump, 900);
  };
  return (
    <div className="pc-wrap" data-testid={testid}>
      <div className="pc-stack" data-side={side}>
        <div className="pc-card">
          <div className="pc-face pc-recto">
            <div className="pc-img">
              <img src="/scene/valley.webp" alt="" loading="lazy" />
              <span className="pc-caption">{caption}</span>
            </div>
          </div>
          <div className="pc-face pc-verso" aria-hidden={side === "recto"}>
            <div className="pc-left">
              <div className="pc-mark" aria-label="Postmark">
                <span>
                  <Mark size={22} />
                </span>
                <span>
                  SLEIGH POST
                  <br />
                  {when ? postDate(when) : "DATE READING"}
                  <br />
                  BLOCK #{block.toLocaleString("en-US")}
                </span>
              </div>
            </div>
            <div className="pc-hand self-center">
              {note.map((l, i) => (
                <p key={i}>{l}</p>
              ))}
            </div>
            <svg className="pc-stamp" viewBox="0 0 60 72" aria-label="SLEIGH stamp">
              <defs>
                <mask id="pc-edge">
                  <rect width="60" height="72" fill="#fff" />
                  {Array.from({ length: 6 }, (_, i) => (
                    <g key={i}>
                      <circle cx={5 + i * 10} cy="0" r="2.6" fill="#000" />
                      <circle cx={5 + i * 10} cy="72" r="2.6" fill="#000" />
                    </g>
                  ))}
                  {Array.from({ length: 7 }, (_, i) => (
                    <g key={i}>
                      <circle cx="0" cy={6 + i * 10} r="2.6" fill="#000" />
                      <circle cx="60" cy={6 + i * 10} r="2.6" fill="#000" />
                    </g>
                  ))}
                </mask>
              </defs>
              <g mask="url(#pc-edge)">
                <rect width="60" height="72" fill="#FDFCFA" />
                <rect x="5" y="5" width="50" height="62" fill="#760300" />
                <g transform="translate(10 12) scale(1.25)">
                  <path d="M15 7.5h8.5v7H15z" fill="#FAD17A" />
                  <path d="M6 14.5h19.5c1.4 0 2.2 1.1 1.9 2.4l-.8 3.1c-.4 1.4-1.5 2.2-2.9 2.2H11.5C8.6 22.2 6.6 20.4 6 18z" fill="#FDFCFA" />
                  <path d="M8 25.2h17.5c1.6 0 2.6-.9 2.6-2.2" fill="none" stroke="#FDFCFA" strokeWidth="2.2" strokeLinecap="round" />
                </g>
                <text x="30" y="61" textAnchor="middle" fill="#FDFCFA" fontSize="7" fontFamily="ui-monospace, monospace">
                  {CHAIN.id}
                </text>
              </g>
            </svg>
          </div>
        </div>
      </div>
      <div className="pc-side">
        <p className="rv-line">{title}</p>
        <div className="flex flex-wrap justify-center gap-3">
          <button type="button" className="sl-pill sl-light" onClick={() => turn("recto")} aria-label="Show the front" disabled={side === "recto"}>
            ←
          </button>
          <button type="button" className="sl-pill sl-light" onClick={() => turn("verso")} disabled={side === "verso"} data-testid={`${testid}-turn`}>
            → Turn it over
          </button>
        </div>
        <a className="pc-black" href={explorerTx(tx)} target="_blank" rel="noreferrer">
          View the transaction
        </a>
      </div>
    </div>
  );
}
