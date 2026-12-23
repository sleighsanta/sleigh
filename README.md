# SLEIGH

SLEIGH is for people who want to give crypto gifts to a group on Robinhood Chain: a team, a family, a group chat. Today that
means one transaction per friend, collecting every address first, and for a Secret Santa, one organiser who knows (and could
choose) who gives to whom. SLEIGH sends USDG and official stock-token gifts to up to 100 receivers in one transaction, makes
claim links for friends without an address, and runs Secret Santa exchanges where a contract draws the pairs from secrets
every member committed to.

Load the sleigh once, deliver to everyone.

## Read this before anything else

This repository is the working code behind https://sleighsanta.xyz.

- **What runs today:** the site and two contracts, `SleighGifts` (send to many, claim links) and `SleighExchange` (Secret Santa:
  join with a deposit, reveal, one drawn loop, delivery by anyone). Every page reads the contracts directly; nothing is typed in by hand.
- **Deployment status:** both contracts are deployed on Robinhood Chain (22 Dec 2026) and their source is verified on
  Blockscout. Addresses, blocks and creation transactions are in `src/config/contracts.ts`, on `/evidence` and in the table below.
- **Not a raffle:** every member puts in the same amount of the same asset and every member who reveals receives one gift of
  that amount. Only who gives to whom is drawn. The one limit of commit–reveal is written on `/method`: the last member who can
  still reveal may choose not to, which changes the draw and costs them their own gift.
- **Planned, not built:** gifts funded from other chains and on-chain greeting cards (stage 2). Token features are marked Concept.
- **What nothing here claims:** no promise about the value of any gift asset or of $SLEIGH, and no claim that the issuers of
  USDG or stock tokens cannot pause, block or burn their own tokens (they can, and the site says so next to every asset picker).

## Layout

| Path | What it is |
|---|---|
| `src/app/` | Pages (`/`, `/send`, `/c`, `/new-exchange`, `/exchanges`, `/exchange/[id]`, `/method`, `/evidence`, `/roadmap`, `/token`) and API routes (`/api/rpc` relay, `/api/proof`, `/api/health`, `/llms.txt`). |
| `src/components/` | Interface: app panels (send, claim, exchange), home sections, wallet dialog, drawn stickers. |
| `src/config/` | `brand.ts` (name, ticker, token address, links), `contracts.ts` (deployed addresses, limits, powers), `assets.ts` (gift assets for the pickers). |
| `src/lib/` | Chain reads, the browser copy of the draw (`sleigh.ts`), the RPC relay rules, and the code the tests cover. |
| `contracts/` | Solidity sources (`src/`) and Foundry tests (`test/`): unit, fuzz, invariant, a shared browser vector, and a Robinhood Chain fork suite. |
| `scripts/` | `verify-deployment`, the contract artifact builder, the brand-art generator, the Blockscout kit, and the local fork end-to-end run. |
| `public/` | Brand images and wallet logos. |

## Run the tests

Node.js 20 or newer.

```
npm install
npm run typecheck
npm test
```

