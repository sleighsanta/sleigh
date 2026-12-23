"use client";

import type { Hex } from "viem";
import { ASSETS, assetByAddress, type GiftAsset } from "@/config/assets";
import { CONTRACTS } from "@/config/contracts";
import { ERC20_ABI, EXCHANGE_ABI, GIFTS_ABI } from "@/lib/abi";
import { read, readMany, rpcCall, type Read } from "@/lib/client";
import type { ExchangeView } from "@/lib/sleigh";

/*
 * Browser reads of SleighGifts / SleighExchange state (views only, no log scans), through the site relay.
 */

/** Gift assets for the pickers. On a local test chain the USDG entry points at the local stand-in. */
export function giftAssets(): GiftAsset[] {
  return ASSETS.map((a) => (a.symbol === "USDG" ? { ...a, address: CONTRACTS.usdg } : a));
}

export function assetOf(address: string): GiftAsset | null {
  if (address.toLowerCase() === CONTRACTS.usdg.toLowerCase()) return { ...ASSETS[0], address: CONTRACTS.usdg };
  return assetByAddress(address) ?? null;
}

const ex = (fn: string, args: readonly unknown[] = []): Read => ({ to: CONTRACTS.exchange, abi: EXCHANGE_ABI, fn, args });
const gf = (fn: string, args: readonly unknown[] = []): Read => ({ to: CONTRACTS.gifts, abi: GIFTS_ABI, fn, args });

export async function readBlock(): Promise<{ number: number; time: number }> {
  const b = await rpcCall<{ number: string; timestamp: string }>("eth_getBlockByNumber", ["latest", false]);
  return { number: Number(BigInt(b.number)), time: Number(BigInt(b.timestamp)) };
}

const toView = (raw: Record<string, unknown>): ExchangeView => ({
  asset: raw.asset as Hex,
  joinDeadline: Number(raw.joinDeadline),
  revealDeadline: Number(raw.revealDeadline),
  maxMembers: Number(raw.maxMembers),
  members: Number(raw.members),
  revealed: Number(raw.revealed),
  status: Number(raw.status),
  creator: raw.creator as Hex,
  inviteKey: raw.inviteKey as Hex,
  amount: raw.amount as bigint,
  mix: raw.mix as Hex,
});

export type ExchangeFull = {
  id: bigint;
  view: ExchangeView;
  title: string;
  members: Hex[];
  revealed: boolean[];
  secrets: Hex[];
  notes: string[];
  loop: Hex[];
};

export async function readExchange(id: bigint): Promise<ExchangeFull | null> {
  const [raw, title, reveals, loop] = await readMany([ex("getExchange", [id]), ex("titleOf", [id]), ex("revealsOf", [id]), ex("loopOf", [id])]);
  if (!raw) return null;
  const view = toView(raw as Record<string, unknown>);
  if (view.status === 0) return null;
  const [members, revealed, secrets] = (reveals as [Hex[], boolean[], Hex[]] | null) ?? [[], [], []];
  const notes = members.length ? ((await readMany(members.map((m) => ex("noteOf", [id, m])))) as (string | null)[]).map((n) => n ?? "") : [];
  return { id, view, title: (title as string | null) ?? "", members: [...members], revealed: [...revealed], secrets: [...secrets], notes, loop: [...((loop as Hex[] | null) ?? [])] };
}

export type ExchangeRow = { id: bigint; view: ExchangeView; title: string };

/** The newest `limit` exchanges (by id, newest first). */
export async function readExchangeList(limit = 30): Promise<{ count: number; rows: ExchangeRow[] }> {
  const count = Number(await read<bigint>(ex("exchangeCount")));
  const ids: bigint[] = [];
  for (let i = count; i >= 1 && ids.length < limit; i--) ids.push(BigInt(i));
  const raw = await readMany(ids.flatMap((id) => [ex("getExchange", [id]), ex("titleOf", [id])]));
  const rows: ExchangeRow[] = [];
  ids.forEach((id, k) => {
    const v = raw[2 * k];
    if (v) rows.push({ id, view: toView(v as Record<string, unknown>), title: (raw[2 * k + 1] as string | null) ?? "" });
  });
  return { count, rows };
}

export type Counters = {
  gifts: { batches: number; giftsSent: number; linksCreated: number; linksClaimed: number; linksReclaimed: number } | null;
  exchange: { exchangeCount: number; deliveredCount: number; refundedCount: number; giftsDelivered: number } | null;
};

export async function readCounters(): Promise<Counters> {
  const out: Counters = { gifts: null, exchange: null };
  if (CONTRACTS.gifts) {
    const r = (await readMany(["batches", "giftsSent", "linksCreated", "linksClaimed", "linksReclaimed"].map((f) => gf(f)))) as (bigint | null)[];
    if (r.every((x) => x !== null)) out.gifts = { batches: Number(r[0]), giftsSent: Number(r[1]), linksCreated: Number(r[2]), linksClaimed: Number(r[3]), linksReclaimed: Number(r[4]) };
  }
  if (CONTRACTS.exchange) {
    const r = (await readMany(["exchangeCount", "deliveredCount", "refundedCount", "giftsDelivered"].map((f) => ex(f)))) as (bigint | null)[];
    if (r.every((x) => x !== null)) out.exchange = { exchangeCount: Number(r[0]), deliveredCount: Number(r[1]), refundedCount: Number(r[2]), giftsDelivered: Number(r[3]) };
  }
  return out;
}

export async function readBalances(owner: string, assets: GiftAsset[], spender?: string): Promise<{ balance: bigint | null; allowance: bigint | null }[]> {
  const reads: Read[] = [];
  for (const a of assets) {
    reads.push({ to: a.address, abi: ERC20_ABI, fn: "balanceOf", args: [owner] });
    if (spender) reads.push({ to: a.address, abi: ERC20_ABI, fn: "allowance", args: [owner, spender] });
  }
  const raw = await readMany(reads);
  const step = spender ? 2 : 1;
  return assets.map((_, i) => ({ balance: (raw[i * step] as bigint | null) ?? null, allowance: spender ? ((raw[i * step + 1] as bigint | null) ?? null) : null }));
}

export type LinkView = { sender: Hex; expiry: number; state: number; token: Hex; amount: bigint };

export async function readLink(key: string): Promise<LinkView | null> {
  const r = (await read<readonly [Hex, bigint, number, Hex, bigint]>(gf("links", [key]))) as unknown as [Hex, bigint, number, Hex, bigint];
  if (!r || Number(r[2]) === 0) return null;
  return { sender: r[0], expiry: Number(r[1]), state: Number(r[2]), token: r[3], amount: r[4] };
}

export async function readHeld(token: string, who: string): Promise<bigint> {
  return read<bigint>(ex("held", [token, who]));
}
