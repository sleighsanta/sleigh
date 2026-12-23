#!/usr/bin/env node
// Checks a SleighGifts or SleighExchange deployment against this repository, using only the chain:
//   node scripts/verify-deployment.mjs --contract SleighGifts --address 0x… --tx 0x…
//   node scripts/verify-deployment.mjs --contract SleighExchange --address 0x… --tx 0x…
// 1. chain id is 4663;
// 2. the creation transaction's input is this repository's compiled creation code (src/lib/contracts/bytecode.json, sha256
//    printed) followed by the constructor arguments, and its receipt created exactly --address;
// 3. the arguments are USDG 0x5fc5…d1168 and the stock-token proxy code hash 0x6c1f…65630, and the contract's own getters
//    answer the same;
// 4. the deployed runtime code equals what this creation code produces (eth_call of the same creation input at the latest block).
// RPC: VERIFY_RPC_URL if set (any URL), otherwise the official Robinhood Chain RPC resolved over DNS-over-HTTPS.
// Exit code 0 only when every check passes.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { decodeAbiParameters, decodeFunctionResult, encodeFunctionData } from "viem";
import { rpc as rhRpc } from "./rhrpc.mjs";

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, v, i, all) => (v.startsWith("--") ? [...acc, [v.slice(2), all[i + 1]]] : acc), []));
const URL_ = process.env.VERIFY_RPC_URL;
const rpc = URL_
  ? async (method, params = []) => {
      const r = await fetch(URL_, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) }).then((x) => x.json());
      if (r.error) throw new Error("RPC refused the request");
      return r.result;
    }
  : rhRpc;
const NAMES = { SleighGifts: "gifts-abi.json", SleighExchange: "exchange-abi.json" };
const name = args.contract;
const address = (args.address ?? "").toLowerCase();
const txh = (args.tx ?? "").toLowerCase();
if (!NAMES[name] || !/^0x[0-9a-f]{40}$/.test(address) || !/^0x[0-9a-f]{64}$/.test(txh)) {
  console.error("usage: node scripts/verify-deployment.mjs --contract SleighGifts|SleighExchange --address 0x… --tx 0x…");
  process.exit(2);
}
const art = JSON.parse(readFileSync(new URL("../src/lib/contracts/bytecode.json", import.meta.url)))[name];
const abi = JSON.parse(readFileSync(new URL(`../src/lib/contracts/${NAMES[name]}`, import.meta.url)));
const WANT = { usdg: "0x5fc5360d0400a0fd4f2af552add042d716f1d168", codehash: "0x6c1fdd40002dcb440c7fff6a84171404d279ccb057803b65826f7546acd65630" };

let fails = 0;
const check = (label, cond, detail = "") => {
  if (!cond) fails++;
  console.log(`${cond ? "PASS" : "FAIL"} ${label}${detail ? `  (${detail})` : ""}`);
};
const read = async (fn) => decodeFunctionResult({ abi, functionName: fn, data: await rpc("eth_call", [{ to: address, data: encodeFunctionData({ abi, functionName: fn }) }, "latest"]) });

const creation = art.bytecode.toLowerCase();
const sha = createHash("sha256").update(Buffer.from(creation.slice(2), "hex")).digest("hex");
check(`${name} creation code sha256 matches bytecode.json`, sha === art.creationSha256, sha);
check("chain id is 4663", Number(BigInt(await rpc("eth_chainId", []))) === 4663);
const tx = await rpc("eth_getTransactionByHash", [txh]);
const rc = await rpc("eth_getTransactionReceipt", [txh]);
check("creation transaction found and succeeded", Boolean(tx && rc && rc.status === "0x1"));
check("it created exactly --address", rc?.contractAddress?.toLowerCase() === address, rc?.contractAddress ?? "none");
if (rc) console.log(`info gas used ${Number(BigInt(rc.gasUsed)).toLocaleString("en-US")}, block ${Number(BigInt(rc.blockNumber))}`);
const input = (tx?.input ?? "").toLowerCase();
check("its input starts with this repository's creation code", input.startsWith(creation));
let decoded = null;
try {
  decoded = decodeAbiParameters([{ type: "address" }, { type: "bytes32" }], `0x${input.slice(creation.length)}`);
} catch {
  // reported below
}
check("constructor arguments decode", Boolean(decoded));
if (decoded) {
  const [usdg, codehash] = decoded;
  check("usdg argument is USDG", usdg.toLowerCase() === WANT.usdg, usdg);
  check("stockProxyCodehash argument is the stock proxy code hash", codehash.toLowerCase() === WANT.codehash, codehash);
  check("usdg() answers the argument", (await read("usdg")).toLowerCase() === WANT.usdg);
  check("stockProxyCodehash() answers the argument", (await read("stockProxyCodehash")).toLowerCase() === WANT.codehash);
}
const code = (await rpc("eth_getCode", [address, "latest"])).toLowerCase();
const expected = (await rpc("eth_call", [{ data: input }, "latest"])).toLowerCase();
check("deployed runtime equals what this creation input produces", code.length > 2 && code === expected, `${(code.length - 2) / 2} bytes`);
console.log(fails ? `\n${fails} check(s) failed` : "\nall checks passed");
process.exit(fails ? 1 : 0);
