import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Shield, Loader2 } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { verificarPrecisaBootstrap, executarBootstrap } from "@/lib/bootstrap.functions";

export const Route = createFileRoute("/bootstrap")({
  ssr: false,
  component: BootstrapPage,
});

function BootstrapPage() {
  const navigate = useNavigate();
  const checkFn = useServerFn(verificarPrecisaBootstrap);
  const bootstrapFn = useServerFn(executarBootstrap);
  const [checking, setChecking] = useState(true);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    email: "",
    senha: "",
    confirmarSenha: "",
    nome: "",
    re: "",
    posto_graduacao: "",
    nome_unidade_curto: "",
    nome_unidade_longo: "",
  });

  useEffect(() => {
    checkFn()
      .then(({ precisa }) => {
        if (!precisa) navigate({ to: "/auth", replace: true });
      })
      .catch(() => {
        // Se não conseguir verificar, deixa a tela carregar.
      })
      .finally(() => setChecking(false));
  }, [checkFn, navigate]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (form.senha !== form.confirmarSenha) {
      toast.error("As senhas não coincidem");
      return;
    }
    setLoading(true);
    try {
      await bootstrapFn({
        data: {
          email: form.email,
          senha: form.senha,
          nome: form.nome,
          re: form.re,
          posto_graduacao: form.posto_graduacao,
          nome_unidade_curto: form.nome_unidade_curto,
          nome_unidade_longo: form.nome_unidade_longo,
        },
      });
      toast.success("Administrador criado com sucesso!");
      navigate({ to: "/auth", replace: true });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao criar administrador");
    } finally {
      setLoading(false);
    }
  }

  if (checking) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary/5 via-background to-background px-4 py-10">
      <div className="w-full max-w-lg">
        <div className="flex flex-col items-center mb-6 text-center">
          <div className="h-14 w-14 rounded-2xl bg-primary/10 grid place-items-center mb-3">
            <Shield className="h-7 w-7 text-primary" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">Configuração inicial</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Crie o primeiro administrador e defina a identidade da unidade.
          </p>
        </div>

        <Card className="shadow-xl border-border/60">
          <CardHeader className="pb-2">
            <CardTitle>Primeiro acesso</CardTitle>
            <CardDescription>
              Esta tela só aparece quando o sistema ainda não possui administradores.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="bs-email">E-mail do administrador</Label>
                  <Input
                    id="bs-email"
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="bs-senha">Senha</Label>
                  <Input
                    id="bs-senha"
                    type="password"
                    required
                    minLength={8}
                    value={form.senha}
                    onChange={(e) => setForm((f) => ({ ...f, senha: e.target.value }))}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="bs-confirmar">Confirmar senha</Label>
                  <Input
                    id="bs-confirmar"
                    type="password"
                    required
                    minLength={8}
                    value={form.confirmarSenha}
                    onChange={(e) => setForm((f) => ({ ...f, confirmarSenha: e.target.value }))}
                  />
                </div>
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="bs-nome">Nome completo</Label>
                  <Input
                    id="bs-nome"
                    required
                    value={form.nome}
                    onChange={(e) => setForm((f) => ({ ...f, nome: e.target.value }))}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="bs-re">RE</Label>
                  <Input
                    id="bs-re"
                    required
                    value={form.re}
                    onChange={(e) => setForm((f) => ({ ...f, re: e.target.value }))}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="bs-posto">Posto/Graduação</Label>
                  <Input
                    id="bs-posto"
                    required
                    value={form.posto_graduacao}
                    onChange={(e) => setForm((f) => ({ ...f, posto_graduacao: e.target.value }))}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="bs-unidade-curto">Unidade (curto)</Label>
                  <Input
                    id="bs-unidade-curto"
                    placeholder="Ex: 7º BC"
                    required
                    value={form.nome_unidade_curto}
                    onChange={(e) => setForm((f) => ({ ...f, nome_unidade_curto: e.target.value }))}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="bs-unidade-longo">Unidade (completo)</Label>
                  <Input
                    id="bs-unidade-longo"
                    placeholder="Ex: 7º BPMI"
                    required
                    value={form.nome_unidade_longo}
                    onChange={(e) => setForm((f) => ({ ...f, nome_unidade_longo: e.target.value }))}
                  />
                </div>
              </div>
              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? "Criando..." : "Criar administrador e entrar"}
              </Button>
            </form>
            <div className="mt-6 text-center text-sm text-muted-foreground">
              Já tem uma conta?{" "}
              <Link to="/auth" className="text-primary font-medium hover:underline">
                Ir para o login
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
