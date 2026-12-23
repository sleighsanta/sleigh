#!/usr/bin/env node
// Local chain only: on an anvil node forking Robinhood Chain (anvil --chain-id 4663 --fork-url …), deploys SleighGifts and
// SleighExchange with the real constructor values (USDG + stock-token proxy code hash) from anvil's public dev account 0, then
// gives the test wallets USDG and NVDA taken from pools on the fork (anvil_impersonateAccount). Prints JSON.
// Refuses any RPC that is not on localhost.
//   node scripts/deploy-anvil.mjs http://127.0.0.1:7382 0xWallet1 0xWallet2 …
import { createPublicClient, createWalletClient, encodeAbiParameters, encodeFunctionData, http, parseUnits } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { readFileSync } from "node:fs";

const url = process.argv[2] ?? "http://127.0.0.1:7382";
const wallets = process.argv.slice(3);
if (!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(url)) throw new Error("local RPC only");
const KEY0 = "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80"; // printed by anvil itself
const chain = { id: 4663, name: "anvil-4663", nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 }, rpcUrls: { default: { http: [url] } } };
const account = privateKeyToAccount(KEY0);
const pub = createPublicClient({ chain, transport: http(url) });
const wallet = createWalletClient({ chain, transport: http(url), account });
const art = JSON.parse(readFileSync(new URL("../src/lib/contracts/bytecode.json", import.meta.url)));
const USDG = "0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168";
const NVDA = "0xd0601CE157Db5bdC3162BbaC2a2C8aF5320D9EEC";
const CODEHASH = "0x6c1fdd40002dcb440c7fff6a84171404d279ccb057803b65826f7546acd65630";
const USDG_HOLDER = "0x52e65B17fB6E5BA00Ed806f37Afcd2DaA50271Ca"; // WETH/USDG pool on the fork
const NVDA_HOLDER = "0xd4EB21209C4D6093f80B5b84f5C45cc093EA14a3"; // NVDA pool on the fork
const args = encodeAbiParameters([{ type: "address" }, { type: "bytes32" }], [USDG, CODEHASH]).slice(2);
const out = {};
for (const name of ["SleighGifts", "SleighExchange"]) {
  const hash = await wallet.sendTransaction({ data: art[name].bytecode + args });
  const r = await pub.waitForTransactionReceipt({ hash });
  if (r.status !== "success") throw new Error(`${name} deploy failed`);
  out[name] = { address: r.contractAddress.toLowerCase(), tx: hash, block: Number(r.blockNumber), gas: Number(r.gasUsed) };
}
const transfer = (to, v) => encodeFunctionData({ abi: [{ type: "function", name: "transfer", stateMutability: "nonpayable", inputs: [{ type: "address" }, { type: "uint256" }], outputs: [{ type: "bool" }] }], functionName: "transfer", args: [to, v] });
for (const [holder, token, amount] of [
  [USDG_HOLDER, USDG, parseUnits("500", 6)],
  [NVDA_HOLDER, NVDA, parseUnits("2", 18)],
]) {
  await pub.request({ method: "anvil_impersonateAccount", params: [holder] });
  await pub.request({ method: "anvil_setBalance", params: [holder, "0x56BC75E2D63100000"] });
  for (const w of wallets) {
    const hash = await pub.request({ method: "eth_sendTransaction", params: [{ from: holder, to: token, data: transfer(w, amount) }] });
    const r = await pub.waitForTransactionReceipt({ hash });
    if (r.status !== "success") throw new Error(`funding ${w} failed`);
  }
  await pub.request({ method: "anvil_stopImpersonatingAccount", params: [holder] });
}
for (const w of wallets) await pub.request({ method: "anvil_setBalance", params: [w, "0x8AC7230489E80000"] });
console.log(JSON.stringify(out));
