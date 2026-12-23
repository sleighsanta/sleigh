import type { Metadata } from "next";
import { Panel } from "@/components/site/PageHero";
import { SendGifts } from "@/components/app/SendGifts";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  path: "/send",
  title: "Send gifts | SLEIGH",
  description: "Send USDG and official stock tokens to up to 100 friends in one transaction, or make claim links that go back to you if nobody claims them.",
});

export default function Page() {
  return (
    <Panel
      wide
      eyebrow="Send"
      title="Who should the sleigh visit?"
      ask="Send a gift to everyone on my list in one go."
      lede="Up to 100 receivers in one transaction, straight from your wallet to theirs. For friends without an address yet, make claim links: whoever opens one picks where it goes, and unclaimed links come back to you."
    >
      <SendGifts />
    </Panel>
  );
}
