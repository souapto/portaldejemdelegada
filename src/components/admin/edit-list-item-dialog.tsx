import { useEffect, useState } from "react";
import { Loader2, Save } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export type EditableListItem = {
  id: string;
  nome: string;
  ordem: number;
};

type EditListItemDialogProps = {
  item: EditableListItem | null;
  title: string;
  description: string;
  nameLabel?: string;
  saving: boolean;
  onClose: () => void;
  onSave: (values: EditableListItem) => void;
};

export function EditListItemDialog({
  item,
  title,
  description,
  nameLabel = "Nome",
  saving,
  onClose,
  onSave,
}: EditListItemDialogProps) {
  const [nome, setNome] = useState("");
  const [ordem, setOrdem] = useState("0");

  useEffect(() => {
    if (!item) return;
    setNome(item.nome);
    setOrdem(String(item.ordem));
  }, [item]);

  return (
    <Dialog open={item !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="w-[calc(100vw-1.5rem)] sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (!item || !nome.trim()) return;
            onSave({ id: item.id, nome: nome.trim(), ordem: Number(ordem) || 0 });
          }}
        >
          <div className="space-y-2">
            <Label htmlFor="editar-item-nome">{nameLabel}</Label>
            <Input
              id="editar-item-nome"
              value={nome}
              onChange={(event) => setNome(event.target.value)}
              maxLength={120}
              autoFocus
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="editar-item-ordem">Ordem de exibição</Label>
            <Input
              id="editar-item-ordem"
              type="number"
              min={0}
              max={9999}
              value={ordem}
              onChange={(event) => setOrdem(event.target.value)}
            />
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
              Cancelar
            </Button>
            <Button type="submit" disabled={saving || !nome.trim()}>
              {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
              Salvar alterações
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}