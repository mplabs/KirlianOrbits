# Kirlian Orbits — Web port: Phase 0 spike

This folder is a **de-risking spike**, not the real port. It proves the one
uncommon, load-bearing seam the full web port depends on:

> **pygbag (CPython + pygame-ce in WebAssembly)** rendering into a `<canvas>`,
> hosted by a **Vite + TypeScript** page, calling a **Web Audio** synth through a
> `window`-level bridge — and reading values back from JS into Python.

If this runs in your browser and you hear beeps while the on-screen counters
round-trip between Python and JS, the architecture in the porting plan is sound.

## Architecture

```
┌──────────────────────────────────────────────────────────┐
│  Vite + TypeScript  — the "Web APIs shell"                │
│   src/audio/synth.ts  Web Audio voice                     │
│   src/bridge.ts       window.KirlianAudio  (noteOn, …)    │
│   src/main.ts         installs the bridge + a DOM overlay │
└───────────────▲───────────────────────────┬──────────────┘
  platform.window │ (Python → JS)   poll fields │ (JS → Python)
┌───────────────┴───────────────────────────▼──────────────┐
│  pygbag WASM core  —  spike/main.py (async pygame loop)   │
│   renders into <canvas>; calls KirlianAudio.noteOn(...)   │
└──────────────────────────────────────────────────────────┘
```

`korbits.tmpl` is the authentic pygbag 0.9.x page template with one line added —
`<script type="module" src="/src/main.ts">` — so the shell loads before the WASM
boots. `pygbag --build` fills in the runtime CDN, Python version, canvas size,
etc., and emits `index.html` (staged here as the Vite entry).

## Run it

```bash
cd web
npm install
npm run dev          # then open the printed URL in Chrome/Edge
```

Click the page (a user gesture is required for audio *and* by pygbag) — you should
hear a note every couple seconds and see the counters move. The first load pulls
the CPython+pygame WASM runtime from the pygbag CDN, so give it a few seconds.

> **Browser support:** the built-in synth uses the Web Audio API (works
> everywhere). The full port's optional MIDI output will use the Web MIDI API,
> which is Chromium-only — so develop/test the spike in **Chrome or Edge**.

## Rebuild the Python core

`index.html`, `public/spike.apk` and `public/spike.tar.gz` are generated from
`spike/main.py`. They are committed so the spike runs without a Python toolchain;
regenerate them after editing `spike/main.py`:

```bash
pip install pygbag
cd web
npm run build:py     # runs pygbag with korbits.tmpl, then stages the output
```

## Production build

```bash
npm run build        # tsc --noEmit && vite build  ->  dist/
npm run preview      # serve dist/ locally
```

`dist/` is a static site (relative `base`). A small Vite plugin in
`vite.config.ts` lifts the pygbag loader (a `<script>` whose body is Python) out
of the HTML before Vite parses it and splices it back verbatim — otherwise Vite
tries to parse the embedded Python as JavaScript and fails.

### Cross-origin isolation (required)

pygbag's runtime uses `SharedArrayBuffer` (its audio/worker backend), which the
browser only exposes when the page is **cross-origin isolated**. The Vite `dev`
and `preview` servers set the needed headers automatically:

```
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: credentialless
```

`credentialless` (rather than `require-corp`) is deliberate: the pygbag CDN
serves its runtime without `Cross-Origin-Resource-Policy` headers, so
`require-corp` would *block* the CPython interpreter (`main.js`). `credentialless`
keeps the page isolated (so `SharedArrayBuffer` works) while still allowing those
no-cors cross-origin resources to load.

Without isolation, the runtime hangs on its backend handshake and `main.py` never
starts (symptom: a `sayHelloToBackendManager` loop in the console, no animation,
no sound). **GitHub Pages can't set response headers**, so deploying the full
port there will need the `coi-serviceworker.js` shim (a tiny service worker that
re-serves the page with these headers) — noted for the deploy phase.

## What is and isn't verified here

Verified in CI/sandbox (no browser needed):

- pygbag packages `spike/main.py` offline into `.apk` / `.tar.gz`
- pygbag renders a correct `index.html` from `korbits.tmpl`
- `tsc --noEmit` passes (strict) and `vite build` emits a clean `dist/`
- both `vite build` and `vite dev` preserve the pygbag loader **and** wire in the
  TypeScript shell

Needs a real browser (one manual step — `npm run dev`): the actual WASM boot and
the live Python↔JS↔Web-Audio round-trip. The sandbox this was built in blocks the
pygbag runtime host (`pygame-web.github.io`), so end-to-end boot can only be
confirmed on your machine, where that host is reachable.

## Files

| Path | Role |
|---|---|
| `../spike/main.py` | async pygame app exercising both bridge directions |
| `src/audio/synth.ts` | minimal Web Audio voice |
| `src/bridge.ts` | defines `window.KirlianAudio` |
| `src/main.ts` | Vite entry: installs bridge + DOM overlay |
| `korbits.tmpl` | pygbag page template + the shell `<script>` |
| `vite.config.ts` | `base`, plugin that protects the pygbag loader |
| `stage.mjs` | copies pygbag output into the Vite project |
