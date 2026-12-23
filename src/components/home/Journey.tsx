"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CabinScene } from "@/components/scene/CabinScene";
import { CHAIN } from "@/config/brand";
import { BRAND_ASSETS } from "@/config/brandArt";
import { giftsLive } from "@/config/contracts";
import { narration, postDate } from "@/lib/journey";
import { readCounters } from "@/lib/reads";
import { bell } from "@/lib/sound";
import { useBlock } from "@/lib/useBlock";

const CHOICES = [
  { href: "/send", label: "Send to many", icon: "send-to-many", testid: "choice-send" },
  { href: "/send#links", label: "Claim links", icon: "claim-links", testid: "choice-links" },
  { href: "/new-exchange", label: "Secret Santa", icon: "secret-santa", testid: "choice-santa" },
  { href: "/lookup", label: "Look up a gift", icon: "look-up-a-gift", testid: "choice-lookup" },
];

type Stage = "cabin" | "dive" | "story";
const DIVE_MS = 1200;
const LINE_MS = 2800;

/*
 * The home page: the train cabin with the wide window; Enter dives through the window into the night scene, two narration
 * lines read from the chain appear one after the other, then the question and the four ways to give. Without JS (or under
 * reduced motion, or in a hidden tab) everything is simply stacked and Enter is a link to the question.
 */
export function Journey() {
  const [stage, setStage] = useState<Stage>("cabin");
  const [line, setLine] = useState(0);
  const { block, err } = useBlock();
  const [gifts, setGifts] = useState<number | null>(null);
  const [giftsErr, setGiftsErr] = useState(false);
  const live = giftsLive();

  useEffect(() => {
    if (!live) return;
    readCounters()
      .then((c) => setGifts(c.gifts?.giftsSent ?? null))
      .catch(() => setGiftsErr(true));
  }, [live]);

  useEffect(() => {
    // Coming back from a tool ("New gift"): straight to the question.
    if (window.location.hash === "#journey" && document.documentElement.classList.contains("js")) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- the URL fragment is only readable in the browser
      setStage("story");
      setLine(2);
    }
  }, []);

  useEffect(() => {
    if (stage !== "story" || line >= 2) return;
    const t = setTimeout(() => setLine((l) => l + 1), LINE_MS);
    return () => clearTimeout(t);
  }, [stage, line]);

  function enter(e: React.MouseEvent) {
    if (!document.documentElement.classList.contains("js")) return;
    e.preventDefault();
    bell();
    setStage("dive");
    setTimeout(() => {
      setStage("story");
      setLine(0);
      history.replaceState(null, "", "#journey");
    }, DIVE_MS);
  }

  const n = narration(CHAIN.name, block?.number ?? null, live, gifts, err || giftsErr);
  const date = block ? postDate(block.time * 1000) : "DATE READING";

  return (
    <div className="sl-home" data-stage={stage} data-line={line} data-testid="home">
      <section className="sl-cabin" aria-label="SLEIGH" data-testid="hero">
        <CabinScene className="sl-cabin-art" />
        <div className="sl-cabin-copy">
          <h1 className="rv-display" data-testid="hero-title">
            Send Christmas
            <br />
            Onchain
          </h1>
          <p className="rv-sub">Gifts for everyone on your list, in one transaction.</p>
          <a href="#journey" className="rv-enter" onClick={enter} data-testid="enter">
            Enter
          </a>
        </div>
        <Link href="/evidence" className="rv-bottomlink" data-testid="hero-evidence">
          See every sleigh that left
        </Link>
        <div className="rv-post rv-mono" aria-label="Postal marks" data-testid="postal-marks">
          <span>SLEIGH POST</span>
          <span suppressHydrationWarning>{date}</span>
          <span>{block ? `BLOCK #${block.number.toLocaleString("en-US")}` : err ? "BLOCK # NO ANSWER" : "BLOCK # READING"}</span>
        </div>
      </section>

      <section id="journey" className="sl-journey" aria-label="How to give">
        <div className="sl-narr" aria-live="polite">
          <p className="rv-line" data-n="0" data-testid="narr-block">
            {n.block}
          </p>
          <p className="rv-line" data-n="1" data-testid="narr-gifts">
            {n.gifts}
          </p>
        </div>
        <div className="sl-ask">
          <h2 className="rv-line">How do you want to give this Christmas?</h2>
          <ul className="sl-choices" data-testid="choices">
            {CHOICES.map((c, i) => (
              <li key={c.href} style={{ ["--i" as string]: i }}>
                <Link href={c.href} data-testid={c.testid}>
                  <img src={`/scene/icons/${c.icon}.webp`} alt="" width={64} height={64} />
                  <span>{c.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <img src={BRAND_ASSETS.mark} alt="" aria-hidden="true" className="sl-flight" />
      </section>
    </div>
  );
}
