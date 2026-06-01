/**
 * Vite entry for the spike.
 *
 * This module is loaded by the pygbag-generated index.html *before* the WASM
 * runtime boots, so window.KirlianAudio exists by the time Python calls it.
 * It also renders a tiny DOM overlay to prove the TS/Vite layer is alive and
 * independent of the pygame canvas.
 */
import { installBridge } from "./bridge";

const api = installBridge();

const overlay = document.createElement("div");
overlay.id = "ko-overlay";
overlay.style.cssText = [
  "position:fixed",
  "top:8px",
  "left:8px",
  "z-index:1000000",
  "font:12px/1.5 ui-monospace,monospace",
  "color:#50fa7b",
  "background:rgba(10,11,16,.65)",
  "padding:6px 10px",
  "border:1px solid #2d3041",
  "border-radius:6px",
  "pointer-events:none",
  "white-space:pre",
].join(";");
document.body.appendChild(overlay);

window.setInterval(() => {
  overlay.textContent = [
    "Vite + TS shell ✓",
    api.status,
    `heartbeat ${api.heartbeat}`,
    `notes ${api.playedCount}`,
    `last ${api.lastNote}`,
  ].join("  ·  ");
}, 250);

console.log("[KirlianOrbits] Vite shell + Web Audio bridge installed");
