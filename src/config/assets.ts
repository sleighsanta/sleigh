/*
 * Gift assets offered in the pickers. Read from Robinhood Chain 4663 on 22 Dec 2026, block 143,814,457
 * The contracts do not use this list: they accept USDG and any token whose code hash is the
 * issuer's stock-token proxy (0x6c1fdd40…, the beacon address is inside that code) with a total supply above zero. The list is
 * only a shortcut for the pickers; a pasted address is checked against the same rule on chain (isGiftAsset) before use.
 * Tickers are shown as text: no company logos anywhere on this site.
 */
export type GiftAsset = {
  symbol: string;
  name: string;
  address: `0x${string}`;
  decimals: number;
  kind: "dollar" | "stock" | "fund";
};

export const USDG = "0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168" as const;
/** keccak256 of the runtime code every official stock token proxy carries (beacon 0xe10b6f6b…1b00 inside). */
export const STOCK_PROXY_CODEHASH = "0x6c1fdd40002dcb440c7fff6a84171404d279ccb057803b65826f7546acd65630" as const;
export const STOCK_BEACON = "0xe10b6f6b275de231345c20d14ab812db62151b00" as const;

export const ASSETS: GiftAsset[] = [
  { symbol: "USDG", name: "Global Dollar", address: USDG, decimals: 6, kind: "dollar" },
  { symbol: "NVDA", name: "NVIDIA", address: "0xd0601CE157Db5bdC3162BbaC2a2C8aF5320D9EEC", decimals: 18, kind: "stock" },
  { symbol: "TSLA", name: "Tesla", address: "0x322F0929c4625eD5bAd873c95208D54E1c003b2d", decimals: 18, kind: "stock" },
  { symbol: "AAPL", name: "Apple", address: "0xaF3D76f1834A1d425780943C99Ea8A608f8a93f9", decimals: 18, kind: "stock" },
  { symbol: "AMZN", name: "Amazon", address: "0x12f190a9F9d7D37a250758b26824B97CE941bF54", decimals: 18, kind: "stock" },
  { symbol: "META", name: "Meta Platforms", address: "0xc0D6457C16Cc70d6790Dd43521C899C87ce02f35", decimals: 18, kind: "stock" },
  { symbol: "AMD", name: "AMD", address: "0x86923f96303D656E4aa86D9d42D1e57ad2023fdC", decimals: 18, kind: "stock" },
  { symbol: "MU", name: "Micron Technology", address: "0xfF080c8ce2E5feadaCa0Da81314Ae59D232d4afD", decimals: 18, kind: "stock" },
  { symbol: "CRCL", name: "Circle Internet Group", address: "0xdF0992E440dD0be65BD8439b609d6D4366bf1CB5", decimals: 18, kind: "stock" },
  { symbol: "SPCX", name: "Space Exploration Technologies", address: "0x4a0E65A3EcceC6dBe60AE065F2e7bb85Fae35eEa", decimals: 18, kind: "stock" },
  { symbol: "SPY", name: "SPDR S&P 500 ETF Trust", address: "0x117cc2133c37B721F49dE2A7a74833232B3B4C0C", decimals: 18, kind: "fund" },
  { symbol: "QQQ", name: "Invesco QQQ", address: "0xD5f3879160bc7c32ebb4dC785F8a4F505888de68", decimals: 18, kind: "fund" },
  { symbol: "GLD", name: "SPDR Gold Trust", address: "0xC9a981FEE1F9DEc688bb123ccDeCc63D0deBFC4e", decimals: 18, kind: "fund" },
  { symbol: "SGOV", name: "iShares 0-3 Month Treasury Bond", address: "0x92FD66527192E3e61d4DDd13322Aa222DE86F9B5", decimals: 18, kind: "fund" },
];

export const assetByAddress = (a: string) => ASSETS.find((x) => x.address.toLowerCase() === a.toLowerCase());
export const assetBySymbol = (s: string) => ASSETS.find((x) => x.symbol === s.toUpperCase());

/** What can happen to a gift asset outside SLEIGH's control. Shown next to every asset picker and on /method. */
export const ASSET_RISKS: string[] = [
  "USDG is an upgradeable proxy (ERC-1967) run by its issuer. The issuer can change its code, pause it or block addresses.",
  "Official stock tokens can be paused by their issuer, can block addresses and can burn from any address. Dividends and splits show as a display multiplier; the raw balance SLEIGH moves stays the same.",
  "A paused token or a blocked receiver makes a gift wait: for exchanges the gift is kept in the contract for that receiver (claimHeld); for direct sends the whole transaction reverts and nothing moves.",
];
