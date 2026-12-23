import type { Abi } from "viem";
import giftsAbi from "@/lib/contracts/gifts-abi.json";
import exchangeAbi from "@/lib/contracts/exchange-abi.json";

/** SleighGifts and SleighExchange, from the forge build (scripts/contracts-artifacts.mjs). */
export const GIFTS_ABI = giftsAbi as Abi;
export const EXCHANGE_ABI = exchangeAbi as Abi;

/** The four ERC-20 reads and writes the site needs. */
export const ERC20_ABI = [
  { type: "function", name: "balanceOf", stateMutability: "view", inputs: [{ name: "a", type: "address" }], outputs: [{ type: "uint256" }] },
  { type: "function", name: "allowance", stateMutability: "view", inputs: [{ name: "o", type: "address" }, { name: "s", type: "address" }], outputs: [{ type: "uint256" }] },
  { type: "function", name: "approve", stateMutability: "nonpayable", inputs: [{ name: "s", type: "address" }, { name: "v", type: "uint256" }], outputs: [{ type: "bool" }] },
  { type: "function", name: "decimals", stateMutability: "view", inputs: [], outputs: [{ type: "uint8" }] },
  { type: "function", name: "symbol", stateMutability: "view", inputs: [], outputs: [{ type: "string" }] },
] as const satisfies Abi;
