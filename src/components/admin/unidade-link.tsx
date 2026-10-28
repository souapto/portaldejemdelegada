import { Copy, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { linkUnidade } from "@/lib/unidade-links";

export function UnidadeLink({ slug, ativo }: { slug?: string | null; ativo: boolean }) {
  const url = linkUnidade(slug);
  if (!url) return <p className="text-sm text-muted-foreground">Sem link configurado</p>;
  return <div className="min-w-0 space-y-2">
    <p className="break-all text-xs text-muted-foreground">{url}</p>
    <div className="flex flex-wrap gap-2">
      <Button type="button" variant="outline" size="sm" onClick={async () => {
        try { await navigator.clipboard.writeText(url); toast.success("Link da unidade copiado"); }
        catch { toast.error("Não foi possível copiar. Selecione o endereço acima."); }
      }}><Copy className="size-4" />Copiar link</Button>
      {ativo ? <Button asChild variant="outline" size="sm"><a href={url} target="_blank" rel="noopener noreferrer"><ExternalLink className="size-4" />Abrir portal</a></Button> : <span className="self-center text-xs text-muted-foreground">Unidade inativa</span>}
    </div>
  </div>;
}