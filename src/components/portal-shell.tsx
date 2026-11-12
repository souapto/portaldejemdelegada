import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { ArrowLeft, LogOut, type LucideIcon } from "lucide-react";
import logo7bc from "@/assets/logo-7bc.png.asset.json";
import { useQueryClient } from "@tanstack/react-query";
import { type ReactNode, useMemo } from "react";

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { supabase } from "@/integrations/supabase/client";
import { useCurrentProfile } from "@/hooks/use-current-profile";
import { useUnidade } from "@/hooks/use-unidade";
import { clearUnidadeSlug } from "@/lib/unidade-slug";

import { useIsMobile } from "@/hooks/use-mobile";
import { NotificationBell } from "@/components/admin/notification-bell";
import { PortalBottomNav } from "@/components/portal-bottom-nav";
import { ThemeToggle } from "@/components/theme-toggle";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { BotaoFiscalizacao } from "@/components/botao-fiscalizacao";

export type NavItem = { title: string; url: string; icon: LucideIcon; description?: string };
export type NavGroup = { label: string; items: NavItem[] };

interface PortalShellProps {
  items: NavItem[];
  groupLabel: string;
  children: ReactNode;
  /** Quando informado, a barra lateral é renderizada em seções. */
  groups?: NavGroup[];
  /** Itens fixos da barra inferior no celular (padrão: `items`). */
  bottomNavItems?: NavItem[];
  /** Contadores exibidos ao lado do item (chave = url). */
  badges?: Record<string, number>;
  /** Conteúdo extra no cabeçalho (ex.: busca rápida). */
  headerExtra?: ReactNode;
  /** Lista completa de telas para título/breadcrumbs (inclui as fora do menu). */
  lookupItems?: NavItem[];
}

