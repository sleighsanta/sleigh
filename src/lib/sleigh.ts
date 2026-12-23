import { encodeAbiParameters, encodePacked, hexToBytes, keccak256, parseUnits, formatUnits, toBytes, type Hex } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";

/*
 * The SLEIGH rules the browser needs, written once and tested against the contracts' own outputs (src/lib/sleigh.test.ts and
 * the forge suite use the same vectors):
 *   commit  = keccak256(abi.encode(id, member, secret))
 *   mix     = XOR over revealed members of keccak256(abi.encode(member, secret))   (order independent)
 *   seed    = keccak256(abi.encode(id, mix))
 *   loop    = revealed members in join order, Fisher–Yates with j = keccak256(abi.encode(seed, i - 1)) % i for i = n..2;
 *             loop[k] gives to loop[(k + 1) % n], so every member gives once, receives once, and never to themselves.
 *   claim / invite digests = keccak256(abi.encode(tag, chainId, contract, key-or-id, address)), signed as an EIP-191 message.
 */

export const CLAIM_TAG = keccak256(toBytes("SLEIGH claim v1"));
export const INVITE_TAG = keccak256(toBytes("SLEIGH invite v1"));

export function commitOf(id: bigint, member: Hex, secret: Hex): Hex {
  return keccak256(encodeAbiParameters([{ type: "uint256" }, { type: "address" }, { type: "bytes32" }], [id, member, secret]));
}

function xor32(a: Hex, b: Hex): Hex {
  const x = hexToBytes(a);
  const y = hexToBytes(b);
  let out = "0x";
  for (let i = 0; i < 32; i++) out += (x[i] ^ y[i]).toString(16).padStart(2, "0");
  return out as Hex;
}

export const ZERO32 = `0x${"0".repeat(64)}` as Hex;

export function mixOf(reveals: { member: Hex; secret: Hex }[]): Hex {
  let mix = ZERO32;
  for (const r of reveals) mix = xor32(mix, keccak256(encodeAbiParameters([{ type: "address" }, { type: "bytes32" }], [r.member, r.secret])));
  return mix;
}

export function seedOf(id: bigint, mix: Hex): Hex {
  return keccak256(encodeAbiParameters([{ type: "uint256" }, { type: "bytes32" }], [id, mix]));
}

/** The giving loop from the revealed members in join order. */
export function loopOf(seed: Hex, revealedInJoinOrder: Hex[]): Hex[] {
  const order = [...revealedInJoinOrder];
  for (let i = order.length; i > 1; i--) {
    const j = Number(BigInt(keccak256(encodeAbiParameters([{ type: "bytes32" }, { type: "uint256" }], [seed, BigInt(i - 1)]))) % BigInt(i));
    [order[i - 1], order[j]] = [order[j], order[i - 1]];
  }
  return order;
}

export type Pair = { giver: Hex; receiver: Hex };
export const pairsOf = (loop: Hex[]): Pair[] => (loop.length < 2 ? [] : loop.map((g, k) => ({ giver: g, receiver: loop[(k + 1) % loop.length] })));

/**
 * Recomputes an exchange from what anyone can read on chain (revealsOf): members in join order, who revealed, their secrets.
 * Returns each step so the page can show its work; `matches` compares with the contract's own loopOf when given.
 */
export function rerun(id: bigint, members: Hex[], revealed: boolean[], secrets: Hex[]) {
  const reveals = members.map((m, i) => ({ member: m, secret: secrets[i] })).filter((_, i) => revealed[i]);
  const mix = mixOf(reveals);
  const seed = seedOf(id, mix);
  const loop = loopOf(seed, reveals.map((r) => r.member));
  return { reveals, mix, seed, loop, pairs: pairsOf(loop) };
}

export function claimDigest(chainId: number, contract: Hex, key: Hex, to: Hex): Hex {
  return keccak256(
    encodeAbiParameters([{ type: "bytes32" }, { type: "uint256" }, { type: "address" }, { type: "address" }, { type: "address" }], [CLAIM_TAG, BigInt(chainId), contract, key, to]),
  );
}

