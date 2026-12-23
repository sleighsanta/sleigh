import { isAddress } from "@/config/brand";
import { PARAMS } from "@/config/contracts";
import type { GiftAsset } from "@/config/assets";
import { toUnits } from "@/lib/sleigh";

/** One line of a send manifest as typed: receiver, amount text, asset symbol. */
export type ManifestRow = { to: string; amount: string; symbol: string };

export type CheckedRow = { row: ManifestRow; asset: GiftAsset; units: bigint | null; toOk: boolean; filled: boolean; ready: boolean };

/** Checks every row the same way /send does: 0x + 40 hex, not the sender, not zero; a positive amount within the decimals. */
export function checkManifest(rows: ManifestRow[], assets: GiftAsset[], sender = "") {
  const me = sender.toLowerCase();
  const checked: CheckedRow[] = rows.map((row) => {
    const asset = assets.find((a) => a.symbol === row.symbol) ?? assets[0];
    const to = row.to.trim();
    const units = toUnits(row.amount, asset.decimals);
    const toOk = isAddress(to) && to.toLowerCase() !== me && !/^0x0{40}$/.test(to);
    const filled = Boolean(to || row.amount.trim());
    return { row, asset, units, toOk, filled, ready: toOk && units !== null };
  });
  const totals = new Map<string, { asset: GiftAsset; sum: bigint; rows: number }>();
  for (const c of checked) {
    if (!c.units) continue;
    const t = totals.get(c.asset.symbol);
    totals.set(c.asset.symbol, { asset: c.asset, sum: (t?.sum ?? 0n) + c.units, rows: (t?.rows ?? 0) + 1 });
  }
  const filled = checked.filter((c) => c.filled);
  const ready = filled.filter((c) => c.ready).length;
  return { checked, totals: [...totals.values()], filled: filled.length, ready, allReady: filled.length > 0 && ready === filled.length && filled.length <= PARAMS.maxRows };
}

/** sessionStorage key the home manifest uses to hand its rows to /send. */
export const MANIFEST_HANDOFF = "sleigh.manifest.v1";

/** Parses a handed-over manifest; anything malformed is dropped rather than trusted. */
export function parseHandoff(text: string | null, symbols: string[]): ManifestRow[] {
  if (!text) return [];
  try {
    const v: unknown = JSON.parse(text);
    if (!Array.isArray(v)) return [];
    return v
      .filter((r): r is ManifestRow => !!r && typeof r === "object" && typeof r.to === "string" && typeof r.amount === "string" && typeof r.symbol === "string")
      .filter((r) => symbols.includes(r.symbol) && (r.to.trim() || r.amount.trim()))
      .slice(0, PARAMS.maxRows)
      .map((r) => ({ to: r.to.slice(0, 64), amount: r.amount.slice(0, 40), symbol: r.symbol }));
  } catch {
    return [];
  }
}
