"use client";

import { useEffect, useState } from "react";
import { onSoundChange, setSound, soundOn } from "@/lib/sound";

/* Round sound button, top right. Off by default; every sound is synthesized (src/lib/sound.ts). */
export function SoundToggle() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the stored choice is only readable after mount
    setOn(soundOn());
    return onSoundChange(setOn);
  }, []);
  return (
    <button type="button" className="rv-round" aria-pressed={on} aria-label={on ? "Sound on: turn it off" : "Sound off: turn it on"} onClick={() => setSound(!on)} data-testid="sound">
      <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 8v4h3l4 3.5v-11L6 8z" fill="currentColor" />
        <path className="wave" d="M13 7.5a3.5 3.5 0 0 1 0 5M15.5 5a7 7 0 0 1 0 10" />
      </svg>
    </button>
  );
}
