import type { Metadata } from "next";
import { Journey } from "@/components/home/Journey";
import { FAQ } from "@/lib/copy";
import { HOME_DESCRIPTION, HOME_TITLE, faqLd, ldJson, pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({ path: "/", title: HOME_TITLE, description: HOME_DESCRIPTION });

export default function Home() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={ldJson(faqLd(FAQ))} />
      <Journey />
    </>
  );
}
