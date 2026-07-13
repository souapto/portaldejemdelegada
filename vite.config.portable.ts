// =============================================================================
// Configuração Vite PORTÁVEL — substituto de `vite.config.ts` fora da Lovable
// =============================================================================
// Este arquivo NÃO é usado enquanto o projeto está hospedado na Lovable.
// Ao migrar, renomeie para `vite.config.ts` e siga o MIGRATION.md.
//
// Ele reproduz manualmente o que o wrapper `@lovable.dev/vite-tanstack-config`
// fazia automaticamente: TanStack Start, TanStack Router devtools, plugin
// React, Tailwind v4, tsconfig-paths, alias @, dedupe do React/TanStack,
// injeção de env VITE_ e alias do pdf-lib para o bundle ESM.
// =============================================================================

import { defineConfig } from "vite";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import tsConfigPaths from "vite-tsconfig-paths";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";

const projectRoot = fileURLToPath(new URL(".", import.meta.url));
const pdfLibBundle = resolve(projectRoot, "node_modules/pdf-lib/dist/pdf-lib.esm.js");

export default defineConfig({
  plugins: [
    tsConfigPaths(),
    tailwindcss(),
    // TanStack Start já engloba o roteador; o entry SSR aponta para src/server.ts
    tanstackStart({
      server: { entry: "server" },
      // Alvo padrão: node-server. Para Cloudflare Workers, troque para:
      // target: "cloudflare-module",
    }),
    react(),
  ],
  resolve: {
    alias: [
      { find: "@", replacement: resolve(projectRoot, "src") },
      // Usa o bundle self-contained do pdf-lib (evita problemas de CommonJS
      // interop em runtimes serverless).
      { find: /^pdf-lib$/, replacement: pdfLibBundle },
    ],
    dedupe: ["react", "react-dom", "@tanstack/react-router", "@tanstack/react-query"],
  },
  server: {
    port: 8080,
    host: true,
  },
});

// -----------------------------------------------------------------------------
// Pacotes que você precisará instalar ao migrar (todos são open-source):
//
//   bun add -d vite @vitejs/plugin-react vite-tsconfig-paths @tailwindcss/vite
//   bun add @tanstack/react-start @tanstack/react-router @tanstack/react-query
//
// E remova o wrapper:
//   bun remove @lovable.dev/vite-tanstack-config
// -----------------------------------------------------------------------------
