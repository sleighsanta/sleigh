import type { Metadata } from "next";
import Link from "next/link";
import { Block, Panel } from "@/components/site/PageHero";
import { ASSETS, ASSET_RISKS, STOCK_BEACON, STOCK_PROXY_CODEHASH, USDG } from "@/config/assets";
import { PARAMS, POWERS } from "@/config/contracts";
import { FAQ, LIMITS, NOT_A_RAFFLE } from "@/lib/copy";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  path: "/method",
  title: "How SLEIGH works | SLEIGH",
  description: "The Secret Santa draw step by step, the rules for sends and claim links, which tokens are accepted, who holds which power, and the honest limits.",
});

const DRAW = [
  ["Join", "Your wallet signs a fixed message. The site hashes the signature into your secret and sends only commit = keccak256(id, you, secret) with your deposit. Nobody, the site included, can work back from the commit to the secret."],
  ["Close", "At the join deadline the member list is final. Commits are fixed; the reveal window opens. Nobody has revealed yet, so nobody could have chosen a secret after seeing the others."],
  ["Reveal", "Each member (or anyone holding their secret) calls reveal. The contract checks the secret against the commit and folds keccak256(member, secret) into a running XOR, so the order of reveals does not matter."],
  ["Seed", "seed = keccak256(id, mix). It depends on every revealed secret: a member who reveals cannot know the result unless they know every other revealed secret."],
  ["Loop", "Revealed members, in join order, are shuffled with Fisher–Yates using keccak256(seed, i). Member k gives to member k + 1, and the last gives to the first. One loop: nobody draws themselves, everybody gives once and receives once."],
  ["Deliver", "After the delivery time anyone calls distribute. Each revealed member's deposit goes to the next member in the loop; each member who did not reveal gets their own deposit back. With fewer than two reveals, everyone is refunded."],
];

export default function Page() {
  return (
    <Panel wide ask="How does SLEIGH work, and what can it not do?" eyebrow="How it works" title="The rules, the draw and the limits." lede="Everything SLEIGH does is enforced by two contracts, SleighGifts and SleighExchange. This page says exactly what they do and what they cannot do.">

      <Block id="draw" eyebrow="Secret Santa" tone="t-cran" title="How the draw works.">
        <dl className="border-t border-[var(--color-rule)]">
          {DRAW.map(([t, d]) => (
            <div key={t} className="grid gap-1 border-b border-[var(--color-line)] py-4 sm:grid-cols-[120px_minmax(0,1fr)] sm:gap-6">
              <dt className="sl-h3 !text-[20px]">{t}</dt>
              <dd className="text-[16px] leading-[24px] text-[var(--color-body)]">{d}</dd>
            </div>
          ))}
        </dl>
        <p className="sl-lead19 mt-8 max-w-[760px]">{NOT_A_RAFFLE}</p>
      </Block>

      <Block id="limits" eyebrow="Honest limits" tone="t-cran" title="What it cannot promise.">
        <ul className="border-t border-[var(--color-rule)]">
          {LIMITS.map((l) => (
            <li key={l} className="border-b border-[var(--color-line)] py-4 text-[16px] leading-[24px] text-[var(--color-body)]">
              {l}
            </li>
          ))}
        </ul>
      </Block>

      <Block id="powers" eyebrow="Powers" tone="t-pine" title="Who holds which power.">
        <ul className="border-t border-[var(--color-rule)]">
          {POWERS.map((p) => (
            <li key={p} className="border-b border-[var(--color-line)] py-4 text-[16px] leading-[24px] text-[var(--color-body)]">
              {p}
            </li>
          ))}
        </ul>
      </Block>

      <Block id="assets" eyebrow="Gift assets" tone="t-gold" title="Which tokens are accepted.">
        <div className="grid grid-cols-1 gap-8">
          <div className="grid content-start gap-4 text-[16px] leading-[24px] text-[var(--color-body)]">
            <p>
              Both contracts call the same check for every gift: the token is USDG (<span className="sl-addr">{USDG}</span>), or its runtime code hash equals{" "}
              <span className="sl-addr">{STOCK_PROXY_CODEHASH}</span> and its total supply is above zero.
            </p>
            <p>
              That code hash belongs to the beacon proxy every official stock token on Robinhood Chain uses; the beacon address <span className="sl-addr">{STOCK_BEACON}</span> is written inside the code, so a copy
              pointing anywhere else has a different hash. Only the issuer can mint, so a supply above zero means the issuer has issued it.
            </p>
            <p>A token with the same name and symbol but different code is refused, whatever it calls itself.</p>
            <ul className="grid gap-3 border-l-2 border-[var(--color-gold)] pl-4">
              {ASSET_RISKS.map((r) => (
                <li key={r} className="text-[15px] leading-[22px]">
                  {r}
                </li>
              ))}
            </ul>
          </div>
          <div className="min-w-0">
            <table className="sl-table">
              <thead>
                <tr>
                  <th>Asset</th>
                  <th>Address</th>
                </tr>
              </thead>
              <tbody>
                {ASSETS.map((a) => (
                  <tr key={a.symbol}>
                    <td>
                      <b className="font-semibold">{a.symbol}</b> <span className="text-[var(--color-muted)]">{a.name}</span>
                    </td>
                    <td className="sl-addr text-[12px]">{a.address}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="sl-note pt-3">Read from Robinhood Chain on 22 December 2026 at block 143,814,457. The pickers offer this list; the contracts accept any token that passes the check.</p>
          </div>
        </div>
      </Block>

      <Block id="numbers" eyebrow="Fixed limits" tone="t-pine" title="The numbers in the contracts.">
        <dl className="sl-kv max-w-[760px] !text-[16px]">
          <dt>Rows per send</dt>
          <dd>up to {PARAMS.maxRows}</dd>
          <dt>Links per transaction</dt>
          <dd>up to {PARAMS.maxLinksPerCall}</dd>
          <dt>Link lifetime</dt>
          <dd>1 hour to 90 days</dd>
          <dt>Send note</dt>
          <dd>up to {PARAMS.maxBatchNoteBytes} bytes</dd>
          <dt>Exchange size</dt>
          <dd>2 to {PARAMS.maxMembers} members</dd>
          <dt>Joining open</dt>
          <dd>at least 10 minutes, closing at most 400 days ahead</dd>
          <dt>Reveal window</dt>
          <dd>1 hour to 14 days, between joining closing and delivery</dd>
          <dt>Title / member note</dt>
          <dd>
            up to {PARAMS.maxTitleBytes} / {PARAMS.maxNoteBytes} bytes
          </dd>
          <dt>Fee</dt>
          <dd>none; gas only</dd>
        </dl>
        <p className="mt-8">
          <Link href="/evidence" className="sl-textlink">
            See the contracts and their counters on the Evidence page →
          </Link>
        </p>
      </Block>
      <Block id="faq" eyebrow="Questions" title="Questions people ask.">
        <div className="border-t border-[var(--color-rule)]" data-testid="faq">
          {FAQ.map((f, i) => (
            <details key={f.q} className="sl-faq" open={i === 0}>
              <summary>
                {f.q}
                <svg className="plus" viewBox="0 0 14 14" aria-hidden="true">
                  <path d="M7 1v12M1 7h12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
              </summary>
              <p className="ans">{f.a}</p>
            </details>
          ))}
        </div>
      </Block>
    </Panel>
  );
}
