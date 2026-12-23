/*
 * Words for the home journey and the postal marks, kept pure so they are tested (src/lib/journey.test.ts). Every number comes
 * from the chain; when there is none yet, the line says so instead of showing a number.
 */

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

/** "22 DEC 2026" in UTC, like a postmark. */
export function postDate(ms: number): string {
  const d = new Date(ms);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

export type Narration = { block: string; gifts: string };

/**
 * The two narration lines before the question.
 * block: latest block number or null while it is being read / when the chain did not answer.
 * giftsSent: the SleighGifts counter, or null when unknown; live: whether SleighGifts is deployed.
 */
export function narration(chain: string, block: number | null, live: boolean, giftsSent: number | null, failed = false): Narration {
  const b = block !== null ? `${chain}, block #${block.toLocaleString("en-US")}.` : failed ? `${chain} did not answer just now.` : `${chain}, reading the latest block…`;
  let g: string;
  if (!live) g = "The contracts are not deployed yet, so no gift has left.";
  else if (giftsSent === null) g = failed ? "The gift counter could not be read just now." : "Counting the gifts sent so far…";
  else g = giftsSent === 1 ? "1 gift sent so far." : `${giftsSent.toLocaleString("en-US")} gifts sent so far.`;
  return { block: b, gifts: g };
}

export type Lookup = { kind: "link"; fragment: string } | { kind: "exchange"; id: string } | { kind: "bad"; why: string };

/**
 * What the visitor pasted in "Look up a gift": a claim link (anything with #k= or #s=), or an exchange number / exchange URL.
 * Only the fragment of a link is kept, so the key never goes to a server.
 */
export function parseLookup(input: string): Lookup {
  const v = input.trim();
  if (!v) return { kind: "bad", why: "Paste a claim link or type an exchange number." };
  const hash = v.indexOf("#");
  if (hash >= 0) {
    const frag = v.slice(hash);
    if (/^#(?:k=0x[0-9a-fA-F]{64}|s=0x[0-9a-fA-F]{40}-0x[0-9a-fA-F]{40}-0x[0-9a-fA-F]{130})/.test(frag)) return { kind: "link", fragment: frag };
    return { kind: "bad", why: "That link is not complete: a claim link ends with #k= followed by 64 hex characters." };
  }
  const ex = /(?:^|\/exchange\/|^#)(\d{1,9})\/?$/.exec(v);
  if (ex) return { kind: "exchange", id: String(Number(ex[1])) };
  return { kind: "bad", why: "Paste a claim link (it contains #k=) or type an exchange number such as 3." };
}

/** The link the panel's Share button hands out: the page address without its # part, so a claim key can never travel. */
export function shareUrl(href: string): string {
  const u = new URL(href);
  u.hash = "";
  return u.toString();
}
