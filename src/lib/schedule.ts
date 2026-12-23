import { PARAMS } from "@/config/contracts";
import { XMAS_2026 } from "@/lib/sleigh";

/**
 * The default dates a new exchange gets (used by /new-exchange and the home timeline, so both always agree).
 * Delivery 25 Dec 2026 00:00 UTC with joining closing 24 h before, while that is still possible; then 1 h before; after that a
 * date the user moves: joining closes at the next full hour a day from now and delivery is a day later. Never a dead date.
 */
export function defaultSchedule(now: number): { join: number; deliver: number } {
  if (XMAS_2026 - 86400 > now + PARAMS.minJoinWindowSec + 3600) return { join: XMAS_2026 - 86400, deliver: XMAS_2026 };
  if (XMAS_2026 - 3600 > now + PARAMS.minJoinWindowSec + 600) return { join: XMAS_2026 - 3600, deliver: XMAS_2026 };
  const join = Math.ceil((now + 86400) / 3600) * 3600;
  return { join, deliver: join + 86400 };
}

export type Stage = { key: "create" | "join" | "reveal" | "deliver"; at: number; until: number | null };

/** The four stages of an exchange created at `now` with the default dates. */
export function stagesOf(now: number): Stage[] {
  const { join, deliver } = defaultSchedule(now);
  return [
    { key: "create", at: now, until: null },
    { key: "join", at: now, until: join },
    { key: "reveal", at: join, until: deliver },
    { key: "deliver", at: deliver, until: null },
  ];
}

/** "2 d 4 h", "3 h 10 min", "8 min": the time left until `t`, or null once it has passed. */
export function leftUntil(t: number, now: number): string | null {
  const s = t - now;
  if (s <= 0) return null;
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d > 0) return `${d} d ${h} h`;
  if (h > 0) return `${h} h ${m} min`;
  return `${Math.max(1, m)} min`;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "24 Dec 2026, 00:00 UTC" — always UTC, the time zone the contract deadlines are written in. */
export function utcStamp(t: number, withYear = true): string {
  const d = new Date(t * 1000);
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mm = String(d.getUTCMinutes()).padStart(2, "0");
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}${withYear ? ` ${d.getUTCFullYear()}` : ""}, ${hh}:${mm} UTC`;
}
