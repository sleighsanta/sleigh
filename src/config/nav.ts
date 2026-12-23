type Item = { href: string; label: string; desc?: string };

/** Header links, in the order they appear. */
export const NAV: Item[] = [
  { href: "/send", label: "Send" },
  { href: "/exchanges", label: "Secret Santa" },
  { href: "/c", label: "Claim" },
  { href: "/lookup", label: "Look up a gift" },
];

/** The "Resources" menu (title + one line each). */
export const RESOURCES: Item[] = [
  { href: "/method", label: "How it works", desc: "The draw, the rules, the limits, who holds which power." },
  { href: "/evidence", label: "Evidence", desc: "Contracts, counters and transactions read from the chain." },
  { href: "/roadmap", label: "Roadmap", desc: "What runs now and what is planned." },
  { href: "/token", label: "$SLEIGH", desc: "The token, its address and what it is for." },
];

/** Footer columns. */
export const FOOTER: { title: string; items: Item[] }[] = [
  {
    title: "Product",
    items: [
      { href: "/send", label: "Send gifts" },
      { href: "/new-exchange", label: "Start a Secret Santa" },
      { href: "/exchanges", label: "All exchanges" },
      { href: "/c", label: "Claim a link" },
    ],
  },
  {
    title: "Proof",
    items: [
      { href: "/method", label: "How it works" },
      { href: "/evidence", label: "Evidence" },
      { href: "/api/proof", label: "/api/proof" },
      { href: "/llms.txt", label: "llms.txt" },
    ],
  },
  {
    title: "Project",
    items: [
      { href: "/roadmap", label: "Roadmap" },
      { href: "/token", label: "$SLEIGH" },
    ],
  },
];

/** Every public route, for the sitemap. */
export const ROUTES = ["/", "/send", "/lookup", "/c", "/new-exchange", "/exchanges", "/method", "/evidence", "/roadmap", "/token"];
