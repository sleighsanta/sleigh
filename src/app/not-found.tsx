import Link from "next/link";
import { Panel } from "@/components/site/PageHero";

export default function NotFound() {
  return (
    <Panel eyebrow="404" title="This page fell off the sleigh." lede="Nothing on this site lives at that address (error 404).">
      <div className="flex justify-center">
        <Link href="/" className="sl-pill sl-pill-lg sl-dark">
          Back home
        </Link>
      </div>
    </Panel>
  );
}
