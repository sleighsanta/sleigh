import type { Metadata } from "next";
import Link from "next/link";
import { Panel } from "@/components/site/PageHero";
import { ExchangeList } from "@/components/app/ExchangeList";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  path: "/exchanges",
  title: "Secret Santa exchanges | SLEIGH",
  description: "Every SLEIGH Secret Santa exchange, read from the contract on Robinhood Chain: gift, size, deadlines and status.",
});

export default function Page() {
  return (
    <Panel
      wide
      eyebrow="Secret Santa"
      title="Every exchange on the contract."
      ask="Show me every Secret Santa so far."
      lede="Read straight from SleighExchange. Open one to join, reveal, deliver or re-run its draw."
      actions={
        <Link href="/new-exchange" className="sl-pill sl-pill-lg sl-red">
          Start a Secret Santa
        </Link>
      }
    >
      <ExchangeList />
    </Panel>
  );
}
