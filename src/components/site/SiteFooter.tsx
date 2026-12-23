import Link from "next/link";
import { BRAND, hasGithub } from "@/config/brand";
import { GithubIcon, TelegramIcon, XIcon } from "@/components/site/Icons";

const LINKS = [
  { href: "/method", label: "How it works" },
  { href: "/exchanges", label: "All exchanges" },
  { href: "/evidence", label: "Evidence" },
  { href: "/roadmap", label: "Roadmap" },
  { href: "/token", label: BRAND.symbol },
];

/* A quiet line at the bottom: a few underlined links and one sentence. X, Telegram and GitHub appear once they exist. */
export function SiteFooter() {
  return (
    <footer className="rv-foot" data-testid="site-footer">
      <nav aria-label="Footer">
        {LINKS.map((l) => (
          <Link key={l.href} href={l.href}>
            {l.label}
          </Link>
        ))}
        {BRAND.hasX ? (
          <a href={BRAND.x} target="_blank" rel="noreferrer" aria-label={`${BRAND.name} on X`}>
            <XIcon size={14} />
          </a>
        ) : null}
        {BRAND.telegram ? (
          <a href={BRAND.telegram} target="_blank" rel="noreferrer" aria-label={`${BRAND.name} on Telegram`}>
            <TelegramIcon size={16} />
          </a>
        ) : null}
        {hasGithub ? (
          <a href={BRAND.github} target="_blank" rel="noreferrer" aria-label="Source code on GitHub">
            <GithubIcon size={14} />
          </a>
        ) : null}
      </nav>
      <p>
        © 2026 {BRAND.name} on Robinhood Chain. No fee beyond gas. Not a raffle: every member gives one gift and receives one gift.{" "}
        <Link href="/llms.txt" className="sl-u">
          llms.txt
        </Link>{" "}
        ·{" "}
        <Link href="/api/proof" className="sl-u">
          /api/proof
        </Link>
      </p>
    </footer>
  );
}
