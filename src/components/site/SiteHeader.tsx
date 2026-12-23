"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV, RESOURCES } from "@/config/nav";
import { Mark } from "@/components/site/Mark";
import { NavWallet } from "@/components/wallet/WalletButton";
import { SoundToggle } from "@/components/frame/SoundToggle";

/*
 * Header: a small text slot on the left (the menu, a <details> so it works without JS), the wordmark in the centre, sound and
 * wallet on the right. No bar, only a soft fade behind it.
 */
export function SiteHeader() {
  const path = usePathname();
  const items = [...NAV, { href: "/new-exchange", label: "Start a Secret Santa", desc: "Pick the gift, the amount and the date." }, ...RESOURCES];
  return (
    <header className="rv-head" data-testid="site-header">
      <details key={path} className="rv-menu" data-testid="nav-menu">
        <summary data-testid="nav-burger">Menu</summary>
        <nav aria-label="Main">
          {items.map((n) => (
            <Link key={n.href} href={n.href} aria-current={path === n.href ? "page" : undefined}>
              {n.label}
              {n.desc ? <small>{n.desc}</small> : null}
            </Link>
          ))}
        </nav>
      </details>
      <Link href="/" className="rv-word" aria-label="SLEIGH home">
        <span className="hidden sm:inline">SLEIGH</span>
        <Mark size={30} className="sm:hidden" />
      </Link>
      <div className="rv-right">
        <SoundToggle />
        <NavWallet />
      </div>
    </header>
  );
}
