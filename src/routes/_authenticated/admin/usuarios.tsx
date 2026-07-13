import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { Users, Loader2 } from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { listUsuariosAdmin } from "@/lib/admin.functions";

export const Route = createFileRoute("/_authenticated/admin/usuarios")({
  component: Usuarios,
});

function Usuarios() {
  const fn = useServerFn(listUsuariosAdmin);
  const { data, isLoading, error } = useQuery({
    queryKey: ["admin-usuarios"],
    queryFn: () => fn({ data: undefined }),
  });

  return (
    <div className="max-w-7xl mx-auto">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-primary/10 text-primary grid place-items-center">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <CardTitle>Usuários</CardTitle>
              <CardDescription>Policiais cadastrados no sistema.</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="py-8 text-center text-muted-foreground">
              <Loader2 className="inline h-4 w-4 animate-spin mr-2" />
              Carregando…
            </div>
          ) : error ? (
            <div className="text-sm text-destructive">{(error as Error).message}</div>
          ) : (
            <div className="rounded-lg border overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nome</TableHead>
                    <TableHead>RE</TableHead>
                    <TableHead>Posto</TableHead>
                    <TableHead>Unidade</TableHead>
                    <TableHead>Perfil</TableHead>
                    <TableHead className="text-right">Relatórios</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(data?.usuarios ?? []).length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                        Nenhum usuário cadastrado.
                      </TableCell>
                    </TableRow>
                  ) : (
                    data!.usuarios.map((u) => (
                      <TableRow key={u.id}>
                        <TableCell className="font-medium">{u.nome || "—"}</TableCell>
                        <TableCell>{u.re || "—"}</TableCell>
                        <TableCell>{u.posto_graduacao || "—"}</TableCell>
                        <TableCell>{u.unidade || "—"}</TableCell>
                        <TableCell>
                          {u.roles.map((r) => (
                            <Badge
                              key={r}
                              variant={r === "administrador" ? "default" : "secondary"}
                              className="mr-1"
                            >
                              {r}
                            </Badge>
                          ))}
                        </TableCell>
                        <TableCell className="text-right">{u.total_relatorios}</TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
