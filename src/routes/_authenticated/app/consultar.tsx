import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { QrCode, Search } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/_authenticated/app/consultar")({
  ssr: false,
  component: ConsultarPage,
});

function ConsultarPage() {
  const [protocolo, setProtocolo] = useState("");
  const navigate = useNavigate();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const p = protocolo.trim();
    if (p.length < 3) return;
    navigate({ to: "/consulta/$protocolo", params: { protocolo: p } });
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight">
          Consultar por protocolo
        </h1>
        <p className="text-sm text-muted-foreground">
          Informe o número do protocolo (ex.: PDJ-2026-000123).
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <QrCode className="h-4 w-4" /> Localizar relatório
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="flex flex-col sm:flex-row gap-2">
            <Input
              value={protocolo}
              onChange={(e) => setProtocolo(e.target.value)}
              placeholder="PDJ-2026-000123"
              className="font-mono"
              autoFocus
            />
            <Button type="submit">
              <Search className="h-4 w-4 mr-2" />
              Consultar
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
