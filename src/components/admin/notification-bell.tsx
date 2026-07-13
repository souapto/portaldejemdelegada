import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Bell, Check, CheckCheck, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  contarNaoLidasAdmin,
  listNotificacoesAdmin,
  marcarComoLidaAdmin,
} from "@/lib/notificacoes.functions";

function fmt(v: string) {
  try {
    return new Date(v).toLocaleString("pt-BR");
  } catch {
    return v;
  }
}

export function NotificationBell() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const countFn = useServerFn(contarNaoLidasAdmin);
  const listFn = useServerFn(listNotificacoesAdmin);
  const markFn = useServerFn(marcarComoLidaAdmin);

  const count = useQuery({
    queryKey: ["notif-count"],
    queryFn: () => countFn(),
    refetchInterval: 60_000,
    staleTime: 30_000,
  });

  const list = useQuery({
    queryKey: ["notif-list"],
    queryFn: () => listFn({ data: { limit: 20 } }),
    staleTime: 30_000,
  });

  const markOne = useMutation({
    mutationFn: (id: string) => markFn({ data: { id } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["notif-count"] });
      qc.invalidateQueries({ queryKey: ["notif-list"] });
    },
  });
  const markAll = useMutation({
    mutationFn: () => markFn({ data: { todas: true } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["notif-count"] });
      qc.invalidateQueries({ queryKey: ["notif-list"] });
    },
  });

  const naoLidas = count.data?.total ?? 0;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative">
          <Bell className="h-4 w-4" />
          {naoLidas > 0 ? (
            <Badge
              variant="destructive"
              className="absolute -top-1 -right-1 h-4 min-w-4 px-1 text-[10px] leading-none grid place-items-center rounded-full"
            >
              {naoLidas > 99 ? "99+" : naoLidas}
            </Badge>
          ) : null}
          <span className="sr-only">Notificações</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between border-b px-3 py-2">
          <div>
            <p className="text-sm font-semibold">Notificações</p>
            <p className="text-xs text-muted-foreground">
              {naoLidas > 0 ? `${naoLidas} não lida${naoLidas > 1 ? "s" : ""}` : "Tudo em dia"}
            </p>
          </div>
          {naoLidas > 0 ? (
            <Button
              size="sm"
              variant="ghost"
              disabled={markAll.isPending}
              onClick={() => markAll.mutate()}
              className="h-7 text-xs"
            >
              {markAll.isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <CheckCheck className="h-3.5 w-3.5" />
              )}
              <span className="ml-1">Marcar todas</span>
            </Button>
          ) : null}
        </div>
        <ScrollArea className="h-80">
          {list.isLoading ? (
            <div className="p-6 text-center text-sm text-muted-foreground">
              <Loader2 className="inline h-4 w-4 animate-spin mr-2" /> Carregando…
            </div>
          ) : !list.data?.notificacoes.length ? (
            <div className="p-6 text-center text-sm text-muted-foreground">
              Sem notificações.
            </div>
          ) : (
            <ul className="divide-y">
              {list.data.notificacoes.map((n) => (
                <li
                  key={n.id}
                  className={`p-3 hover:bg-muted/50 transition-colors ${
                    !n.lida ? "bg-primary/5" : ""
                  }`}
                >
                  <button
                    type="button"
                    className="w-full text-left"
                    onClick={() => {
                      if (!n.lida) markOne.mutate(n.id);
                      if (n.relatorio_id) {
                        navigate({
                          to: "/admin/relatorios/$id",
                          params: { id: n.relatorio_id },
                        });
                      }
                    }}
                  >
                    <div className="flex items-start gap-2">
                      {!n.lida ? (
                        <span className="mt-1.5 h-2 w-2 rounded-full bg-primary shrink-0" />
                      ) : (
                        <Check className="h-3 w-3 mt-1 text-muted-foreground shrink-0" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium truncate">{n.titulo}</p>
                        {n.mensagem ? (
                          <p className="text-xs text-muted-foreground line-clamp-2">
                            {n.mensagem}
                          </p>
                        ) : null}
                        <p className="text-[10px] text-muted-foreground mt-0.5">
                          {fmt(n.criado_em)}
                        </p>
                      </div>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </ScrollArea>
      </PopoverContent>
    </Popover>
  );
}