Contracts use [Foundry](https://book.getfoundry.sh/):

```
cd contracts
bash setup.sh
forge test
```

The fork suite runs against Robinhood Chain itself: `node scripts/rpc-relay.mjs 7381` in one terminal, then
`forge test --fork-url http://127.0.0.1:7381 --match-contract Fork` in `contracts/`.

### What was checked for this snapshot

On 22 December 2026, before any contract was deployed:

- `npm test`: 44 tests passed, 0 failed (draw re-run vectors, default exchange dates, send-list totals, narration and look-up parsing, share links without the # part, rate limits, cached chain reads, body caps, relay rules).
- `forge test`: 55 tests passed, 0 failed, in 6 suites, including two vectors shared with the browser re-run.
- Fork suite against Robinhood Chain mainnet state (block about 143.8 million): 6 passed. Measured gas inside the tests:
  create 128,069; join 115,115; reveal 25,917; distribute for 8 members in USDG 318,830; send to 10 new receivers 465,415;
  NVDA claim link 161,246; claim 70,191. Deploy transactions on an anvil fork: SleighGifts 1,472,917 gas, SleighExchange
  2,658,961 gas.
- Browser run on an anvil fork with injected test wallets (`scripts/e2e-browser.mjs`): 53 checks passed, 0 failed (wallet dialog,
  seed re-draw, creating an exchange, invite-only joins, leave and rejoin, reveal including a secret re-derived from the wallet
  signature, delivery by a non-member, the browser re-run against `loopOf`, balances of every member, layout at widths 360 to
  1440). That run used an earlier build: the script's home-page step and its postcard check have not been run on this snapshot.
- Against Robinhood Chain mainnet with a test wallet injected in the browser (no transaction): 30 checks passed,
  0 page errors, no horizontal scroll on any page at widths 360 to 1440 before and after connecting, the wallet dialog with
  Phantom disabled, the connected chip and disconnect, reduced motion and JavaScript turned off.

After the deploy on 22 December 2026: `npm run verify-deployment` passed every check for both contracts (creation code sha256,
constructor values, deployed runtime; gas used 1,484,597 for SleighGifts and 2,679,764 for SleighExchange), and both sources are
verified on Blockscout.

Checked again on 23 December 2026, on the files as published here: `npm run typecheck` clean, `npm test` 44 passed, `npm run build`
succeeds, `forge test` without the fork suite 49 passed, `npm run verify-deployment` all checks passed for both contracts.

Not run for this snapshot: a gift, claim link or exchange on Robinhood Chain mainnet (none by the team yet) and WalletConnect on
a real phone.

## Look at the site

```
npm install
npm run build
npm start
```

Open http://localhost:7380. With no configuration the site reads Robinhood Chain through its own relay and the public RPC. The
wallet dialog lists the wallets your browser has; the WalletConnect row reads "Not configured on this site yet" until
`NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID` (32 hex characters) is set.

## Contracts

| Contract | Address | Explorer |
|---|---|---|
| SleighGifts | `0xc01fb80853d097ac8a7d1aaf34f7fda5b3bef401` (block 144001728) | [Blockscout](https://robinhoodchain.blockscout.com/address/0xc01fb80853d097ac8a7d1aaf34f7fda5b3bef401?tab=contract) |
| SleighExchange | `0x62c49bbd25a77d480d1ecbb7500dca78cdc6e739` (block 144001799) | [Blockscout](https://robinhoodchain.blockscout.com/address/0x62c49bbd25a77d480d1ecbb7500dca78cdc6e739?tab=contract) |

Both take the same two constructor values, fixed forever: the USDG address `0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168` and
`0x6c1fdd40002dcb440c7fff6a84171404d279ccb057803b65826f7546acd65630`, the code hash of the issuer's stock-token proxy. A gift
asset is USDG, or a token with that code hash and a supply above zero; anything else is refused. Neither contract has an owner,
an admin, a fee, a pause or an upgrade. `SleighGifts` never holds direct gifts (they move from sender to receiver in the same
transaction); it holds claim-link tokens until they are claimed or returned to the sender. `SleighExchange` holds deposits
until `distribute`, which sends each one to the next member of the drawn loop or back to its owner. Fixed limits: 100 rows per
send, 50 links per call, links 1 hour to 90 days, exchanges of 2 to 40 members, a reveal window of 1 hour to 14 days.

## Verify a deployment

```
npm run verify-deployment -- --contract SleighGifts --address 0xc01fb80853d097ac8a7d1aaf34f7fda5b3bef401 --tx 0xd24fb3aa4f35b094a7168060a1848798122ac0b7864c915ef968637600d49065
npm run verify-deployment -- --contract SleighExchange --address 0x62c49bbd25a77d480d1ecbb7500dca78cdc6e739 --tx 0x8e0bdba9b92029222b465fac46575f38a407b14094e583ebd36b572e3182b63e
```

The script checks the chain id, that the creation transaction carries this repository's creation code (sha256 printed) and
created that address, that the constructor values are USDG and the stock-proxy code hash, and that the deployed code equals
what that creation code produces. It prints PASS or FAIL for each check and exits 0 only when all pass.

## Add the network to your wallet

| Field | Value |
|---|---|
| Network | Robinhood Chain |
| Chain ID | 4663 |
| Currency | ETH |
| RPC | https://rpc.mainnet.chain.robinhood.com |
| Explorer | https://robinhoodchain.blockscout.com |

The site offers to add it when you connect.

## Data sources and limits

- Robinhood Chain JSON-RPC only: through the site's `/api/rpc` relay (calls to the SLEIGH contracts, the gift assets and the
  token only; no `eth_getLogs`, no state overrides, rate limited), with the public RPC as a fallback in the browser.
- Exchange pages, counters and links are contract views read at the block shown on the page. When the chain does not answer,
  the page says so and retries; it never shows a made-up number.
- Prices are not read or shown anywhere.
- `/api/proof` and `/llms.txt` give the same facts as JSON and text, cached for 30 to 60 seconds.

## Token

$SLEIGH is the SLEIGH token on Robinhood Chain. It launched on Pons (ponsfamily.com/launchpad). Contract address: `0xe414c73d9584dde01f1ce03f158c5eff9a3bf578`, the only one, also shown on
https://sleighsanta.xyz/token. It has
no promised value and nothing on the site needs it. Token features (bigger exchanges and greeting cards for holders) are Concept.

## Deploy your own

1. Contracts: deploy `SleighGifts` and `SleighExchange` with `(usdg, stockProxyCodehash)` as above (the creation code is
   in `src/lib/contracts/bytecode.json`; `contracts/` builds it with Foundry), put the addresses, blocks and transactions into `DEPLOYED` in
   `src/config/contracts.ts`, and run `npm run verify-deployment` for each.
2. Site: any Node.js host (`output: "standalone"`, a `Dockerfile` is included; port 7380) or a Next.js host with the Next.js
   preset and root `./`. Every variable is optional:

| Variable | What it is for | Format |
|---|---|---|
| `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID` | WalletConnect in the wallet dialog | 32 hex characters |
| `ROBINHOOD_RPC_URL` | private RPC for server reads | https URL |
| `NEXT_PUBLIC_ROBINHOOD_RPC_URL` | browser fallback RPC (visible to visitors) | https URL |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | shared rate-limit store (Redis REST); memory store without them | https URL, token |
| `TRUST_PROXY_HEADERS` | trust X-Forwarded-For behind your own proxy | `1` |

3. After the deploy: `/` answers 200, `/api/health` returns `"ok": true` with chain id 4663.

## Contributing

Fork the repository, branch from `main`, and run `npm run typecheck`, `npm test` and `npm run build`, and `bash setup.sh && forge test` in `contracts/` before opening a pull request. For a bug, open an issue with the expected and actual behavior and minimal steps. Keep private keys, seed phrases and environment values out of issues.

## Security

Please do not open a public issue for a suspected vulnerability. Use GitHub private vulnerability reporting: open the **Security** tab of this repository and choose **Report a vulnerability**. The contracts, the API routes, the relay and how transactions and claim signatures are built are in scope; wallets, RPC providers, explorers, token issuers and launchpads are not. There is no bug bounty.

## Notices and license

This project's original code is released under the [MIT License](LICENSE). The self-hosted fonts (Quicksand, Instrument Serif, Gloock, Edu TAS Beginner) are under the SIL Open Font License; their license texts are in `src/fonts/`. Wallet logos in `public/wallets/` belong to their projects and are used only to identify each wallet. The SLEIGH name, logo and artwork belong to the project and are not licensed for reuse as a brand.
