import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, BookOpen, ExternalLink, Info, AlertTriangle } from "lucide-react";
import { motion } from "framer-motion";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  TUTORIAL_SECTIONS,
  TUTORIAL_LAST_UPDATED,
} from "@/lib/admin-tutorial-content";

export const Route = createFileRoute("/_authenticated/admin/tutorial")({
  head: () => ({
    meta: [
      { title: "Tutorial do Painel — Portal DEJEM/Delegada" },
      {
        name: "description",
        content:
          "Guia rápido de todas as funções do painel administrativo do Portal DEJEM/Delegada.",
      },
    ],
  }),
  component: AdminTutorialPage,
});

function AdminTutorialPage() {
  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 px-1 sm:px-0">
      {/* Cabeçalho */}
      <div className="flex items-center gap-3">
        <Button asChild variant="ghost" size="sm">
          <Link to="/admin">
            <ArrowLeft className="h-4 w-4" />
            <span className="ml-1">Voltar</span>
          </Link>
        </Button>
      </div>

      <motion.div
        initial={{ opacity: 0, y: -6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
      >
        <Card
          className="relative overflow-hidden border-transparent text-primary-foreground shadow-admin-card"
          style={{ background: "var(--gradient-hero)" }}
        >
          <div
            aria-hidden
            className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full opacity-30 blur-3xl"
            style={{ background: "var(--primary-glow)" }}
          />
          <CardHeader className="relative">
            <div className="inline-flex w-fit items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.1em] backdrop-blur-sm">
              <BookOpen className="h-3.5 w-3.5" /> Tutorial
            </div>
            <CardTitle className="mt-3 font-admin-display text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
              Como usar o painel administrativo
            </CardTitle>
            <CardDescription className="text-white/85">
              Um guia rápido, em linguagem simples, sobre o que cada função do painel faz
              e o fluxo geral do sistema. Ideal para quem está entrando agora.
            </CardDescription>
          </CardHeader>
        </Card>
      </motion.div>

      {/* Aviso de manutenção */}
      <Alert>
        <Info className="h-4 w-4" />
        <AlertDescription>
          Este tutorial é atualizado sempre que novas funcionalidades são adicionadas
          ao painel. Última atualização: <strong>{TUTORIAL_LAST_UPDATED}</strong>.
        </AlertDescription>
      </Alert>

      {/* Seções do tutorial */}
      <Card className="admin-card shadow-admin-card">
        <CardHeader>
          <CardTitle className="font-admin-display text-base sm:text-lg">
            Funções do painel
          </CardTitle>
          <CardDescription>
            Clique em cada item para expandir os detalhes.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Accordion type="multiple" className="w-full">
            {TUTORIAL_SECTIONS.map((section, index) => {
              const Icon = section.icon;
              return (
                <AccordionItem key={section.id} value={section.id}>
                  <AccordionTrigger className="hover:no-underline">
                    <div className="flex min-w-0 flex-1 items-center gap-3 text-left">
                      <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-semibold sm:text-base">
                          {index + 1}. {section.title}
                        </div>
                        <div className="mt-0.5 truncate text-xs text-muted-foreground">
                          {section.summary}
                        </div>
                      </div>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent>
                    <div className="space-y-4 pl-12 pt-2">
                      <p className="text-sm text-muted-foreground">
                        {section.summary}
                      </p>

                      <div>
                        <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                          Como usar
                        </div>
                        <ol className="list-decimal space-y-2 pl-5 text-sm">
                          {section.steps.map((step, i) => (
                            <li key={i} className="leading-relaxed">
                              {step}
                            </li>
                          ))}
                        </ol>
                      </div>

                      {section.warnings?.length ? (
                        <div className="space-y-2">
                          {section.warnings.map((w, i) => (
                            <Alert key={i} variant="default" className="border-amber-500/40 bg-amber-500/5">
                              <AlertTriangle className="h-4 w-4 text-amber-600" />
                              <AlertDescription className="text-sm">{w}</AlertDescription>
                            </Alert>
                          ))}
                        </div>
                      ) : null}

                      {section.relatedRoute ? (
                        <Button asChild size="sm" variant="outline">
                          <Link to={section.relatedRoute}>
                            Ir para esta função
                            <ExternalLink className="ml-1 h-3.5 w-3.5" />
                          </Link>
                        </Button>
                      ) : null}
                    </div>
                  </AccordionContent>
                </AccordionItem>
              );
            })}
          </Accordion>
        </CardContent>
      </Card>

      {/* Rodapé */}
      <p className="text-center text-xs text-muted-foreground">
        Se algo estiver desatualizado ou faltando, avise a equipe técnica para
        atualizar o arquivo <code className="rounded bg-muted px-1 py-0.5 text-[11px]">admin-tutorial-content.ts</code>.
      </p>
    </div>
  );
}
