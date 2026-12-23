"use client";

/*
 * Sound, off by default. Every sound is synthesized with WebAudio on the spot (no audio files): a soft bell for Enter, a short
 * tick per typed letter, a paper thump when the stamp lands. The choice is kept in localStorage.
 */

const KEY = "sleigh:sound";
let ctx: AudioContext | null = null;
const listeners = new Set<(on: boolean) => void>();

export function soundOn(): boolean {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

export function setSound(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? "1" : "0");
  } catch {
    /* private mode: stays off next time */
  }
  listeners.forEach((f) => f(on));
  if (on) bell();
}

export function onSoundChange(f: (on: boolean) => void) {
  listeners.add(f);
  return () => {
    listeners.delete(f);
  };
}

function audio(): AudioContext | null {
  if (typeof window === "undefined" || !soundOn()) return null;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  ctx ??= new AC();
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

function tone(freq: number, at: number, dur: number, gain: number, type: OscillatorType = "sine") {
  const a = audio();
  if (!a) return;
  const t = a.currentTime + at;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + dur + 0.05);
}

/** A small sleigh bell: three bright partials, twice. */
export function bell() {
  for (const [at, f] of [
    [0, 1568],
    [0.12, 2093],
  ] as const) {
    tone(f, at, 0.9, 0.05);
    tone(f * 2.76, at, 0.4, 0.015);
    tone(f * 5.4, at, 0.2, 0.008);
  }
}

/** One typed letter. */
export function tick() {
  tone(1800 + Math.random() * 600, 0, 0.03, 0.02, "square");
}

/** The stamp landing on the card. */
export function thump() {
  tone(110, 0, 0.18, 0.12, "triangle");
  tone(70, 0.01, 0.25, 0.08, "sine");
}