export function PortalShell({
  items,
  groupLabel,
  children,
  groups,
  bottomNavItems,
  badges,
  headerExtra,
  lookupItems,
}: PortalShellProps) {
  const { data } = useCurrentProfile();
  const { data: unidade } = useUnidade();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const isMobile = useIsMobile();
  
  const logoUrl = unidade?.logo_url || logo7bc.url;
  const portalTitle = unidade?.nome_portal || "Portal DEJEM/Delegada";
  const unitShort = unidade?.nome_unidade_curto || "7º BC";

  async function handleSignOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    clearUnidadeSlug();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  const nome = data?.profile?.nome || data?.user?.email || "Usuário";
  const initials = useMemo(() => {
    return nome
      .split(" ")
      .map((n) => n[0])
      .slice(0, 2)
      .join("")
      .toUpperCase();
  }, [nome]);

  const renderGroups = useMemo<NavGroup[]>(() => {
    return groups ?? [{ label: groupLabel, items }];
  }, [groups, groupLabel, items]);

  const allItems = useMemo<NavItem[]>(() => {
    return lookupItems ?? renderGroups.flatMap((g) => g.items);
  }, [lookupItems, renderGroups]);

  const itemAtivo = useMemo(() => {
    return [...allItems]
      .sort((a, b) => b.url.length - a.url.length)
      .find((i) => pathname === i.url || pathname.startsWith(i.url + "/"));
  }, [allItems, pathname]);

  const tituloPagina = itemAtivo?.title ?? portalTitle;

  return (
    <SidebarProvider defaultOpen={!isMobile}>
      <div className="min-h-screen flex w-full bg-muted/30">
        <Sidebar collapsible="icon" className="border-r-0">
          <SidebarHeader className="border-b border-sidebar-border">
            <div className="flex items-center gap-3 px-2 py-3">
              <div className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-lg bg-sidebar-accent shadow-sm">
                <img src={logoUrl} alt={unitShort} className="h-full w-full object-contain" />
              </div>
              <div className="min-w-0 group-data-[collapsible=icon]:hidden">
                <p className="truncate text-sm font-bold leading-tight text-sidebar-accent-foreground">{portalTitle}</p>
                <p className="truncate text-[10px] font-semibold uppercase text-sidebar-foreground/70">{unitShort}</p>
              </div>
            </div>
          </SidebarHeader>
          <SidebarContent>
            {renderGroups.map((group) => (
              <SidebarGroup key={group.label}>
                <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
                <SidebarGroupContent>
                  <SidebarMenu>
                    {group.items.map((item) => {
                      const active =
                        pathname === item.url || pathname.startsWith(item.url + "/");
                      const badge = badges?.[item.url] ?? 0;
                      return (
                        <SidebarMenuItem key={item.url}>
                          <SidebarMenuButton
                            asChild
                            isActive={active}
                            tooltip={item.title}
                            className="h-auto min-h-11 rounded-lg py-2 text-sidebar-foreground transition-all hover:bg-sidebar-accent hover:text-sidebar-accent-foreground data-[active=true]:bg-sidebar-primary data-[active=true]:text-sidebar-primary-foreground data-[active=true]:font-medium"
                          >
                            <Link to={item.url} className="flex items-center gap-3 px-3">
                              <item.icon className="h-5 w-5 shrink-0" />
                              <span className="min-w-0 flex-1 group-data-[collapsible=icon]:hidden">
                                <span className="block truncate text-sm font-semibold">{item.title}</span>
                                {item.description ? <span className="mt-0.5 block truncate text-[10px] font-normal opacity-70">{item.description}</span> : null}
                              </span>
                              {badge > 0 ? (
                                <Badge
                                  variant="default"
                                  className="h-5 shrink-0 px-1.5 text-[10px] tabular-nums group-data-[collapsible=icon]:hidden"
                                >
                                  {badge > 99 ? "99+" : badge}
                                </Badge>
                              ) : null}
                            </Link>
                          </SidebarMenuButton>
                        </SidebarMenuItem>
                      );
                    })}
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>
            ))}
          </SidebarContent>

          <SidebarFooter className="border-t border-sidebar-border">
            <div className="flex items-center gap-3 rounded-2xl bg-sidebar-accent/60 p-3 m-1">
              <Avatar className="h-10 w-10 shrink-0">
                <AvatarFallback className="text-xs font-bold bg-sidebar-primary text-sidebar-primary-foreground">
                  {initials || "PM"}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1 group-data-[collapsible=icon]:hidden">
                <p className="text-xs font-bold text-sidebar-accent-foreground truncate">{nome}</p>
                <p className="text-[10px] text-sidebar-foreground/70 truncate">
                  {data?.profile?.re ? `RE ${data.profile.re}` : ""}
                </p>
              </div>
            </div>
          </SidebarFooter>
        </Sidebar>

        <div className="flex-1 flex flex-col min-w-0">
          <header className="sticky top-0 z-30 flex min-h-14 items-center gap-2 border-b border-border bg-card/95 px-3 backdrop-blur sm:gap-3 sm:px-4">
            <SidebarTrigger />
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <h1 className="hidden truncate font-admin-display text-sm font-bold sm:block sm:text-base">
                {tituloPagina}
              </h1>
              <Button
                variant="ghost"
                size="sm"
                className="hidden sm:inline-flex"
                onClick={() => window.history.back()}
              >
                <ArrowLeft className="h-4 w-4 mr-1" />
                Voltar
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="sm:hidden"
                aria-label="Voltar"
                onClick={() => window.history.back()}
              >
                <ArrowLeft className="h-5 w-5" />
              </Button>
              <Breadcrumbs
                items={allItems}
                rootHref={data?.isAdmin ? "/admin" : "/app"}
                rootLabel={data?.isAdmin ? "Administração" : "Portal"}
              />
            </div>
            <BotaoFiscalizacao />
            {headerExtra}
            {data?.isAdmin ? <NotificationBell /> : null}
            <ThemeToggle />
            <Button variant="ghost" size="sm" onClick={handleSignOut}>
              <LogOut className="h-4 w-4 sm:mr-2" />
              <span className="hidden sm:inline">Sair</span>
            </Button>
          </header>
          <main className="flex-1 p-4 pb-24 sm:p-6 md:pb-6">{children}</main>
        </div>
        <PortalBottomNav items={bottomNavItems ?? items} />

      </div>
    </SidebarProvider>
  );
}
