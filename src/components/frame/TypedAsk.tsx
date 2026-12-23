"use client";

import { useEffect, useState } from "react";
import { tick } from "@/lib/sound";

export const TYPE_MS = 30;

/*
 * The panel's input line that types its own question, then "sends" it (the send button lights up). Without JS, under reduced
 * motion or in a hidden tab the full text is there from the start. Decorative: the page heading carries the meaning.
 */
export function TypedAsk({ text }: { text: string }) {
  const [shown, setShown] = useState(text);
  const [phase, setPhase] = useState<"typing" | "sent">("sent");
  useEffect(() => {
    if (!document.documentElement.classList.contains("js")) return;
    let i = 0;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the typing starts only in the browser, after the page is shown
    setShown("");
    setPhase("typing");
    const t = setInterval(() => {
      i += 1;
      setShown(text.slice(0, i));
      if (i % 2 === 0) tick();
      if (i >= text.length) {
        clearInterval(t);
        setPhase("sent");
      }
    }, TYPE_MS);
    return () => clearInterval(t);
  }, [text]);
  return (
    <div className="kd-input" data-phase={phase} aria-hidden="true" data-testid="typed-ask">
      <span className="kd-typed">
        {shown}
        <span className="kd-caret" />
      </span>
      <span className="kd-send">
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 11l6-6M6 5h5v5" />
        </svg>
      </span>
    </div>
  );
}
