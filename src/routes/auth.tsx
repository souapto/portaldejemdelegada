import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import logo7bc from "@/assets/logo-7bc.png.asset.json";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useUnidade } from "@/hooks/use-unidade";
import { useServerFn } from "@tanstack/react-start";
import { verificarPrecisaBootstrap } from "@/lib/bootstrap.functions";

export const Route = createFileRoute("/auth")({
  ssr: false,
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const checkBootstrap = useServerFn(verificarPrecisaBootstrap);
  const { data: unidade } = useUnidade();
  const logoUrl = unidade?.logo_url || logo7bc.url;
  const portalTitle = unidade?.nome_portal || "Portal DEJEM/Delegada";
  const unitShort = unidade?.nome_unidade_curto || "7º BC";
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  useEffect(() => {
    checkBootstrap()
      .then(({ precisa }) => {
        if (precisa) {
          navigate({ to: "/bootstrap", replace: true });
          return;
        }
        supabase.auth.getUser().then(({ data }) => {
          if (data.user) navigate({ to: "/admin", replace: true });
        });
      })
      .catch(() => {
        // Em caso de falha na verificação, segue para o login normalmente.
      });
  }, [navigate, checkBootstrap]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    if (data.user) {
      const { data: roles } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", data.user.id);
      if (!roles?.some((r) => r.role === "administrador")) {
        await supabase.auth.signOut();
        toast.error("Acesso restrito a administradores.");
        return;
      }
      toast.success("Bem-vindo!");
      navigate({ to: "/admin", replace: true });
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary/5 via-background to-background px-4 py-10">
      <div className="w-full max-w-md">
        <div className="flex flex-col items-center mb-6 text-center">
          <div className="h-16 w-16 rounded-2xl overflow-hidden bg-background grid place-items-center shadow-lg mb-3">
            <img src={logoUrl} alt={unitShort} className="h-full w-full object-contain" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">{portalTitle}</h1>
          <p className="text-sm text-muted-foreground mt-1">Acesso administrativo</p>
        </div>

        <Card className="shadow-xl border-border/60">
          <CardHeader className="pb-2">
            <CardTitle>Entrar</CardTitle>
            <CardDescription>Área restrita a administradores do sistema.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="login-email">E-mail</Label>
                <Input
                  id="login-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="login-password">Senha</Label>
                <Input
                  id="login-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? "Entrando..." : "Entrar"}
              </Button>
            </form>
            <div className="mt-6 text-center text-sm text-muted-foreground">
              Precisa enviar um relatório?{" "}
              <Link to="/novo-relatorio" className="text-primary font-medium hover:underline">
                Acessar formulário
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
