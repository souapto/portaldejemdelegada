import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { ArrowLeft, Building2, Image, Loader2, Palette, Save, Upload } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { useUnidade } from "@/hooks/use-unidade";
import { prepararImagemDataUrl } from "@/lib/imagem-dataurl";
import { useQuery } from "@tanstack/react-query";
import {
  getMinhaUnidade,
  updateConfiguracaoUnidade,
  uploadArquivoUnidade,
} from "@/lib/unidade.functions";

const schema = z.object({
  nome_portal: z.string().trim().min(1, "Obrigatório").max(120),
  nome_unidade_curto: z.string().trim().min(1, "Obrigatório").max(60),
  nome_unidade_longo: z.string().trim().min(1, "Obrigatório").max(200),
  subtitulo: z.string().trim().min(1, "Obrigatório").max(200),
  descricao: z.string().trim().min(1, "Obrigatório").max(500),
  cor_principal: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Use o formato #RRGGBB"),
  rodape: z.string().trim().min(1, "Obrigatório").max(300),
  email_contato: z.string().email("E-mail inválido").optional().or(z.literal("")),
});

type FormData = z.infer<typeof schema>;

export const Route = createFileRoute("/_authenticated/admin/configuracoes")({
  ssr: false,
  component: ConfiguracoesPage,
});

