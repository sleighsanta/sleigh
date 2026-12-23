import { BRAND, CHAIN, LAUNCHPAD, hasGithub } from "@/config/brand";
import { allowPublic, tooMany } from "@/lib/guard";
import { getStore } from "@/lib/server/store";
import { proofCached } from "@/lib/server/proof";

export const dynamic = "force-dynamic";

/* /llms.txt: the same facts as /api/proof, as plain text. Same rate limit and the same cached chain read. */
export async function GET(request: Request) {
  if (!(await allowPublic(getStore(), request, "llms", 30, 600))) return tooMany();
  const p = await proofCached();
  const c = p.contracts;
  const counters = "error" in p.counters ? p.counters.error : Object.keys(p.counters.values).length ? `${Object.entries(p.counters.values).map(([k, v]) => `${k}=${v}`).join(", ")} (block ${p.counters.block})` : "none yet (contracts not deployed)";
  const lines = [
    `# ${BRAND.name}`,
    "",
    `> ${BRAND.description}`,
    "",
    `Chain: ${CHAIN.name} (${CHAIN.id}). Site: ${BRAND.url}.${hasGithub ? ` Source: ${BRAND.github}.` : ""}`,
    "",
    "## Contracts",
    `- SleighGifts: ${c.SleighGifts.address ?? "not deployed yet"} (creation code sha256 ${c.SleighGifts.creationCodeSha256})`,
    `- SleighExchange: ${c.SleighExchange.address ?? "not deployed yet"} (creation code sha256 ${c.SleighExchange.creationCodeSha256})`,
    `- Constructor: usdg ${c.constructor.usdg}, stockProxyCodehash ${c.constructor.stockProxyCodehash}`,
    `- Counters: ${counters}`,
    "",
    "## Not a raffle",
    p.notARaffle,
    "",
    "## Powers",
    ...p.powers.map((x) => `- ${x}`),
    "",
    "## Limits",
    ...p.limits.map((x) => `- ${x}`),
    "",
    "## Token",
    `${BRAND.symbol}: ${p.token.address ?? "not launched yet"} (${p.token.address ? "launched" : "launches"} on ${LAUNCHPAD.name}${p.token.address ? `, ${LAUNCHPAD.tokenUrl(p.token.address)}` : ""}). Nothing on ${BRAND.name} needs the token. Token features are marked Concept.`,
    "",
    "## Pages",
    "- /send, /c, /new-exchange, /exchanges, /exchange/<id>, /method, /evidence, /roadmap, /token",
    "- JSON: /api/proof",
    "",
  ];
  return new Response(lines.join("\n"), { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=0, s-maxage=60" } });
}
