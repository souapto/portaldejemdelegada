import { useFieldArray, type UseFormReturn } from "react-hook-form";
import { Plus, Trash2, UserPlus, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SignaturePad } from "@/components/relatorio/signature-pad";
import type { RelatorioFormData } from "@/lib/relatorio-schema";

export type SugestaoPolicial = {
  posto_graduacao: string;
  re: string;
  nome: string;
};

export function EquipeStep({
  form,
  sugestoes = [],
  escalaBaixada = false,
}: {
  form: UseFormReturn<RelatorioFormData>;
  sugestoes?: SugestaoPolicial[];
  escalaBaixada?: boolean;
}) {
  const { fields, append, remove } = useFieldArray({ control: form.control, name: "equipe" });
  const errors = form.formState.errors.equipe;
  const equipe = form.watch("equipe");

  function adicionarDaEscala(p: SugestaoPolicial) {
    // Se a primeira linha ainda estiver vazia, preenche ela; caso contrário, adiciona nova.
    const first = equipe?.[0];
    const primeiraVazia =
      fields.length === 1 && first && !first.re?.trim() && !first.nome?.trim();
    if (primeiraVazia) {
      form.setValue("equipe.0.posto_graduacao", p.posto_graduacao, { shouldDirty: true });
      form.setValue("equipe.0.re", p.re, { shouldDirty: true });
      form.setValue("equipe.0.nome", p.nome, { shouldDirty: true });
    } else {
      append({
        posto_graduacao: p.posto_graduacao,
        re: p.re,
        nome: p.nome,
        telefone: "",
        assinatura_png: "",
      });
    }
  }

  const jaAdicionados = new Set(
    (equipe ?? []).map((m) => (m.re || "").trim()).filter(Boolean),
  );

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-primary/20 bg-primary/5 p-3 text-xs text-muted-foreground">
        Cada integrante deve <span className="font-medium text-foreground">assinar na tela</span>.
        A assinatura aparece na coluna <span className="font-medium text-foreground">Assinatura</span>{" "}
        da tabela de equipe no PDF final.
      </div>

      {sugestoes.length > 0 ? (
        <div className="rounded-lg border bg-card p-3">
          <div className="flex items-center gap-2 mb-2">
            <Users className="h-4 w-4 text-primary" />
            <span className="text-sm font-medium">Sugestões da escala</span>
            <span className="text-xs text-muted-foreground">
              (clique para adicionar — tudo editável)
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {sugestoes.map((p) => {
              const usado = jaAdicionados.has(p.re.trim());
              return (
                <button
                  key={`${p.re}-${p.nome}`}
                  type="button"
                  onClick={() => adicionarDaEscala(p)}
                  disabled={usado}
                  className="group flex items-center gap-2 rounded-full border bg-background px-3 py-1.5 text-xs hover:bg-primary/5 hover:border-primary/40 disabled:opacity-40 disabled:cursor-not-allowed transition"
                  title={usado ? "Já adicionado" : "Adicionar à equipe"}
                >
                  <UserPlus className="h-3.5 w-3.5 text-primary" />
                  <span className="font-medium">{p.posto_graduacao}</span>
                  <span className="text-muted-foreground">{p.re}</span>
                  <span>{p.nome}</span>
                </button>
              );
            })}
          </div>
        </div>
      ) : escalaBaixada ? (
        <div className="rounded-lg border border-dashed bg-muted/30 p-3 text-xs text-muted-foreground">
          <div className="flex items-center gap-2 mb-1">
            <Users className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm font-medium text-foreground">Sugestões da escala indisponíveis</span>
          </div>
          Não foi possível ler automaticamente a lista de policiais deste PDF
          (pode ser uma escala digitalizada/escaneada, sem texto pesquisável).
          Preencha os integrantes manualmente abaixo — os dados estão no PDF que você acabou de baixar.
        </div>
      ) : (
        <div className="rounded-lg border border-dashed bg-muted/30 p-3 text-xs text-muted-foreground">
          Para receber sugestões automáticas dos policiais, volte ao início e informe o
          ID da escala (a opção &quot;Continuar sem baixar&quot; pula a leitura da escala).
        </div>
      )}

      <div className="space-y-3">
        {fields.map((field, index) => {
          const rowErr = errors?.[index];
          const currentSig = equipe?.[index]?.assinatura_png ?? "";
          return (
            <div key={field.id} className="rounded-lg border p-3 bg-card space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Integrante {index + 1}</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => fields.length > 1 && remove(index)}
                  disabled={fields.length === 1}
                  className="text-destructive hover:text-destructive"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Posto/Graduação</Label>
                  <Input {...form.register(`equipe.${index}.posto_graduacao` as const)} />
                  {rowErr?.posto_graduacao && (
                    <p className="text-xs text-destructive">{rowErr.posto_graduacao.message}</p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label>RE</Label>
                  <Input {...form.register(`equipe.${index}.re` as const)} />
                  {rowErr?.re && <p className="text-xs text-destructive">{rowErr.re.message}</p>}
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label>Nome Completo</Label>
                  <Input {...form.register(`equipe.${index}.nome` as const)} />
                  {rowErr?.nome && (
                    <p className="text-xs text-destructive">{rowErr.nome.message}</p>
                  )}
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label>Telefone</Label>
                  <Input {...form.register(`equipe.${index}.telefone` as const)} />
                  {rowErr?.telefone && (
                    <p className="text-xs text-destructive">{rowErr.telefone.message}</p>
                  )}
                </div>
                <div className="sm:col-span-2">
                  <SignaturePad
                    label="Assinatura do integrante (opcional)"
                    helperText="Peça ao integrante para assinar aqui"
                    value={currentSig}
                    onChange={(v) =>
                      form.setValue(`equipe.${index}.assinatura_png` as const, v, {
                        shouldDirty: true,
                      })
                    }
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <Button
        type="button"
        variant="outline"
        onClick={() =>
          append({ posto_graduacao: "", re: "", nome: "", telefone: "", assinatura_png: "" })
        }
        className="w-full"
      >
        <Plus className="h-4 w-4 mr-2" /> Adicionar Integrante
      </Button>
      {typeof errors?.message === "string" && (
        <p className="text-xs text-destructive">{errors.message}</p>
      )}
    </div>
  );
}


export function DistribuicaoStep({ form }: { form: UseFormReturn<RelatorioFormData> }) {
  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "distribuicao",
  });
  const errors = form.formState.errors.distribuicao;

  return (
    <div className="space-y-4">
      <div className="space-y-3">
        {fields.map((field, index) => {
          const rowErr = errors?.[index];
          return (
            <div key={field.id} className="rounded-lg border p-3 bg-card space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Equipe {index + 1}</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => fields.length > 1 && remove(index)}
                  disabled={fields.length === 1}
                  className="text-destructive hover:text-destructive"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Viatura</Label>
                  <Input {...form.register(`distribuicao.${index}.viatura` as const)} />
                  {rowErr?.viatura && (
                    <p className="text-xs text-destructive">{rowErr.viatura.message}</p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label>Equipe</Label>
                  <Input {...form.register(`distribuicao.${index}.equipe` as const)} />
                  {rowErr?.equipe && (
                    <p className="text-xs text-destructive">{rowErr.equipe.message}</p>
                  )}
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label>Local de Emprego</Label>
                  <Input {...form.register(`distribuicao.${index}.local` as const)} />
                  {rowErr?.local && (
                    <p className="text-xs text-destructive">{rowErr.local.message}</p>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <Button
        type="button"
        variant="outline"
        onClick={() => append({ viatura: "", equipe: "", local: "" })}
        className="w-full"
      >
        <Plus className="h-4 w-4 mr-2" /> Adicionar Equipe
      </Button>
      {typeof errors?.message === "string" && (
        <p className="text-xs text-destructive">{errors.message}</p>
      )}
    </div>
  );
}