function ConfiguracoesPage() {
  const navigate = useNavigate();
  const { data: unidadePublica, isLoading: carregandoPublica } = useUnidade();
  const minhaUnidadeFn = useServerFn(getMinhaUnidade);
  const { data: minha, isLoading: carregandoMinha } = useQuery({
    queryKey: ["minha-unidade"],
    queryFn: () => minhaUnidadeFn({}),
  });
  const unidade = minha?.unidade ?? unidadePublica;
  const isLoading = carregandoMinha || carregandoPublica;
  const [saving, setSaving] = useState(false);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [faviconPreview, setFaviconPreview] = useState<string | null>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const faviconInputRef = useRef<HTMLInputElement>(null);

  const updateFn = useServerFn(updateConfiguracaoUnidade);
  const uploadFn = useServerFn(uploadArquivoUnidade);

  const form = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      nome_portal: "",
      nome_unidade_curto: "",
      nome_unidade_longo: "",
      subtitulo: "",
      descricao: "",
      cor_principal: "#3b82f6",
      rodape: "",
      email_contato: "",
    },
  });

  useEffect(() => {
    if (!unidade) return;
    form.reset({
      nome_portal: unidade.nome_portal,
      nome_unidade_curto: unidade.nome_unidade_curto,
      nome_unidade_longo: unidade.nome_unidade_longo,
      subtitulo: unidade.subtitulo,
      descricao: unidade.descricao,
      cor_principal: unidade.cor_principal,
      rodape: unidade.rodape,
      email_contato: unidade.email_contato || "",
    });
    setLogoPreview(unidade.logo_url || null);
    setFaviconPreview(unidade.favicon_url || null);
  }, [unidade, form]);

  async function handleUpload(tipo: "logo" | "favicon", file: File) {
    try {
      const dataUrl = await prepararImagemDataUrl(file, tipo === "logo" ? 512 : 128);
      const { url } = await uploadFn({ data: { dataUrl, tipo } });
      if (tipo === "logo") setLogoPreview(url);
      else setFaviconPreview(url);
      toast.success(tipo === "logo" ? "Logo atualizado" : "Ícone atualizado");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falha no upload");
    }
  }

  async function onSubmit(values: FormData) {
    setSaving(true);
    try {
      await updateFn({
        data: {
          ...values,
          email_contato: values.email_contato || null,
          logo_url: logoPreview,
          favicon_url: faviconPreview,
        },
      });
      toast.success("Identidade da unidade salva");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao salvar");
    } finally {
      setSaving(false);
    }
  }

  if (isLoading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 font-admin-body">
      <div className="flex flex-col gap-4 border-b border-border/60 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="admin-section-title flex items-center gap-2">
            <Palette className="h-3.5 w-3.5" /> Sistema
          </div>
          <h1 className="mt-1 font-admin-display text-2xl font-bold tracking-tight sm:text-3xl">Identidade da Unidade</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Personalize nome, cores, logo e rodapé para cada instalação do sistema.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => navigate({ to: "/admin" })}>
          <ArrowLeft className="mr-1.5 h-4 w-4" /> Voltar ao painel
        </Button>
      </div>

      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <Card className="admin-card shadow-admin-card border-border/60">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Building2 className="h-5 w-5 text-primary" />
              Dados institucionais
            </CardTitle>
            <CardDescription>
              Nome e descrição que aparecem no login, cabeçalho e metadados do site.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="nome_portal">Nome do portal</Label>
              <Input id="nome_portal" {...form.register("nome_portal")} />
              {form.formState.errors.nome_portal && (
                <p className="text-xs text-destructive">{form.formState.errors.nome_portal.message}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="nome_unidade_curto">Unidade (curto)</Label>
              <Input id="nome_unidade_curto" {...form.register("nome_unidade_curto")} placeholder="Ex: 7º BC" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="nome_unidade_longo">Unidade (completo)</Label>
              <Input id="nome_unidade_longo" {...form.register("nome_unidade_longo")} />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="subtitulo">Subtítulo</Label>
              <Input id="subtitulo" {...form.register("subtitulo")} />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="descricao">Descrição (SEO / compartilhamento)</Label>
              <Textarea id="descricao" {...form.register("descricao")} rows={3} />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="rodape">Texto do rodapé</Label>
              <Input id="rodape" {...form.register("rodape")} />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="email_contato">E-mail de contato</Label>
              <Input id="email_contato" type="email" {...form.register("email_contato")} />
            </div>
          </CardContent>
        </Card>

        <Card className="admin-card shadow-admin-card border-border/60">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Palette className="h-5 w-5 text-primary" />
              Aparência
            </CardTitle>
            <CardDescription>Cor principal usada em botões, links e destaques.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="cor_principal">Cor principal</Label>
              <div className="flex items-center gap-3">
                <input
                  id="cor_principal_picker"
                  type="color"
                  value={form.watch("cor_principal")}
                  onChange={(e) => form.setValue("cor_principal", e.target.value)}
                  className="h-10 w-10 rounded border-0 p-0"
                />
                <Input id="cor_principal" {...form.register("cor_principal")} className="font-mono uppercase" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="admin-card shadow-admin-card border-border/60">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Image className="h-5 w-5 text-primary" />
              Imagens
            </CardTitle>
            <CardDescription>
              Logo e ícone da unidade. Formatos: PNG, JPG, SVG, WEBP ou ICO. Máx. 500 KB.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-6 sm:grid-cols-2">
            <div className="space-y-3">
              <Label>Logo</Label>
              <div className="flex items-center gap-4">
                <div className="h-20 w-20 rounded-lg border bg-background grid place-items-center overflow-hidden">
                  {logoPreview ? (
                    <img src={logoPreview} alt="Logo preview" className="h-full w-full object-contain" />
                  ) : (
                    <span className="text-xs text-muted-foreground">Sem logo</span>
                  )}
                </div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => logoInputRef.current?.click()}
                >
                  <Upload className="h-4 w-4 mr-2" />
                  Alterar logo
                </Button>
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/svg+xml,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleUpload("logo", file);
                  }}
                />
              </div>
            </div>
            <div className="space-y-3">
              <Label>Ícone (favicon)</Label>
              <div className="flex items-center gap-4">
                <div className="h-12 w-12 rounded-lg border bg-background grid place-items-center overflow-hidden">
                  {faviconPreview ? (
                    <img src={faviconPreview} alt="Favicon preview" className="h-full w-full object-contain" />
                  ) : (
                    <span className="text-xs text-muted-foreground">Sem ícone</span>
                  )}
                </div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => faviconInputRef.current?.click()}
                >
                  <Upload className="h-4 w-4 mr-2" />
                  Alterar ícone
                </Button>
                <input
                  ref={faviconInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/svg+xml,image/webp,image/x-icon"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleUpload("favicon", file);
                  }}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        <Separator />

        <div className="flex flex-col-reverse sm:flex-row items-start sm:items-center justify-between gap-4">
          <p className="text-xs text-muted-foreground">
            Última atualização: {unidade?.atualizado_em
              ? new Date(unidade.atualizado_em).toLocaleString("pt-BR")
              : "—"}
          </p>
          <Button type="submit" disabled={saving}>
            {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
            Salvar alterações
          </Button>
        </div>
      </form>
    </div>
  );
}
