"use client";

import { encodeFunctionData, type Abi } from "viem";
import { ERC20_ABI } from "@/lib/abi";
import { read, waitForReceipt } from "@/lib/client";

type Send = (tx: { to?: string; data: string }) => Promise<string>;

export type Step = (msg: string) => void;

/** Sends one contract call from the connected wallet and waits for the receipt. Throws when the call fails on chain. */
export async function call(send: Send, to: string, abi: Abi, fn: string, args: readonly unknown[], step: Step, label: string) {
  step(`${label}: confirm in your wallet…`);
  const data = encodeFunctionData({ abi, functionName: fn, args } as never);
  const hash = await send({ to, data });
  step(`${label}: sent, waiting for the block…`);
  const r = await waitForReceipt(hash, 180_000);
  if (!r.ok) throw new Error(`${label} failed on chain (transaction ${hash}).`);
  return { hash, ...r };
}

/**
 * Makes sure `spender` may move `amount` of `token` from `owner`; asks the wallet to approve exactly the amount needed
 * when it may not. Exact amounts only: SLEIGH never asks for an unlimited approval.
 */
export async function ensureAllowance(send: Send, token: string, owner: string, spender: string, amount: bigint, step: Step, symbol: string) {
  const have = await read<bigint>({ to: token, abi: ERC20_ABI as Abi, fn: "allowance", args: [owner, spender] });
  if (have >= amount) return null;
  return call(send, token, ERC20_ABI as Abi, "approve", [spender, amount], step, `Approve ${symbol}`);
}
