import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import {
  FileStack,
  FilePlus2,
  FileText,
  Home,
  QrCode,
  BarChart3,
  Users,
  FolderTree,
  Layers,
  ShieldCheck,
} from "lucide-react";
import { useCurrentProfile } from "@/hooks/use-current-profile";

type Cmd = {
  label: string;
  hint?: string;
  to: string;
  icon: React.ComponentType<{ className?: string }>;
};

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const { data } = useCurrentProfile();
  const isAdmin = data?.isAdmin ?? false;
  const signed = !!data?.user;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.key === "k" || e.key === "K") && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (!signed) return null;

  const go = (to: string) => {
    setOpen(false);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    navigate({ to } as any);
  };

  const userCmds: Cmd[] = [
    { label: "Início do portal", to: "/app", icon: Home },
    { label: "Novo relatório", hint: "criar", to: "/novo-relatorio", icon: FilePlus2 },
    { label: "Meus relatórios", to: "/app/meus-relatorios", icon: FileText },
    { label: "Consultar por protocolo", to: "/app/consultar", icon: QrCode },
  ];

  const adminCmds: Cmd[] = [
    { label: "Painel administrativo", to: "/admin", icon: Home },
    { label: "Relatórios recebidos", to: "/admin/relatorios", icon: FileStack },
    { label: "Escalas", to: "/admin/escalas", icon: Layers },
    { label: "Grupos de escalas", to: "/admin/escala-grupos", icon: FolderTree },
    { label: "Subtipos DEJEM", to: "/admin/dejem-subtipos", icon: ShieldCheck },
    { label: "Usuários", to: "/admin/usuarios", icon: Users },
    { label: "Estatísticas", to: "/admin/estatisticas", icon: BarChart3 },
  ];

  return (
    <CommandDialog open={open} onOpenChange={setOpen}>
      <CommandInput placeholder="Digite um comando ou página…  (⌘K)" />
      <CommandList>
        <CommandEmpty>Nada encontrado.</CommandEmpty>
        {isAdmin && (
          <>
            <CommandGroup heading="Administração">
              {adminCmds.map((c) => (
                <CommandItem key={c.to} onSelect={() => go(c.to)}>
                  <c.icon className="mr-2 h-4 w-4" />
                  {c.label}
                </CommandItem>
              ))}
            </CommandGroup>
            <CommandSeparator />
          </>
        )}
        <CommandGroup heading="Portal do usuário">
          {userCmds.map((c) => (
            <CommandItem key={c.to} onSelect={() => go(c.to)}>
              <c.icon className="mr-2 h-4 w-4" />
              {c.label}
              {c.hint && (
                <span className="ml-auto text-xs text-muted-foreground">{c.hint}</span>
              )}
            </CommandItem>
          ))}
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
