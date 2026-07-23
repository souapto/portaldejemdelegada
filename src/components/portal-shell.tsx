import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { ArrowLeft, LogOut, type LucideIcon } from "lucide-react";
import logo7bc from "@/assets/logo-7bc.png.asset.json";
import { useQueryClient } from "@tanstack/react-query";
import type { ReactNode } from "react";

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
import { NotificationBell } from "@/components/admin/notification-bell";
import { PortalBottomNav } from "@/components/portal-bottom-nav";
import { ThemeToggle } from "@/components/theme-toggle";
import { Breadcrumbs } from "@/components/breadcrumbs";

export type NavItem = { title: string; url: string; icon: LucideIcon };

interface PortalShellProps {
  items: NavItem[];
  groupLabel: string;
  children: ReactNode;
}

export function PortalShell({ items, groupLabel, children }: PortalShellProps) {
  const { data } = useCurrentProfile();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  async function handleSignOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  const nome = data?.profile?.nome || data?.user?.email || "Usuário";
  const initials = nome
    .split(" ")
    .map((n) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <SidebarProvider defaultOpen={false}>
      <div className="min-h-screen flex w-full bg-muted/30">
        <Sidebar collapsible="icon">
          <SidebarHeader className="border-b">
            <div className="flex items-center gap-2 px-2 py-2">
              <div className="h-9 w-9 shrink-0 rounded-lg overflow-hidden bg-background grid place-items-center">
                <img src={logo7bc.url} alt="7º BC" className="h-full w-full object-contain" />
              </div>
              <div className="min-w-0 group-data-[collapsible=icon]:hidden">
                <p className="text-sm font-semibold leading-tight truncate">Portal DEJEM</p>
                <p className="text-xs text-muted-foreground truncate">Delegada</p>
              </div>
            </div>
          </SidebarHeader>
          <SidebarContent>
            <SidebarGroup>
              <SidebarGroupLabel>{groupLabel}</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {items.map((item) => {
                    const active =
                      pathname === item.url || pathname.startsWith(item.url + "/");
                    return (
                      <SidebarMenuItem key={item.url}>
                        <SidebarMenuButton asChild isActive={active} tooltip={item.title}>
                          <Link to={item.url} className="flex items-center gap-2">
                            <item.icon className="h-4 w-4" />
                            <span>{item.title}</span>
                          </Link>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    );
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
            <SidebarGroup>
              <SidebarGroupLabel>Navegação</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  <SidebarMenuItem>
                    <SidebarMenuButton asChild tooltip="Voltar">
                      <button
                        type="button"
                        onClick={() => window.history.back()}
                        className="flex w-full items-center gap-2"
                      >
                        <ArrowLeft className="h-4 w-4" />
                        <span>Voltar</span>
                      </button>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </SidebarContent>
          <SidebarFooter className="border-t">
            <div className="flex items-center gap-2 p-2">
              <Avatar className="h-8 w-8 shrink-0">
                <AvatarFallback className="text-xs bg-primary text-primary-foreground">
                  {initials || "PM"}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1 group-data-[collapsible=icon]:hidden">
                <p className="text-xs font-medium truncate">{nome}</p>
                <p className="text-[10px] text-muted-foreground truncate">
                  {data?.profile?.re ? `RE ${data.profile.re}` : ""}
                </p>
              </div>
            </div>
          </SidebarFooter>
        </Sidebar>

        <div className="flex-1 flex flex-col min-w-0">
          <header className="sticky top-0 z-30 h-14 flex items-center gap-3 border-b border-border/70 glass-panel px-3 sm:px-4">
            <SidebarTrigger />
            <Button
              variant="ghost"
              size="icon"
              className="md:hidden"
              aria-label="Voltar"
              onClick={() => window.history.back()}
            >
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <h1 className="truncate font-display text-sm font-semibold sm:text-base tracking-tight">
                Portal <span className="text-gradient">DEJEM/Delegada</span>
              </h1>
              {data?.isAdmin ? (
                <Badge variant="secondary" className="hidden sm:inline-flex">
                  Administrador
                </Badge>
              ) : (
                <Badge variant="outline" className="hidden sm:inline-flex">
                  Policial
                </Badge>
              )}
              <Breadcrumbs
                items={items}
                rootHref={data?.isAdmin ? "/admin" : "/app"}
                rootLabel={data?.isAdmin ? "Administração" : "Portal"}
              />
            </div>
            {data?.isAdmin ? <NotificationBell /> : null}
            <ThemeToggle />
            <Button variant="ghost" size="sm" onClick={handleSignOut}>
              <LogOut className="h-4 w-4 sm:mr-2" />
              <span className="hidden sm:inline">Sair</span>
            </Button>
          </header>
          <main className="flex-1 p-4 pb-24 sm:p-6 md:pb-6">{children}</main>
        </div>
        <PortalBottomNav items={items} />
      </div>
    </SidebarProvider>
  );
}
