import type { Metadata } from "next";
import { Block, Panel } from "@/components/site/PageHero";
import { LiveCounters } from "@/components/home/LiveCounters";
import { EvidenceTxs } from "@/components/app/EvidenceTxs";
import { CHAIN, explorerAddress, explorerTx } from "@/config/brand";
import { DEPLOYED, PARAMS, giftsLive, exchangeLive } from "@/config/contracts";
import bytecode from "@/lib/contracts/bytecode.json";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  path: "/evidence",
  title: "Evidence | SLEIGH",
  description: "SleighGifts and SleighExchange on Robinhood Chain: addresses, constructor values, build hashes, live counters and team transactions read from receipts.",
});

const TESTS = [
  ["Unit and property tests (forge)", "Exchange rules, sends, links, look-alike tokens, blocked receivers, re-entry, refunds, groups of 2 to 40."],
  ["Fuzz", "The loop is one cycle for every size 2 to 40 with random silent members; claim signatures bind the receiver."],
  ["Invariants", "Each contract's token balance always equals what it owes (locked + held, open links); no value created or lost."],
  ["Robinhood Chain fork", "Real USDG and stock tokens accepted, a fake USDG and a look-alike stock token refused, a full exchange delivered."],
  ["Browser = contract", "The re-run in the browser and the contract agree on mix, seed and loop for a shared test vector."],
];

export default function Page() {
  const rows = [
    { name: "SleighGifts" as const, addr: DEPLOYED.gifts, tx: DEPLOYED.giftsTx, block: DEPLOYED.giftsBlock, live: giftsLive() },
    { name: "SleighExchange" as const, addr: DEPLOYED.exchange, tx: DEPLOYED.exchangeTx, block: DEPLOYED.exchangeBlock, live: exchangeLive() },
  ];
  return (
    <Panel wide ask="What is really on chain right now?" eyebrow="Evidence" title="What is on chain, and what is not yet." lede={`Everything here is read from ${CHAIN.name} or from the build of the contracts in this repository. Nothing is typed in by hand.`}>

      <Block eyebrow="Contracts" tone="t-cran" title="Two contracts, no owner.">
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {rows.map((r) => (
            <div key={r.name} className="sl-card grid content-start gap-3 p-6" data-testid={`evidence-${r.name}`}>
              <p className="sl-h3">{r.name}</p>
              {r.live ? (
                <dl className="sl-kv">
                  <dt>Address</dt>
                  <dd>
                    <a className="sl-addr sl-u" href={explorerAddress(r.addr)} target="_blank" rel="noreferrer">
                      {r.addr}
                    </a>
                  </dd>
                  <dt>Deployed</dt>
                  <dd>
                    block {r.block.toLocaleString("en-US")} ·{" "}
                    <a className="sl-u" href={explorerTx(r.tx)} target="_blank" rel="noreferrer">
                      transaction
                    </a>
                  </dd>
                </dl>
              ) : (
                <p className="sl-tag justify-self-start">Not deployed yet</p>
              )}
              <dl className="sl-kv">
                <dt>Creation code sha256</dt>
                <dd className="sl-addr text-[12px]">{bytecode[r.name].creationSha256}</dd>
                <dt>usdg</dt>
                <dd className="sl-addr text-[12px]">{PARAMS.usdg}</dd>
                <dt>stockProxyCodehash</dt>
                <dd className="sl-addr text-[12px]">{PARAMS.stockProxyCodehash}</dd>
              </dl>
            </div>
          ))}
        </div>
      </Block>

      <Block eyebrow="Counters" tone="t-pine" title="Live counters.">
        <LiveCounters />
      </Block>

      <Block eyebrow="Transactions" tone="t-gold" title="Team transactions.">
        <EvidenceTxs />
      </Block>

      <Block eyebrow="Tests" tone="t-cran" title="What the test suite covers.">
        <dl className="border-t border-[var(--color-rule)]">
          {TESTS.map(([t, d]) => (
            <div key={t} className="grid gap-1 border-b border-[var(--color-line)] py-4 sm:grid-cols-[220px_minmax(0,1fr)] sm:gap-6">
              <dt className="flex flex-wrap items-baseline gap-2 font-semibold">
                {t}
              </dt>
              <dd className="text-[15px] leading-[23px] text-[var(--color-body)]">{d}</dd>
            </div>
          ))}
        </dl>
        <p className="sl-note mt-4">The suite lives in contracts/test and src/lib/*.test.ts. Counts and the date of the last run are in the README.</p>
      </Block>
    </Panel>
  );
}
