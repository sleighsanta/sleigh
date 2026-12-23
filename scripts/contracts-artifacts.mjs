#!/usr/bin/env node
// Copies the SleighGifts and SleighExchange ABIs and creation bytecode from the forge build (contracts/out) into
// src/lib/contracts/ for the site, the local deploy tool, the anvil deploy script and verify-deployment, and prints the sha256
// of each creation code.
//   node scripts/contracts-artifacts.mjs            write
//   node scripts/contracts-artifacts.mjs --check    write nothing; exit 1 if the committed files differ from the build
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = (file, name) => JSON.parse(readFileSync(join(root, "contracts", "out", file, `${name}.json`), "utf8"));
const sha = (hex) => createHash("sha256").update(Buffer.from(hex.slice(2), "hex")).digest("hex");

const gifts = out("SleighGifts.sol", "SleighGifts");
const exchange = out("SleighExchange.sol", "SleighExchange");

const dir = join(root, "src", "lib", "contracts");
const files = {
  "gifts-abi.json": JSON.stringify(gifts.abi) + "\n",
  "exchange-abi.json": JSON.stringify(exchange.abi) + "\n",
  "bytecode.json":
    JSON.stringify({
      SleighGifts: { bytecode: gifts.bytecode.object, creationSha256: sha(gifts.bytecode.object) },
      SleighExchange: { bytecode: exchange.bytecode.object, creationSha256: sha(exchange.bytecode.object) },
    }) + "\n",
};

if (process.argv.includes("--check")) {
  const stale = Object.entries(files).filter(([f, body]) => {
    try {
      return readFileSync(join(dir, f), "utf8") !== body;
    } catch {
      return true;
    }
  });
  for (const [f] of stale) console.log(`FAIL src/lib/contracts/${f} differs from contracts/out (run npm run contracts:artifacts)`);
  if (stale.length) process.exit(1);
  console.log("PASS src/lib/contracts matches the forge build");
} else {
  mkdirSync(dir, { recursive: true });
  for (const [f, body] of Object.entries(files)) writeFileSync(join(dir, f), body);
}
for (const [name, j] of [["SleighGifts", gifts], ["SleighExchange", exchange]]) {
  console.log(`${name} creation code ${j.bytecode.object.length / 2 - 1} bytes, sha256 ${sha(j.bytecode.object)}`);
}
