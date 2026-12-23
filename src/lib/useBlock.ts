"use client";

import { useEffect, useState } from "react";
import { readBlock } from "@/lib/reads";

/** The latest Robinhood Chain block, read in the browser every 15 s while the tab is visible. */
export function useBlock() {
  const [b, setB] = useState<{ number: number; time: number } | null>(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    let on = true;
    const load = () =>
      readBlock()
        .then((x) => on && (setB(x), setErr(false)))
        .catch(() => on && setErr(true));
    load();
    const t = setInterval(() => document.visibilityState === "visible" && load(), 15_000);
    return () => {
      on = false;
      clearInterval(t);
    };
  }, []);
  return { block: b, err };
}
