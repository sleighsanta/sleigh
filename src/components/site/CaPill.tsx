"use client";

import { useState } from "react";
import { BRAND, LAUNCHPAD, TOKEN, explorerToken } from "@/config/brand";
import { CheckIcon, CopyIcon } from "@/components/site/Icons";

/* The token address, copyable. Before launch it says TBA and copies nothing. */
export function CaPill({ testid = "ca-pill" }: { testid?: string }) {
  const [done, setDone] = useState(false);
  const live = TOKEN.isLive;
  return (
    <div className="flex min-w-0 items-center gap-3 rounded-[3px] border border-current/25 py-1.5 pl-3 pr-2" data-testid={testid}>
      <span className="sl-label shrink-0 !text-current opacity-70">{BRAND.symbol} CA</span>
      <span className={`min-w-0 flex-1 [overflow-wrap:anywhere] ${live ? "font-mono text-[13px]" : "text-[14px]"}`}>{live ? BRAND.ca : `TBA, launches on ${LAUNCHPAD.name}`}</span>
      {live ? (
        <>
          <button
            type="button"
            className="qs-iconbtn"
            aria-label="Copy token address"
            data-testid="ca-copy"
            onClick={() => {
              navigator.clipboard?.writeText(BRAND.ca).then(() => {
                setDone(true);
                setTimeout(() => setDone(false), 1500);
              });
            }}
          >
            {done ? <CheckIcon size={14} /> : <CopyIcon size={14} />}
          </button>
          <a className="sl-u px-1 text-[13px]" href={LAUNCHPAD.tokenUrl(BRAND.ca)} target="_blank" rel="noreferrer">
            {LAUNCHPAD.name}
          </a>
          <a className="sl-u px-1 text-[13px]" href={explorerToken(BRAND.ca)} target="_blank" rel="noreferrer">
            Explorer
          </a>
        </>
      ) : null}
    </div>
  );
}
