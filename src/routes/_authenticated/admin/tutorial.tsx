import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, BookOpen, Download, ExternalLink, Info, AlertTriangle } from "lucide-react";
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
      { title: "Tutoriais | Portal DEJEM e Delegada" },
      { name: "description", content: "Guia rápido de todas as funções do painel administrativo." },
      { property: "og:title", content: "Tutoriais | Portal DEJEM e Delegada" },
      { property: "og:description", content: "Guia atualizado das funções do painel administrativo." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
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
        <Card className="relative overflow-hidden border-primary/30 bg-primary text-primary-foreground shadow-admin-card">
          <CardHeader className="relative">
            <div className="inline-flex w-fit items-center gap-2 rounded-md bg-primary-foreground/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.1em]">
              <BookOpen className="h-3.5 w-3.5" /> Tutorial
            </div>
            <CardTitle className="mt-3 font-admin-display text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
              Como usar o painel administrativo
            </CardTitle>
            <CardDescription className="text-primary-foreground/85">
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
      <div className="grid gap-4 sm:grid-cols-2">
        {[
          { t: "Tutorial 1 — Uso do sistema pelo policial", d: "Passo a passo com imagens das telas do formulário, do acesso ao envio do relatório. Dados fictícios.", href: "/downloads/tutorial-usuario.pdf", nome: "Tutorial-1-Usuario.pdf" },
          { t: "Tutorial 2 — Opções do painel do administrador", d: "Como usar cada opção do painel: relatórios, escalas, unidades, cadastros e administradores.", href: "/downloads/tutorial-administrador.pdf", nome: "Tutorial-2-Administrador.pdf" },
        ].map((x) => (
          <Card key={x.href} className="admin-card shadow-admin-card">
            <CardHeader>
              <CardTitle className="font-admin-display text-base">{x.t}</CardTitle>
              <CardDescription>{x.d}</CardDescription>
            </CardHeader>
            <CardContent>
              <Button asChild className="w-full"><a href={x.href} download={x.nome}><Download className="size-4" />Baixar PDF</a></Button>
            </CardContent>
          </Card>
        ))}
      </div>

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
        <CardContent className="px-3 sm:px-6">
          <Accordion type="multiple" className="w-full">
            {TUTORIAL_SECTIONS.map((section, index) => {
              const Icon = section.icon;
              return (
                <AccordionItem key={section.id} value={section.id}>
                   <AccordionTrigger className="items-start py-4 hover:no-underline">
                    <div className="flex min-w-0 flex-1 items-center gap-3 text-left">
                      <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="break-words pr-2 text-sm font-semibold leading-snug sm:text-base">
                          {index + 1}. {section.title}
                        </div>
                        <div className="mt-1 line-clamp-2 break-words pr-2 text-xs leading-relaxed text-muted-foreground sm:line-clamp-none">
                          {section.summary}
                        </div>
                      </div>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent>
                    <div className="space-y-4 pl-1 pt-2 sm:pl-12">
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

      <p className="text-center text-xs text-muted-foreground">
        Este guia acompanha as funções disponíveis na plataforma.
      </p>
    </div>
  );
}
