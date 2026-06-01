/**
 * The JS side of the Python <-> JS seam.
 *
 * pygbag's Python calls `platform.window.KirlianAudio.noteOn(...)`; Python also
 * reads back the plain-number/string fields below by polling. Keeping the
 * surface a flat object of primitives makes the pyodide<->JS marshalling
 * trivial (no proxies to keep alive on the Python side).
 */
import { Synth } from "./audio/synth";

export interface KirlianAudio {
  /** Python -> JS: play a note now, auto-release after gateSec. */
  noteOn(midi: number, velocity?: number, channel?: number, gateSec?: number): void;
  /** Stop everything (stub in the spike). */
  panic(): void;

  // JS -> Python: polled each frame from main.py.
  heartbeat: number;
  playedCount: number;
  lastNote: number;
  status: string;
}

declare global {
  interface Window {
    KirlianAudio: KirlianAudio;
  }
}

export function installBridge(): KirlianAudio {
  const synth = new Synth();

  const api: KirlianAudio = {
    heartbeat: 0,
    playedCount: 0,
    lastNote: 0,
    status: "Web Audio synth ready",

    noteOn(midi, velocity = 100, channel = 0, gateSec = 0.3) {
      synth.resume();
      synth.noteOn(midi, velocity, channel, gateSec);
      api.lastNote = midi;
      api.playedCount += 1;
    },

    panic() {
      /* spike: nothing long-lived is scheduled */
    },
  };

  window.KirlianAudio = api;

  // JS -> Python heartbeat: proves the reverse direction independently of audio.
  window.setInterval(() => {
    api.heartbeat += 1;
    api.status = `Web Audio synth ${synth.state}`;
  }, 1000);

  // Resume audio on the first user gesture (autoplay policy).
  window.addEventListener("pointerdown", () => synth.resume());

  return api;
}
