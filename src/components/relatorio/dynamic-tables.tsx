import { useFieldArray, type UseFormReturn } from "react-hook-form";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SignaturePad } from "@/components/relatorio/signature-pad";
import type { RelatorioFormData } from "@/lib/relatorio-schema";

export function EquipeStep({ form }: { form: UseFormReturn<RelatorioFormData> }) {
  const { fields, append, remove } = useFieldArray({ control: form.control, name: "equipe" });
  const errors = form.formState.errors.equipe;
  const equipe = form.watch("equipe");

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-primary/20 bg-primary/5 p-3 text-xs text-muted-foreground">
        Cada integrante deve <span className="font-medium text-foreground">assinar na tela</span>.
        A assinatura aparece na coluna <span className="font-medium text-foreground">Assinatura</span>{" "}
        da tabela de equipe no PDF final.
      </div>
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
