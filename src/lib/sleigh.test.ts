import { test } from "node:test";
import assert from "node:assert/strict";
import { keccak256, toBytes, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { claimDigest, commitOf, inviteDigest, keyFromFragment, loopOf, mixOf, newKey, pairsOf, phaseOf, rerun, seedOf, signDigest, toUnits, fromUnits, type ExchangeView } from "@/lib/sleigh";

// Shared vector with contracts/test/SleighVectors.t.sol: members 0x…a1..0x…a5 with secrets keccak256("s1".."s5"), exchange 7.
const MEMBERS = [1, 2, 3, 4, 5].map((i) => `0x${"0".repeat(38)}a${i}` as Hex);
const SECRETS = [1, 2, 3, 4, 5].map((i) => keccak256(toBytes(`s${i}`)));
export const VECTOR_LOOP = ["0x00000000000000000000000000000000000000a3", "0x00000000000000000000000000000000000000a5", "0x00000000000000000000000000000000000000a4", "0x00000000000000000000000000000000000000a1"];

test("vector: four of five revealed (0xa2 silent) gives the loop the contract computes", () => {
  const r = rerun(7n, MEMBERS, [true, false, true, true, true], SECRETS);
  assert.deepEqual(r.loop.map((a) => a.toLowerCase()), VECTOR_LOOP);
});

test("commit binds id, member and secret", () => {
  const c = commitOf(7n, MEMBERS[0], SECRETS[0]);
  assert.notEqual(c, commitOf(8n, MEMBERS[0], SECRETS[0]));
  assert.notEqual(c, commitOf(7n, MEMBERS[1], SECRETS[0]));
  assert.notEqual(c, commitOf(7n, MEMBERS[0], SECRETS[1]));
});

test("mix does not depend on reveal order", () => {
  const a = mixOf(MEMBERS.map((m, i) => ({ member: m, secret: SECRETS[i] })));
  const b = mixOf([...MEMBERS].reverse().map((m, i) => ({ member: m, secret: [...SECRETS].reverse()[i] })));
  assert.equal(a, b);
});

test("every loop is one cycle: nobody gives to themselves, everybody gives and receives once", () => {
  for (let n = 2; n <= 40; n++) {
    for (let s = 0; s < 8; s++) {
      const members = Array.from({ length: n }, (_, i) => `0x${(i + 1).toString(16).padStart(40, "0")}` as Hex);
      const loop = loopOf(seedOf(BigInt(s), keccak256(toBytes(`m${n}-${s}`))), members);
      const pairs = pairsOf(loop);
      assert.equal(pairs.length, n);
      assert.equal(new Set(pairs.map((p) => p.giver)).size, n);
      assert.equal(new Set(pairs.map((p) => p.receiver)).size, n);
      for (const p of pairs) assert.notEqual(p.giver, p.receiver);
    }
  }
});

test("a group of two swaps", () => {
  const pairs = pairsOf(loopOf(seedOf(1n, keccak256(toBytes("x"))), MEMBERS.slice(0, 2)));
  assert.deepEqual(pairs, [
    { giver: pairs[0].giver, receiver: pairs[1].giver },
    { giver: pairs[1].giver, receiver: pairs[0].giver },
  ]);
});

test("claim signature from a one-time key recovers to that key and binds the receiver", async () => {
  const k = newKey();
  const contract = "0x1111111111111111111111111111111111111111" as Hex;
  const to = "0x2222222222222222222222222222222222222222" as Hex;
  const d = claimDigest(4663, contract, k.address, to);
  assert.notEqual(d, claimDigest(4663, contract, k.address, "0x3333333333333333333333333333333333333333"));
  assert.notEqual(d, claimDigest(1, contract, k.address, to));
  const sig = await signDigest(k.pk, d);
  const { recoverMessageAddress } = await import("viem");
  assert.equal((await recoverMessageAddress({ message: { raw: d }, signature: sig })).toLowerCase(), k.address.toLowerCase());
  assert.equal(privateKeyToAccount(k.pk).address, k.address);
  assert.notEqual(inviteDigest(4663, contract, 1n, to), d);
});

test("the key is read from the fragment only", () => {
  const pk = `0x${"ab".repeat(32)}`;
  assert.equal(keyFromFragment(`#k=${pk}`), pk);
  assert.equal(keyFromFragment(`#x=1&k=${pk}`), pk);
  assert.equal(keyFromFragment(`?k=${pk}`), null);
  assert.equal(keyFromFragment("#k=0x12"), null);
});

test("amounts: exact decimals only", () => {
  assert.equal(toUnits("15", 6), 15_000_000n);
  assert.equal(toUnits("0.000001", 6), 1n);
  assert.equal(toUnits("0.0000001", 6), null);
  assert.equal(toUnits("0", 6), null);
  assert.equal(toUnits("-1", 6), null);
  assert.equal(toUnits("1e3", 6), null);
  assert.equal(fromUnits(1_234_567_890n, 6), "1,234.56789");
});

test("phases follow the deadlines", () => {
  const e: ExchangeView = { asset: MEMBERS[0], joinDeadline: 100, revealDeadline: 200, maxMembers: 8, members: 3, revealed: 0, status: 1, creator: MEMBERS[0], inviteKey: MEMBERS[0], amount: 1n, mix: MEMBERS[0] };
  assert.equal(phaseOf(e, 50), "join");
  assert.equal(phaseOf(e, 150), "reveal");
  assert.equal(phaseOf(e, 200), "deliver");
  assert.equal(phaseOf({ ...e, members: 1 }, 150), "deliver");
  assert.equal(phaseOf({ ...e, status: 2 }, 50), "delivered");
  assert.equal(phaseOf({ ...e, status: 3 }, 50), "refunded");
});
