import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Download, FileSearch, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { buscarEscalaPorCodigo } from "@/lib/escalas.functions";

export function BuscadorEscala() {
  const [codigo, setCodigo] = useState("");
  const fn = useServerFn(buscarEscalaPorCodigo);
  const mut = useMutation({
    mutationFn: (c: string) => fn({ data: { codigo: c } }),
    onSuccess: (res) => {
      if (!res.encontrada) {
        toast.error(res.mensagem);
        return;
      }
      // dispara download automaticamente em nova aba
      window.open(res.signed_url, "_blank");
      toast.success(`Escala ${res.nome_arquivo} pronta para baixar`);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const c = codigo.trim();
    if (!c) return;
    mut.mutate(c);
  }

  return (
    <div className="mb-6 rounded-xl border border-primary/20 bg-card p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <div className="mt-0.5 rounded-lg bg-primary/10 grid h-8 w-8 place-items-center shrink-0 text-primary">
          <FileSearch className="h-4 w-4" />
        </div>
        <div className="flex-1">
          <h2 className="text-sm sm:text-base font-semibold">Baixar sua escala pelo ID</h2>
          <p className="mt-1 text-xs sm:text-sm text-muted-foreground">
            Digite o número da sua escala (ex: <code className="rounded bg-muted px-1">8585337</code>). Você receberá sempre a versão mais recente disponibilizada pela coordenação.
          </p>
          <form onSubmit={submit} className="mt-3 flex flex-col sm:flex-row gap-2">
            <Input
              value={codigo}
              onChange={(e) => setCodigo(e.target.value)}
              placeholder="ID da escala"
              inputMode="numeric"
              autoComplete="off"
              className="sm:max-w-xs"
            />
            <Button type="submit" disabled={mut.isPending || !codigo.trim()}>
              {mut.isPending ? (
                <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Buscando…</>
              ) : (
                <><Download className="mr-2 h-4 w-4" /> Baixar escala</>
              )}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
