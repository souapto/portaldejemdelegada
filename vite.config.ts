// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const pdfLibBundle = resolve(
  fileURLToPath(new URL(".", import.meta.url)),
  "node_modules/pdf-lib/dist/pdf-lib.esm.js",
);

const path2dPolyfill = resolve(
  fileURLToPath(new URL(".", import.meta.url)),
  "node_modules/path2d-polyfill/dist/path2d-polyfill.min.js",
);

export default defineConfig({
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
  vite: {
    resolve: {
      alias: [
        // Use pdf-lib's self-contained ESM bundle so the Worker runtime does not
        // trip over the package's tslib CommonJS interop during PDF preview.
        { find: /^pdf-lib$/, replacement: pdfLibBundle },
        // path2d-polyfill (dep of pdfjs-dist) only exports under the `browser`
        // condition, which Rolldown does not resolve for the Cloudflare worker
        // SSR build. Point directly at the built file so resolution works in
        // every environment; the module is loaded only inside a client-only
        // dynamic import, so shipping it to SSR has no runtime effect.
        { find: /^path2d-polyfill$/, replacement: path2dPolyfill },
        // pdfjs-dist references the optional Node `canvas` package for
        // server-side rendering; we never use that code path, so stub it to
        // avoid Rolldown resolution failures in the Worker SSR build.
        { find: /^canvas$/, replacement: fileURLToPath(new URL("./src/lib/empty-module.ts", import.meta.url)) },
      ],
    },
    build: {
      // Compatibilidade com iPhones/iPads mais antigos (iOS 13/14) que não suportam
      // sintaxe ES2022 (class fields privados, static blocks, etc.). Sem isso,
      // o Safari antigo falha ao parsear os bundles e exibe "Não foi possível
      // carregar esta página" antes mesmo do React inicializar.
      target: ["es2019", "safari13", "chrome87", "firefox78", "edge88"],
      cssTarget: ["safari13", "chrome87", "firefox78", "edge88"],
    },
  },
});
