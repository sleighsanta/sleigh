import { test } from "node:test";
import assert from "node:assert/strict";
import { USDG } from "@/config/assets";
import { checkBatch, runRelay } from "./relay";
import { upstreamError } from "./feeds/rpc-errors";

const EXCHANGE = "0x1111111111111111111111111111111111111111";
const KNOWN = new Set([EXCHANGE, USDG.toLowerCase()]);
const call = (to: string, data = "0x", extra: Record<string, unknown> = {}) => ({ method: "eth_call", params: [{ to, data, ...extra }, "latest"] });

test("gift assets are always readable; unknown targets are refused", () => {
  assert.ok("units" in checkBatch([call(USDG, "0x70a08231" + "0".repeat(64))]));
  assert.ok("units" in checkBatch([call("0xd0601CE157Db5bdC3162BbaC2a2C8aF5320D9EEC", "0x18160ddd")]));
  assert.ok("error" in checkBatch([call("0x000000000000000000000000000000000000dead", "0x18160ddd")]));
});

test("overrides, logs, signed transactions and odd fields are refused", () => {
  assert.ok("error" in checkBatch([{ method: "eth_call", params: [{ to: EXCHANGE, data: "0x" }, "latest", { [EXCHANGE]: { code: "0x00" } }] }], KNOWN));
  assert.ok("error" in checkBatch([{ method: "eth_sendRawTransaction", params: ["0x02f8"] }]));
  assert.ok("error" in checkBatch([{ method: "eth_getLogs", params: [{}] }]));
  assert.ok("error" in checkBatch([call(EXCHANGE, "0x00", { TO: EXCHANGE })], KNOWN));
  assert.ok("error" in checkBatch([call(EXCHANGE, "0x00", { value: "0x1" })], KNOWN));
});

test("contracts are read and estimated once known; gas is capped", () => {
  assert.ok("units" in checkBatch([call(EXCHANGE, "0x12345678")], KNOWN));
  assert.ok("units" in checkBatch([{ method: "eth_estimateGas", params: [{ from: EXCHANGE, to: EXCHANGE, data: "0x12345678" }] }], KNOWN));
  assert.ok("error" in checkBatch([call(EXCHANGE, "0x12", { gas: "0xffffffff" })], KNOWN));
});

test("receipts need a hash, balances an address, blocks are relayed without full transactions", () => {
  assert.ok("units" in checkBatch([{ method: "eth_getTransactionReceipt", params: ["0x" + "1".repeat(64)] }]));
  assert.ok("error" in checkBatch([{ method: "eth_getTransactionReceipt", params: ["0x12"] }]));
  assert.ok("units" in checkBatch([{ method: "eth_getBlockByNumber", params: ["latest", false] }]));
  assert.ok("error" in checkBatch([{ method: "eth_getBlockByNumber", params: ["latest", true] }]));
  assert.ok("units" in checkBatch([{ method: "eth_getBalance", params: [EXCHANGE, "latest"] }]));
  assert.ok("error" in checkBatch([{ method: "eth_getBalance", params: ["nope", "latest"] }]));
  assert.ok("error" in checkBatch(Array.from({ length: 21 }, () => ({ method: "eth_chainId", params: [] }))));
});

test("a refused request never reaches the RPC and is not charged", async () => {
  let reached = false;
  let charged = 0;
  const out = await runRelay({ method: "eth_sendRawTransaction", params: ["0x02"] }, { charge: async (u) => ((charged += u), null), one: async () => ((reached = true), { result: "0x" }), many: async () => [] });
  assert.equal(out.status, 400);
  assert.equal(reached, false);
  assert.equal(charged, 0);
});

test("an upstream error with a provider URL never reaches the response", async () => {
  const leaky = { code: -32000, message: "failed at https://x.alchemy.com/v2/SECRETKEY123456789012345" };
  class E extends Error {
    constructor(message: string, readonly revert = false, readonly data: string | null = null) {
      super(message);
    }
  }
  const out = await runRelay(call(USDG, "0x18160ddd"), {
    charge: async () => null,
    one: async (method) => {
      const e = upstreamError(leaky, E, method);
      return e.revert ? { error: { code: 3, message: "execution reverted" } } : { error: { code: -32000, message: e.message } };
    },
    many: async () => [],
  });
  const text = JSON.stringify(out.body);
  assert.ok(!text.includes("alchemy") && !text.includes("SECRET"));
  assert.match(text, /RPC refused the request/);
});
