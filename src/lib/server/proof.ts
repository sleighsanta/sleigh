import "server-only";
import { decodeFunctionResult, encodeFunctionData, type Abi } from "viem";
import { BRAND, CHAIN, LAUNCHPAD, TOKEN, buyUrl, explorerAddress } from "@/config/brand";
import { ASSETS, ASSET_RISKS, STOCK_BEACON } from "@/config/assets";
import { CONTRACTS, DEPLOYED, EVIDENCE_TXS, PARAMS, POWERS, exchangeLive, giftsLive } from "@/config/contracts";
import { EXCHANGE_ABI, GIFTS_ABI } from "@/lib/abi";
import { rpcBatch } from "@/lib/feeds/rpc";
import { FAQ, LIMITS, NOT_A_RAFFLE } from "@/lib/copy";
import bytecode from "@/lib/contracts/bytecode.json";
import { cacheGet, cacheSet } from "@/lib/server/cache";
import { cachedFlight } from "@/lib/server/flight";

/* The machine-readable picture of SLEIGH, shared by /api/proof and llms.txt. Counters are read from the contracts when live. */

async function counters() {
  const reads: { to: string; abi: Abi; fn: string }[] = [];
  if (giftsLive()) for (const fn of ["batches", "giftsSent", "linksCreated", "linksClaimed", "linksReclaimed"]) reads.push({ to: CONTRACTS.gifts, abi: GIFTS_ABI, fn });
  if (exchangeLive()) for (const fn of ["exchangeCount", "deliveredCount", "refundedCount", "giftsDelivered"]) reads.push({ to: CONTRACTS.exchange, abi: EXCHANGE_ABI, fn });
  if (!reads.length) return { block: null, values: {} as Record<string, number> };
  const raw = await rpcBatch<string>([{ method: "eth_blockNumber", params: [] }, ...reads.map((r) => ({ method: "eth_call", params: [{ to: r.to, data: encodeFunctionData({ abi: r.abi, functionName: r.fn } as never) }, "latest"] }))]);
  const values: Record<string, number> = {};
  reads.forEach((r, i) => {
    const v = raw[i + 1];
    if (typeof v === "string" && v.length > 2) values[r.fn] = Number(decodeFunctionResult({ abi: r.abi, functionName: r.fn, data: v as `0x${string}` } as never) as bigint);
  });
  return { block: typeof raw[0] === "string" ? Number(BigInt(raw[0])) : null, values };
}

export async function buildProof() {
  let live: Awaited<ReturnType<typeof counters>> | { error: string };
  try {
    live = await counters();
  } catch {
    live = { error: "The chain could not be reached just now." };
  }
  return {
    project: BRAND.name,
    site: BRAND.url,
    chain: { name: CHAIN.name, id: CHAIN.id, explorer: CHAIN.explorer },
    summary: BRAND.description,
    contracts: {
      SleighGifts: { deployed: giftsLive(), address: DEPLOYED.gifts || null, block: DEPLOYED.giftsBlock || null, tx: DEPLOYED.giftsTx || null, explorer: giftsLive() ? explorerAddress(DEPLOYED.gifts) : null, creationCodeSha256: bytecode.SleighGifts.creationSha256 },
      SleighExchange: { deployed: exchangeLive(), address: DEPLOYED.exchange || null, block: DEPLOYED.exchangeBlock || null, tx: DEPLOYED.exchangeTx || null, explorer: exchangeLive() ? explorerAddress(DEPLOYED.exchange) : null, creationCodeSha256: bytecode.SleighExchange.creationSha256 },
      constructor: { usdg: PARAMS.usdg, stockProxyCodehash: PARAMS.stockProxyCodehash, stockBeacon: STOCK_BEACON },
      limits: PARAMS,
    },
    counters: live,
    teamTransactions: EVIDENCE_TXS,
    powers: POWERS,
    notARaffle: NOT_A_RAFFLE,
    limits: LIMITS,
    assets: ASSETS.map((a) => ({ symbol: a.symbol, name: a.name, address: a.address, decimals: a.decimals })),
    assetRisks: ASSET_RISKS,
    token: { symbol: BRAND.symbol, live: TOKEN.isLive, address: TOKEN.isLive ? BRAND.ca : null, launchpad: LAUNCHPAD.name, tradeUrl: buyUrl(), neededForAnything: false },
    faq: FAQ,
    readAt: new Date().toISOString(),
  };
}

/**
 * The proof for routes: one RPC read per 30 s window at most (shared cache + single flight). A read that failed is returned
 * but not cached. /api/proof and /llms.txt both use this, so neither can make the site hammer the RPC.
 */
export const proofCached = cachedFlight("proof:v1", 30, {
  build: buildProof,
  get: cacheGet,
  set: cacheSet,
  cacheable: (p) => !("error" in p.counters),
});
