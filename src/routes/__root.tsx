import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { supabase } from "@/integrations/supabase/client";
import { Toaster } from "@/components/ui/sonner";
import { RodapeSuporte, DialogoErroSuporte } from "@/components/suporte-erro";
import { CommandPalette } from "@/components/command-palette";
import { getConfiguracaoUnidade } from "@/lib/unidade.functions";
import { defaultUnidade } from "@/hooks/use-unidade";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Página não encontrada</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          A página que você procura não existe ou foi movida.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Voltar ao início
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error instanceof Error ? error : new Error(String(error)), {
      boundary: "tanstack_root_error_component",
    });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          Não foi possível carregar esta página
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Algo deu errado. Tente novamente ou volte ao início.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Tentar novamente
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Início
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  loader: async () => {
    try {
      const config = await getConfiguracaoUnidade({ data: {} });
      return { unidade: config ? { ...defaultUnidade, ...config } : defaultUnidade };
    } catch {
      return { unidade: defaultUnidade };
    }
  },
  head: ({ loaderData }) => {
    const unidade = loaderData?.unidade ?? defaultUnidade;
    return {
      meta: [
        { charSet: "utf-8" },
        { name: "viewport", content: "width=device-width, initial-scale=1, interactive-widget=resizes-content" },
        { title: unidade.nome_portal },
        { name: "description", content: unidade.descricao },
        { property: "og:title", content: unidade.nome_portal },
        { property: "og:description", content: unidade.descricao },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
      links: [
        { rel: "stylesheet", href: appCss },
        { rel: "icon", href: unidade.favicon_url || "/logo-7bc.png", type: "image/png" },
        { rel: "preconnect", href: "https://fonts.googleapis.com" },
        { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
        {
          rel: "stylesheet",
          href: "https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600;700&family=Outfit:wght@400;600;700&family=DM+Sans:wght@400;500;600;700&family=Sora:wght@500;600;700&family=Manrope:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap",
        },
      ],
    };
  },
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

const DEFAULT_BRAND_COLOR = "#3b82f6";

function brandOverrideCss(hex: string) {
  const value = hex.trim();
  if (!/^#[0-9A-Fa-f]{6}$/.test(value)) return null;
  // The default seeded color means "use the built-in institutional theme".
  if (value.toLowerCase() === DEFAULT_BRAND_COLOR) return null;

  const r = parseInt(value.slice(1, 3), 16) / 255;
  const g = parseInt(value.slice(3, 5), 16) / 255;
  const b = parseInt(value.slice(5, 7), 16) / 255;
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  const luminance = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  const foreground = luminance > 0.45 ? "oklch(0.16 0.03 260)" : "oklch(0.985 0.005 250)";

  return `
    :root, .dark {
      --primary: ${value};
      --primary-foreground: ${foreground};
      --primary-glow: color-mix(in oklab, ${value} 72%, white);
      --ring: ${value};
      --sidebar-primary: ${value};
      --sidebar-primary-foreground: ${foreground};
      --gradient-primary: linear-gradient(135deg, color-mix(in oklab, ${value} 82%, black) 0%, ${value} 55%, color-mix(in oklab, ${value} 70%, white) 100%);
    }
  `;
}

function RootShell({ children }: { children: ReactNode }) {
  const loaderData = Route.useLoaderData();
  const unidade = loaderData?.unidade ?? defaultUnidade;
  const brandCss = brandOverrideCss(unidade.cor_principal || DEFAULT_BRAND_COLOR);

  return (
    <html lang="pt-BR">
      <head>
        <HeadContent />
        {brandCss ? <style>{brandCss}</style> : null}
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}


function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
      router.invalidate();
      if (event !== "SIGNED_OUT") queryClient.invalidateQueries();
    });
    return () => data.subscription.unsubscribe();
  }, [router, queryClient]);

  return (
    <QueryClientProvider client={queryClient}>
      <div className="flex min-h-screen flex-col"><div className="flex-1"><Outlet /></div><RodapeSuporte /></div>
      <DialogoErroSuporte />
      <CommandPalette />
      <Toaster richColors position="top-right" />
    </QueryClientProvider>
  );
}
