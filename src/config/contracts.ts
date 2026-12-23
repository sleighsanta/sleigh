import { isAddress } from "@/config/brand";
import { STOCK_PROXY_CODEHASH, USDG } from "@/config/assets";

/*
 * SleighGifts and SleighExchange on Robinhood Chain, deployed 22 Dec 2026. The site, /api/proof, llms.txt and
 * verify-deployment read the addresses, blocks and transactions from this one place.
 *
 * Constructor parameters, the same for both contracts and fixed at deploy (reasons in the README, "Contracts"):
 *   usdg                 0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168  USDG, read on chain 22 Dec 2026 (Global Dollar, 6 decimals)
 *   stockProxyCodehash   0x6c1fdd40…65630  code hash of the issuer's stock-token beacon proxy (NVDA, TSLA, AAPL… all share it)
 */
export const DEPLOYED = {
  gifts: "0xc01fb80853d097ac8a7d1aaf34f7fda5b3bef401" as string,
  giftsBlock: 144001728,
  giftsTx: "0xd24fb3aa4f35b094a7168060a1848798122ac0b7864c915ef968637600d49065" as string,
  exchange: "0x62c49bbd25a77d480d1ecbb7500dca78cdc6e739" as string,
  exchangeBlock: 144001799,
  exchangeTx: "0x8e0bdba9b92029222b465fac46575f38a407b14094e583ebd36b572e3182b63e" as string,
};

export const PARAMS = {
  usdg: USDG,
  stockProxyCodehash: STOCK_PROXY_CODEHASH,
  // SleighGifts
  maxRows: 100,
  maxLinksPerCall: 50,
  minLinkLifetimeSec: 3600,
  maxLinkLifetimeSec: 90 * 86400,
  maxBatchNoteBytes: 160,
  // SleighExchange
  maxMembers: 40,
  minJoinWindowSec: 600,
  maxJoinAheadSec: 400 * 86400,
  minRevealWindowSec: 3600,
  maxRevealWindowSec: 14 * 86400,
  maxTitleBytes: 64,
  maxNoteBytes: 140,
} as const;

/** Local end-to-end runs (anvil, RPC on 127.0.0.1) may point the site at their own deployment. Ignored on any other RPC. */
const LOCAL_RPC = /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?(\/|$)/.test(process.env.NEXT_PUBLIC_ROBINHOOD_RPC_URL ?? "");
const localGifts = LOCAL_RPC ? (process.env.NEXT_PUBLIC_SLEIGH_LOCAL_GIFTS ?? "") : "";
const localExchange = LOCAL_RPC ? (process.env.NEXT_PUBLIC_SLEIGH_LOCAL_EXCHANGE ?? "") : "";
const localUsdg = LOCAL_RPC ? (process.env.NEXT_PUBLIC_SLEIGH_LOCAL_USDG ?? "") : "";

export const CONTRACTS = {
  gifts: (isAddress(localGifts) ? localGifts : DEPLOYED.gifts).toLowerCase() as `0x${string}` | "",
  exchange: (isAddress(localExchange) ? localExchange : DEPLOYED.exchange).toLowerCase() as `0x${string}` | "",
  giftsBlock: isAddress(localGifts) ? Number(process.env.NEXT_PUBLIC_SLEIGH_LOCAL_BLOCK ?? 0) : DEPLOYED.giftsBlock,
  exchangeBlock: isAddress(localExchange) ? Number(process.env.NEXT_PUBLIC_SLEIGH_LOCAL_BLOCK ?? 0) : DEPLOYED.exchangeBlock,
  /** On a local chain the USDG stand-in lives at its own address; everywhere else the real one. */
  usdg: (isAddress(localUsdg) ? localUsdg : USDG) as `0x${string}`,
  local: LOCAL_RPC && isAddress(localExchange),
};

export const giftsLive = () => isAddress(CONTRACTS.gifts);
export const exchangeLive = () => isAddress(CONTRACTS.exchange);

/** What each role can do, exactly as the contracts enforce it. Used on /method, /evidence, /api/proof and llms.txt. */
export const POWERS: string[] = [
  "Nobody owns either contract. There is no admin, no fee, no pause, no allowlist editor and no upgrade. The two constructor values (the USDG address and the stock-token code hash) are fixed forever.",
  "A sender's direct gifts move from the sender's wallet straight to each receiver in the same transaction; SleighGifts never holds them. Claim-link tokens wait in SleighGifts until someone with the link claims them before expiry, or until anyone returns them to the sender after expiry. Nobody can send them anywhere else.",
  "The creator of an exchange chooses the asset, amount, deadlines, size and optional invite key, then has no power left: the creator cannot remove members, close early, change the deadlines or take deposits.",
  "A member can leave and take the deposit back until the join deadline. After it, deposits stay in SleighExchange until distribute(), which anyone can call after the reveal deadline. Every deposit goes either to the next member in the drawn loop or back to the member who put it in.",
  "The issuers of USDG and of the stock tokens keep their own powers over their tokens (pause, block, burn, upgrade for USDG). A blocked receiver's gift waits in the contract for that receiver; it is never sent to another address.",
];

/** Team transactions shown on /evidence once they exist: hash + what it proves. Gas is read from each receipt, never typed. */
export const EVIDENCE_TXS: { hash: string; what: string }[] = [];
