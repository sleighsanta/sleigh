"use client";

import { storageKey } from "@/config/storage";
import { CHAIN } from "@/config/brand";

/*
 * Local copies kept in this browser only (never sent anywhere): exchange secrets, invite keys of exchanges you created, and
 * claim links you made. Blocked storage simply reads as empty.
 */
const get = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const set = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v);
  } catch {
    // private mode: the signature path still recovers the secret
  }
};

const secretKey = (contract: string, id: bigint, member: string) => storageKey("secret", String(CHAIN.id), contract.toLowerCase(), id.toString(), member.toLowerCase());
export const loadSecret = (contract: string, id: bigint, member: string) => get(secretKey(contract, id, member));
export const saveSecret = (contract: string, id: bigint, member: string, secret: string) => set(secretKey(contract, id, member), secret);

const inviteKey = (contract: string, id: bigint) => storageKey("invite", String(CHAIN.id), contract.toLowerCase(), id.toString());
export const loadInvite = (contract: string, id: bigint) => get(inviteKey(contract, id));
export const saveInvite = (contract: string, id: bigint, pk: string) => set(inviteKey(contract, id), pk);

export type SavedLink = { key: string; pk: string; token: string; amount: string; expiry: number; made: number };
const linksKey = (contract: string, owner: string) => storageKey("links", String(CHAIN.id), contract.toLowerCase(), owner.toLowerCase());
export function loadLinks(contract: string, owner: string): SavedLink[] {
  try {
    const v = JSON.parse(get(linksKey(contract, owner)) ?? "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}
export function saveLinks(contract: string, owner: string, links: SavedLink[]) {
  set(linksKey(contract, owner), JSON.stringify(links.slice(-200)));
}
