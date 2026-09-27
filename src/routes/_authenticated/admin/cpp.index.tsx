import { createFileRoute, Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { ArrowRight, ShieldCheck, Siren } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/admin/cpp/")({
  head: () => ({
    meta: [
      { title: "Documentos CPP | Painel Administrativo" },
      { name: "description", content: "Gerencie os PDFs consultados pelos usuários no botão Ver CPP." },
      { property: "og:title", content: "Documentos CPP | Painel Administrativo" },
      { property: "og:description", content: "Gerencie os PDFs consultados pelos usuários no botão Ver CPP." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AdminCppHome,
});

const grupos = [
  {
    slug: "dejem",
    label: "CPP DEJEM",
    desc: "Anexe os PDFs exibidos em Ver CPP. Cada novo documento também cria um Local de Emprego DEJEM.",
    icon: ShieldCheck,
    accent: "bg-slate-700/10 text-slate-700 dark:bg-slate-400/15 dark:text-slate-300",
    bar: "bg-slate-700 dark:bg-slate-500",
  },
  {
    slug: "delegada",
    label: "CPP DELEGADA",
    desc: "Anexe os PDFs exibidos em Ver CPP. Cada novo documento também cria um Local de Emprego Delegada.",
    icon: Siren,
    accent: "bg-primary/10 text-primary",
    bar: "bg-primary",
  },
] as const;

function AdminCppHome() {
  return (
    <div className="mx-auto w-full max-w-5xl space-y-6">
      <div className="border-b border-border/60 pb-5 font-admin-body">
        <p className="admin-section-title">Documentos operacionais</p>
        <h1 className="mt-1 font-admin-display text-2xl font-bold tracking-tight sm:text-3xl">CPP</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Estes são os PDFs que o usuário consulta no botão <strong>Ver CPP</strong>. Ao criar
          um documento, o nome também entra automaticamente na lista de Local de Emprego das equipes.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {grupos.map((g, i) => (
          <motion.div
            key={g.slug}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: i * 0.05 }}
          >
            <Card className="admin-card shadow-admin-card border-border/60 h-full overflow-hidden transition-all duration-300 hover:shadow-admin-hover">
              <div className={`h-1.5 ${g.bar}`} />
              <CardHeader>
                <div className="flex items-center gap-3">
                  <div className={`rounded-xl p-3 ${g.accent}`}>
                    <g.icon className="h-6 w-6" />
                  </div>
                  <CardTitle className="font-admin-display text-lg">{g.label}</CardTitle>
                </div>
                <CardDescription>{g.desc}</CardDescription>
              </CardHeader>
              <CardContent>
                <Button asChild className="w-full">
                  <Link to="/admin/cpp/$grupo" params={{ grupo: g.slug }}>
                    Abrir <ArrowRight className="ml-1 h-4 w-4" />
                  </Link>
                </Button>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
