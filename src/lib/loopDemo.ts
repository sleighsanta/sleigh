import { keccak256, toBytes, type Hex } from "viem";
import { loopOf } from "@/lib/sleigh";

/** Stand-in member addresses for the home page draw: keccak("SLEIGH member i"), last 20 bytes. Not real wallets. */
export function demoMembers(n: number): Hex[] {
  return Array.from({ length: n }, (_, i) => `0x${keccak256(toBytes(`SLEIGH member ${i + 1}`)).slice(-40)}` as Hex);
}

/** A seed from what the visitor types: a 0x + 64 hex value is used as is, any other text is hashed. */
export function seedFromText(text: string): Hex {
  const t = text.trim();
  return /^0x[0-9a-fA-F]{64}$/.test(t) ? (t.toLowerCase() as Hex) : keccak256(toBytes(t));
}

/** The giving loop for `n` stand-in members and a seed, plus where each member (in join order) sits on the ring. */
export function demoDraw(n: number, seed: Hex) {
  const members = demoMembers(n);
  const loop = loopOf(seed, members);
  const slot = members.map((m) => loop.indexOf(m));
  return { members, loop, slot };
}
