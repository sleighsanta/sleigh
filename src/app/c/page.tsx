import type { Metadata } from "next";
import { Panel } from "@/components/site/PageHero";
import { ClaimLink } from "@/components/app/ClaimLink";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  path: "/c",
  title: "Claim a gift | SLEIGH",
  description: "Open a SLEIGH claim link and choose the address that receives the gift. The key in the link never leaves your browser.",
  noindex: true,
});

export default function Page() {
  return (
    <Panel wide share={false} eyebrow="Claim" title="Someone sent you a gift." ask="Where should my gift go?" lede="Choose the address it should go to. The key in your link stays in this browser; it only signs the address you pick.">
      <ClaimLink />
    </Panel>
  );
}
