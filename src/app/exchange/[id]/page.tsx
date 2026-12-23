import type { Metadata } from "next";
import { ExchangeView } from "@/components/app/ExchangeView";
import { Panel } from "@/components/site/PageHero";
import { pageMeta } from "@/lib/seo";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  return pageMeta({
    path: `/exchange/${id}`,
    title: `Secret Santa #${id} | SLEIGH`,
    description: "Members, deadlines, reveals and the drawn giving loop of a SLEIGH exchange, read from Robinhood Chain. Re-run the draw in your browser.",
    noindex: true,
  });
}

export default async function Page({ params }: Props) {
  const { id } = await params;
  return (
    <Panel wide eyebrow="Secret Santa" title={`Secret Santa #${id}`} ask={`Open exchange number ${id}.`}>
      <ExchangeView idText={id} />
    </Panel>
  );
}
