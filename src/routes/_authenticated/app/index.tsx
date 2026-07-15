import { createFileRoute, Link } from "@tanstack/react-router";
import { FilePlus2, FileText, QrCode, ArrowRight } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { useCurrentProfile } from "@/hooks/use-current-profile";

export const Route = createFileRoute("/_authenticated/app/")({
  ssr: false,
  component: AppHome,
});

const actions = [
  {
    to: "/novo-relatorio",
    title: "Novo relatório",
    desc: "Preencha o relatório de DEJEM ou Delegada em passos guiados.",
    icon: FilePlus2,
    tone: "from-primary/15 to-primary/5 text-primary",
  },
  {
    to: "/app/meus-relatorios",
    title: "Meus relatórios",
    desc: "Consulte, baixe e reimprima relatórios que você já enviou.",
    icon: FileText,
    tone: "from-success/15 to-success/5 text-success",
  },
  {
    to: "/app/consultar",
    title: "Consultar por protocolo",
    desc: "Localize um relatório específico usando o número do protocolo.",
    icon: QrCode,
    tone: "from-warning/15 to-warning/5 text-warning",
  },
] as const;

function AppHome() {
  const { data } = useCurrentProfile();
  const nome = data?.profile?.nome?.split(" ")[0] || "policial";

  return (
    <div className="space-y-8">
      <header>
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
          Olá, {nome}.
        </h1>
        <p className="mt-2 text-muted-foreground">
          O que você deseja fazer agora?
        </p>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {actions.map((a) => (
          <Link key={a.to} to={a.to} className="group">
            <Card className="h-full transition-all hover:-translate-y-0.5 hover:shadow-lg border-border/60">
              <CardContent className="p-6 space-y-4">
                <div
                  className={`grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br ${a.tone}`}
                >
                  <a.icon className="h-7 w-7" />
                </div>
                <div>
                  <h2 className="font-display text-xl font-semibold">{a.title}</h2>
                  <p className="mt-1 text-sm text-muted-foreground">{a.desc}</p>
                </div>
                <div className="flex items-center gap-1 text-sm font-medium text-primary opacity-0 transition-opacity group-hover:opacity-100">
                  Abrir <ArrowRight className="h-4 w-4" />
                </div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
