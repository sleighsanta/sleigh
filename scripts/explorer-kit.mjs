#!/usr/bin/env node
// Writes the Blockscout verification kit for SleighGifts and SleighExchange to explorer-kit/ (format: tools/explorer-verify
// outside this repository): one standard JSON input per contract (with src/SleighBase.sol), the exact compiler settings of
// foundry.toml, VERIFY.txt, and, once deployed, the constructor arguments taken from each creation transaction.
//   node scripts/explorer-kit.mjs                                   (before deploy)
//   node scripts/explorer-kit.mjs --gifts 0x… --giftsTx 0x… --exchange 0x… --exchangeTx 0x…   (after deploy)
// With --solc <path> it also compiles each JSON and checks the creation code equals src/lib/contracts/bytecode.json.
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { rpc } from "./rhrpc.mjs";

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, v, i, all) => (v.startsWith("--") ? [...acc, [v.slice(2), all[i + 1]]] : acc), []));
const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const out = args.out ? `${args.out.replace(/\/$/, "")}/` : here("../explorer-kit/");
mkdirSync(out, { recursive: true });
const art = JSON.parse(readFileSync(here("../src/lib/contracts/bytecode.json"), "utf8"));
const src = (f) => ({ content: readFileSync(here(`../contracts/src/${f}`), "utf8") });
const lines = [
  "SLEIGH verification kit (Robinhood Chain 4663) for Blockscout",
  "Compiler: v0.8.30+commit.73712a01",
  "Optimizer: enabled, 500 runs; EVM version cancun; metadata bytecodeHash none, no CBOR",
  "",
];
for (const [name, addrKey, txKey] of [
  ["SleighGifts", "gifts", "giftsTx"],
  ["SleighExchange", "exchange", "exchangeTx"],
]) {
  const input = {
    language: "Solidity",
    sources: { [`src/${name}.sol`]: src(`${name}.sol`), "src/SleighBase.sol": src("SleighBase.sol") },
    settings: {
      optimizer: { enabled: true, runs: 500 },
      evmVersion: "cancun",
      metadata: { bytecodeHash: "none", appendCBOR: false },
      outputSelection: { "*": { "*": ["abi", "evm.bytecode.object", "evm.deployedBytecode.object"] } },
    },
  };
  writeFileSync(`${out}${name}.json`, JSON.stringify(input, null, 1));
  const want = art[name].bytecode.toLowerCase();
  if (args.solc) {
    const res = JSON.parse(execFileSync(args.solc, ["--standard-json"], { input: JSON.stringify(input), maxBuffer: 64 << 20 }).toString());
    const code = `0x${res.contracts[`src/${name}.sol`][name].evm.bytecode.object}`.toLowerCase();
    console.log(code === want ? `PASS ${name}: standard JSON compiles to the repository's creation code` : `FAIL ${name}: creation code differs`);
    if (code !== want) process.exit(1);
  }
  let address = `(fill in after deploy: --${addrKey} 0x… --${txKey} 0x…)`;
  let argsLine = `${name}.args.txt (written after deploy)`;
  if (args[addrKey] && args[txKey]) {
    const tx = await rpc("eth_getTransactionByHash", [args[txKey]]);
    const input0 = tx.input.toLowerCase();
    if (!input0.startsWith(want)) throw new Error(`${name}: creation tx does not carry this repository's bytecode`);
    const enc = input0.slice(want.length);
    writeFileSync(`${out}${name}.args.txt`, enc);
    address = args[addrKey];
    argsLine = `${name}.args.txt (${enc.length / 2} bytes, ABI-encoded, no 0x)`;
  }
  lines.push(name, `  Address:              ${address}`, `  Contract (file:name): src/${name}.sol:${name}`, `  Standard JSON input:  ${name}.json`, "  License:              MIT", `  Constructor args:     ${argsLine}`, "");
}
writeFileSync(`${out}VERIFY.txt`, lines.join("\n"));
console.log(`kit written to ${out}`);
