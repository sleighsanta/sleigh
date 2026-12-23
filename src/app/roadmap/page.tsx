import type { Metadata } from "next";
import { Block, Panel } from "@/components/site/PageHero";
import { exchangeLive, giftsLive } from "@/config/contracts";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  path: "/roadmap",
  title: "Roadmap | SLEIGH",
  description: "What SLEIGH runs in stage 1 and what is planned for stage 2. Planned means planned: not built yet.",
});

const NOW = [
  ["Send to many", "Up to 100 gifts in USDG and official stock tokens in one transaction."],
  ["Claim links", "Up to 50 links at once, 1 hour to 90 days, back to the sender if unclaimed."],
  ["Secret Santa exchanges", "Commit, reveal, one drawn loop and delivery by anyone, 2 to 40 members, any date."],
  ["Re-run in the browser", "The loop of any exchange recomputed from the revealed secrets, without a wallet."],
];
const DONE_WHEN = [
  "At least 3 real Secret Santa exchanges delivered, at least 1 with members outside the team.",
  "At least 20 gifts sent.",
  "At least 5 claim links claimed.",
];
const LATER = [
  ["Gifts from other chains", "Fund a gift or a deposit from another chain and have it arrive on Robinhood Chain. Not built."],
  ["Greeting cards on chain", "A small picture card attached to a gift or an exchange. Not built."],
];

export default function Page() {
  return (
    <Panel wide ask="What runs today, and what comes next?" eyebrow="Roadmap" title="Stage 1 runs. Stage 2 is planned." lede="Planned means planned: nothing in stage 2 exists yet, and this page will say so until it does.">
      <Block eyebrow="Stage 1 · built" tone="t-pine" title="What the contracts do now.">
        <dl className="border-t border-[var(--color-rule)]">
          {NOW.map(([t, d]) => (
            <div key={t} className="grid gap-1 border-b border-[var(--color-line)] py-4 sm:grid-cols-[220px_minmax(0,1fr)] sm:gap-6">
              <dt className="flex flex-wrap items-baseline gap-2 font-semibold">
                {t} <span className="sl-tag ok">Built</span>
              </dt>
              <dd className="text-[15px] leading-[23px] text-[var(--color-body)]">{d}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-6 text-[16px] text-[var(--color-body)]">Stage 1 counts as done when, on the deployed contracts:</p>
        <ul className="mt-3 grid gap-2 text-[16px] text-[var(--color-body)]">
          {DONE_WHEN.map((d) => (
            <li key={d}>· {d}</li>
          ))}
        </ul>
        <p className="sl-note mt-3">
          {giftsLive() && exchangeLive()
            ? "The contracts are deployed; progress towards these is read on the Evidence page."
            : "None of these has happened yet: the contracts are not deployed. Progress is read on the Evidence page."}
        </p>
      </Block>
      <Block eyebrow="Stage 2 · planned" tone="t-cran" title="What comes after.">
        <dl className="border-t border-[var(--color-rule)]">
          {LATER.map(([t, d]) => (
            <div key={t} className="grid gap-1 border-b border-[var(--color-line)] py-4 sm:grid-cols-[220px_minmax(0,1fr)] sm:gap-6">
              <dt className="flex flex-wrap items-baseline gap-2 font-semibold">
                {t} <span className="sl-tag">Planned</span>
              </dt>
              <dd className="text-[15px] leading-[23px] text-[var(--color-body)]">{d}</dd>
            </div>
          ))}
        </dl>
      </Block>
    </Panel>
  );
}
