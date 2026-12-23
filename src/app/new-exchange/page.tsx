import type { Metadata } from "next";
import { Block, Panel } from "@/components/site/PageHero";
import { LoopTag } from "@/components/home/LoopTag";
import { Timeline } from "@/components/home/Timeline";
import { NewExchange } from "@/components/app/NewExchange";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  path: "/new-exchange",
  title: "Start a Secret Santa | SLEIGH",
  description: "Pick a gift asset, an amount per member and a delivery time. Members join with a deposit; the contract draws the pairs and delivers every gift.",
});

export default function Page() {
  return (
    <Panel
      wide
      eyebrow="Secret Santa"
      title="Start a Secret Santa."
      ask="Run a Secret Santa for my friends this Christmas."
      lede="Choose the gift, the amount every member puts in, and when gifts go out. Delivery is set to 25 December 2026, 00:00 UTC by default; any other date works the same way, for birthdays or team events."
    >
      <NewExchange />
      <Block id="loop" eyebrow="The draw" title="Who gives to whom.">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-center">
          <p className="sl-lead">
            Every revealed member gives once and receives once, in one loop. The drawing runs the contract&apos;s own rule in this browser for the seed shown; in a real exchange the seed comes from every revealed secret, so nobody picks it.
          </p>
          <LoopTag />
        </div>
      </Block>
      <Block id="dates" eyebrow="Dates" title="One Secret Santa, start to finish.">
        <Timeline />
      </Block>
    </Panel>
  );
}
