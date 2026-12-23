import { CHAIN } from "@/config/brand";
import { exchangeLive, giftsLive } from "@/config/contracts";
import { allowPublic, tooMany } from "@/lib/guard";
import { rpcBatch } from "@/lib/feeds/rpc";
import { cacheGet, cacheSet } from "@/lib/server/cache";
import { cachedFlight } from "@/lib/server/flight";
import { getStore } from "@/lib/server/store";
import { ok } from "@/lib/server/respond";

export const dynamic = "force-dynamic";
export const maxDuration = 15;

type Head = { chainId: number | null; block: number | null };

// One RPC read per 15 s at most, shared by concurrent requests; an unreachable RPC (nulls) is not cached.
const head = cachedFlight<Head>("health:v1", 15, {
  build: async () => {
    try {
      const r = await rpcBatch<string>([{ method: "eth_chainId", params: [] }, { method: "eth_blockNumber", params: [] }]);
      return { chainId: typeof r[0] === "string" ? Number(BigInt(r[0])) : null, block: typeof r[1] === "string" ? Number(BigInt(r[1])) : null };
    } catch {
      return { chainId: null, block: null };
    }
  },
  get: cacheGet,
  set: cacheSet,
  cacheable: (h) => h.chainId !== null,
});

/* GET /api/health: liveness (chain id and head block from the RPC, build commit). Full picture: /api/proof. */
export async function GET(request: Request) {
  if (!(await allowPublic(getStore(), request, "health", 30, 600))) return tooMany();
  const p = await head();
  return ok({ ok: p.chainId === CHAIN.id, chainId: p.chainId, expectedChainId: CHAIN.id, latestBlock: p.block, contracts: { gifts: giftsLive(), exchange: exchangeLive() }, commit: process.env.VERCEL_GIT_COMMIT_SHA || process.env.SOURCE_COMMIT || process.env.NEXT_PUBLIC_COMMIT || null, proof: "/api/proof" }, 10);
}
