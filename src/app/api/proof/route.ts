import { allowPublic, tooMany } from "@/lib/guard";
import { getStore } from "@/lib/server/store";
import { ok } from "@/lib/server/respond";
import { proofCached } from "@/lib/server/proof";

export const dynamic = "force-dynamic";
export const maxDuration = 15;

/* GET /api/proof: contracts, constructor values, build hashes, live counters, powers and limits, as JSON. Rate limited; the
 * chain is read at most once per 30 s (src/lib/server/proof.ts). */
export async function GET(request: Request) {
  if (!(await allowPublic(getStore(), request, "proof", 30, 600))) return tooMany();
  return ok(await proofCached(), 30);
}
