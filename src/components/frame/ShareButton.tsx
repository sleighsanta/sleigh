"use client";

import { useState } from "react";
import { shareUrl } from "@/lib/journey";

/*
 * "Share" in the panel's top bar: the native share sheet where there is one, else the page link is copied. The # part is always
 * dropped (shareUrl), so a claim key in a fragment can never be shared by accident; /c does not show the button at all.
 */
export function ShareButton() {
  const [done, setDone] = useState(false);
  async function share() {
    const url = shareUrl(window.location.href);
    try {
      if (navigator.share) await navigator.share({ url, title: document.title });
      else {
        await navigator.clipboard.writeText(url);
        setDone(true);
        setTimeout(() => setDone(false), 1600);
      }
    } catch {
      /* closed the share sheet */
    }
  }
  return (
    <button type="button" className="kd-share" onClick={share} data-testid="panel-share">
      {done ? "Link copied" : "Share"}
      <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M8 10V2M5 5l3-3 3 3M3 8v5a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1V8" />
      </svg>
    </button>
  );
}
