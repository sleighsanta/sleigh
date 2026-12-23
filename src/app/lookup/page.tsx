import type { Metadata } from "next";
import Link from "next/link";
import { Panel } from "@/components/site/PageHero";
import { Lookup } from "@/components/app/Lookup";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  path: "/lookup",
  title: "Look up a gift | SLEIGH",
  description: "Open a SLEIGH claim link or a Secret Santa exchange by its number. Everything shown is read from Robinhood Chain.",
});

export default function Page() {
  return (
    <Panel
      eyebrow="Look up"
      title="Which gift should I look up?"
      ask="I have a claim link, or an exchange number."
      lede="Paste the link you received, or type the number of a Secret Santa exchange. What you see next is read from the chain."
    >
      <Lookup />
      <p className="sl-note mt-4 text-center">
        Or browse <Link href="/exchanges" className="sl-u">every exchange</Link> and <Link href="/evidence" className="sl-u">the contracts&apos; counters</Link>.
      </p>
    </Panel>
  );
}
