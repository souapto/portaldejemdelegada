type Integrante = {
  nome: string | null;
  re: string | null;
  posto_graduacao: string | null;
};

export function RelatorioIntegrantesEncontrados({ integrantes }: { integrantes: Integrante[] }) {
  if (integrantes.length === 0) return null;

  return (
    <div className="mt-2 space-y-1 border-l-2 border-primary pl-2 text-xs">
      <p className="font-semibold text-primary">Encontrado na equipe</p>
      {integrantes.map((integrante, index) => (
        <div key={`${integrante.re}-${index}`} className="break-words">
          <p className="font-medium text-foreground">
            {integrante.posto_graduacao} {integrante.nome ?? "Policial"}
          </p>
          <p className="text-muted-foreground">RE {integrante.re ?? "—"}</p>
        </div>
      ))}
    </div>
  );
}