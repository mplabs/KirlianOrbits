import { defineConfig, type Plugin } from "vite";

// The page itself is the pygbag-generated index.html, staged into this folder by
// `npm run build:py`. Vite:
//   * processes the `<script type="module" src="/src/main.ts">` it contains
//     (HMR in dev, hashed bundle in build),
//   * copies public/ verbatim (the .apk / .tar.gz / favicon.png).
// base: "./" keeps every URL relative so it deploys under a GitHub Pages subpath.

const COI_HEADERS = {
  "Cross-Origin-Opener-Policy": "same-origin",
  // "credentialless" (not "require-corp") so the cross-origin pygbag CDN — which
  // does not send CORP headers — can still load its no-cors subresources
  // (cpython main.js, empty.ogg, xterm.css) while the page stays cross-origin
  // isolated so SharedArrayBuffer is available.
  "Cross-Origin-Embedder-Policy": "credentialless",
};

const MARKER = "<!--PYGBAG_LOADER_SLOT-->";
const LOADER_RE = /<script\b[^>]*\bid=["']?site["']?[^>]*>[\s\S]*?<\/script>/i;

// The pygbag loader is a `<script type="module" id="site">` whose *inline body*
// is Python (it bootstraps the WASM runtime and unpacks the .apk). Vite/rolldown
// tries to parse that body as JavaScript and fails. We lift the loader out before
// Vite parses the HTML and splice it back untouched afterwards, so Vite never
// looks at it but it still ships verbatim in the final page.
function pygbagLoader(): Plugin[] {
  let loader = "";
  return [
    {
      name: "pygbag-loader:extract",
      enforce: "pre",
      transformIndexHtml: {
        order: "pre",
        handler(html) {
          const m = html.match(LOADER_RE);
          if (!m) return html;
          loader = m[0];
          return html.replace(m[0], MARKER);
        },
      },
    },
    {
      name: "pygbag-loader:restore",
      enforce: "post",
      transformIndexHtml: {
        order: "post",
        handler(html) {
          return loader ? html.replace(MARKER, loader) : html;
        },
      },
    },
  ];
}

export default defineConfig({
  base: "./",
  plugins: [pygbagLoader()],
  // pygbag's runtime uses SharedArrayBuffer (audio/worker backend), which the
  // browser only exposes when the page is "cross-origin isolated". Without these
  // headers the backend handshake spins forever and main.py never starts.
  // (This is the same config pygbag runs under on itch.io; its CDN serves the
  // matching CORP/CORS headers.)
  server: { headers: COI_HEADERS },
  preview: { headers: COI_HEADERS },
  build: {
    outDir: "dist",
    emptyOutDir: true,
  },
});