export function inviteDigest(chainId: number, contract: Hex, id: bigint, member: Hex): Hex {
  return keccak256(
    encodeAbiParameters([{ type: "bytes32" }, { type: "uint256" }, { type: "address" }, { type: "uint256" }, { type: "address" }], [INVITE_TAG, BigInt(chainId), contract, id, member]),
  );
}

/** A fresh one-time key: the private part goes in the link fragment (#k=…), the address goes on chain. */
export function newKey() {
  const pk = generatePrivateKey();
  return { pk, address: privateKeyToAccount(pk).address as Hex };
}

export const keyAddress = (pk: Hex) => privateKeyToAccount(pk).address as Hex;

/** Signs a 32-byte digest as an EIP-191 message with a one-time key (claim links and invites). */
export async function signDigest(pk: Hex, digest: Hex): Promise<Hex> {
  return privateKeyToAccount(pk).signMessage({ message: { raw: digest } });
}

/** Reads `k` from a URL fragment such as "#k=0x…". Never from the query string, so the key is not sent to any server. */
export function keyFromFragment(hash: string): Hex | null {
  const m = /(?:^#|&)k=(0x[0-9a-fA-F]{64})(?:&|$)/.exec(hash);
  return m ? (m[1] as Hex) : null;
}

/**
 * The text a member signs to derive their exchange secret. The same wallet signs the same text to the same signature with
 * ordinary (deterministic) wallets, so the secret can be recovered on another device; the site also keeps a local copy.
 */
export function secretMessage(chainId: number, contract: string, id: bigint, member: string) {
  return `SLEIGH Secret Santa secret\n\nExchange #${id.toString()}\nContract ${contract.toLowerCase()}\nChain ${chainId}\nMember ${member.toLowerCase()}\n\nSigning this costs nothing and sends nothing. The site turns the signature into your secret for this exchange.`;
}

export const secretFromSignature = (sig: Hex): Hex => keccak256(encodePacked(["string", "bytes"], ["SLEIGH secret v1", sig]));

/** Decimal text to base units; null when the text is not a positive amount with at most `decimals` places. */
export function toUnits(text: string, decimals: number): bigint | null {
  const t = text.trim();
  if (!/^\d+(\.\d+)?$/.test(t)) return null;
  const [, frac = ""] = t.split(".");
  if (frac.length > decimals) return null;
  try {
    const v = parseUnits(t, decimals);
    return v > 0n ? v : null;
  } catch {
    return null;
  }
}

export function fromUnits(v: bigint, decimals: number, max = 6): string {
  const s = formatUnits(v, decimals);
  const [a, b = ""] = s.split(".");
  const frac = b.slice(0, max).replace(/0+$/, "");
  return `${a.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}${frac ? `.${frac}` : ""}`;
}

export const STATUS = ["None", "Open", "Delivered", "Refunded"] as const;

export type ExchangeView = {
  asset: Hex;
  joinDeadline: number;
  revealDeadline: number;
  maxMembers: number;
  members: number;
  revealed: number;
  status: number;
  creator: Hex;
  inviteKey: Hex;
  amount: bigint;
  mix: Hex;
};

export type Phase = "join" | "reveal" | "deliver" | "delivered" | "refunded";

/** Where an exchange stands at time `now` (seconds). */
export function phaseOf(e: ExchangeView, now: number): Phase {
  if (e.status === 2) return "delivered";
  if (e.status === 3) return "refunded";
  if (now < e.joinDeadline) return "join";
  if (e.members < 2) return "deliver";
  if (now < e.revealDeadline) return "reveal";
  return "deliver";
}

/** 25 Dec 2026 00:00 UTC, the default delivery time of a new exchange (any date works on the contract). */
export const XMAS_2026 = Date.UTC(2026, 11, 25, 0, 0, 0) / 1000;
