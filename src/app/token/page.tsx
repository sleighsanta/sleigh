import type { Metadata } from "next";
import { Block, Panel } from "@/components/site/PageHero";
import { CaPill } from "@/components/site/CaPill";
import { BRAND, LAUNCHPAD, TOKEN, buyUrl, explorerToken } from "@/config/brand";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  path: "/token",
  title: `${BRAND.symbol} | SLEIGH`,
  description: `${BRAND.symbol}, the SLEIGH token on Robinhood Chain, launches on Pons: its address once it exists, and token features marked Concept. Nothing on SLEIGH needs the token today.`,
});

const CONCEPT = [
  ["Bigger exchanges", `Exchanges above 10 members for ${BRAND.symbol} holders. Today every exchange can have up to 40 members, for everyone.`],
  ["Greeting cards", `On-chain picture cards with a gift, for ${BRAND.symbol} holders, once cards exist (stage 2).`],
];

export default function Page() {
  return (
    <Panel
      wide
      eyebrow="Token"
      title={`${BRAND.symbol}, the SLEIGH token.`}
      ask={`Where is ${BRAND.symbol}, and what is it for?`}
      lede="Everything SLEIGH does today works without the token: sends, claim links and exchanges cost only gas."
      actions={
        <div className="w-full max-w-[560px]">
          <CaPill />
        </div>
      }
    >
      <Block eyebrow="Status" tone="t-cran" title={TOKEN.isLive ? "The token is live." : "Not launched yet."}>
        <p className="sl-lead19 max-w-[720px]" data-testid="token-status">
          {TOKEN.isLive
            ? `${BRAND.symbol} launched on ${LAUNCHPAD.name}. This is the only ${BRAND.symbol} address. Any other token using the name is not ours.`
            : `${BRAND.symbol} launches on ${LAUNCHPAD.name}. There is no ${BRAND.symbol} token yet: any token using the name before the address appears here is not ours. We never send direct messages first.`}
        </p>
        {TOKEN.isLive ? (
          <div className="mt-6 flex flex-wrap gap-3">
            <a className="sl-pill sl-pill-lg sl-dark" href={buyUrl() ?? undefined} target="_blank" rel="noreferrer" data-testid="token-trade">
              Trade on {LAUNCHPAD.name}
            </a>
            <a className="sl-pill sl-pill-lg sl-light" href={explorerToken(BRAND.ca)} target="_blank" rel="noreferrer">
              Open on the explorer
            </a>
          </div>
        ) : null}
      </Block>
      <Block eyebrow="Token features · Concept" tone="t-gold" title="What the token could unlock.">
        <table className="sl-table">
          <thead>
            <tr>
              <th>Feature</th>
              <th>What it would be</th>
              <th>State</th>
            </tr>
          </thead>
          <tbody>
            {CONCEPT.map(([t, d]) => (
              <tr key={t}>
                <td className="font-semibold">{t}</td>
                <td className="text-[var(--color-body)]">{d}</td>
                <td>
                  <span className="sl-tag">Concept</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="sl-note mt-4">Concept means not built and not promised. Holding {BRAND.symbol} gives no claim on anything; no price or value is promised. No fee beyond gas: the contracts have no fee and cannot add one.</p>
      </Block>
    </Panel>
  );
}
