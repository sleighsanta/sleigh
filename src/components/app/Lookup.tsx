"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { parseLookup } from "@/lib/journey";

/*
 * "Look up a gift": one chat-style input. A claim link opens the claim page with only its # part (the key never reaches a
 * server); a number or an exchange URL opens that Secret Santa exchange. Without JS the form posts nothing: the two plain
 * links below it still work.
 */
export function Lookup() {
  const router = useRouter();
  const [v, setV] = useState("");
  const [why, setWhy] = useState("");
  function go(e: React.FormEvent) {
    e.preventDefault();
    const r = parseLookup(v);
    if (r.kind === "bad") return setWhy(r.why);
    setWhy("");
    if (r.kind === "link") router.push(`/c${r.fragment}`);
    else router.push(`/exchange/${r.id}`);
  }
  return (
    <form onSubmit={go} className="grid justify-items-center gap-3" data-testid="lookup">
      <label className="kd-input live">
        <span className="sr-only">A claim link or an exchange number</span>
        <input value={v} onChange={(e) => setV(e.target.value)} placeholder="Paste a claim link, or type an exchange number" spellCheck={false} autoComplete="off" data-testid="lookup-input" />
        <button type="submit" className="kd-send" aria-label="Look it up" data-testid="lookup-go">
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M5 11l6-6M6 5h5v5" />
          </svg>
        </button>
      </label>
      {why ? (
        <p className="sl-status bad" role="status" data-testid="lookup-why">
          {why}
        </p>
      ) : null}
    </form>
  );
}
