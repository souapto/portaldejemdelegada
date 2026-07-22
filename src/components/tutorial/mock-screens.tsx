import { ArrowRight, HelpCircle, FileText, PenLine, UserCheck, Users, Car, CheckCircle2, AlertTriangle } from "lucide-react";

/**
 * Mini-recriações em HTML/CSS das telas do fluxo do relatório.
 * Somente visual — não usa react-hook-form nem estado.
 */

const Frame = ({ children }: { children: React.ReactNode }) => (
  <div className="rounded-lg border bg-background shadow-sm overflow-hidden">
    <div className="flex items-center gap-1.5 px-3 py-1.5 border-b bg-muted/50">
      <span className="h-2.5 w-2.5 rounded-full bg-red-400" />
      <span className="h-2.5 w-2.5 rounded-full bg-yellow-400" />
      <span className="h-2.5 w-2.5 rounded-full bg-green-400" />
      <span className="ml-2 text-[10px] text-muted-foreground">portaldejemdelegada.lovable.app</span>
    </div>
    <div className="p-4 sm:p-5 text-sm">{children}</div>
  </div>
);

const Field = ({ label, value, hint }: { label: string; value: string; hint?: string }) => (
  <div className="space-y-1">
    <div className="text-xs font-medium text-muted-foreground">{label}</div>
    <div className="rounded-md border bg-muted/30 px-3 py-2 text-sm">{value}</div>
    {hint && <div className="text-[10px] text-muted-foreground">{hint}</div>}
  </div>
);

const Btn = ({ children, primary = false }: { children: React.ReactNode; primary?: boolean }) => (
  <div className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${primary ? "bg-primary text-primary-foreground" : "border bg-background"}`}>
    {children}
  </div>
);

const Chip = ({ children, tone = "default" }: { children: React.ReactNode; tone?: "default" | "primary" | "danger" | "success" }) => {
  const cls = {
    default: "bg-muted text-foreground",
    primary: "bg-primary/10 text-primary border border-primary/20",
    danger: "bg-destructive/10 text-destructive border border-destructive/20",
    success: "bg-success/10 text-success border border-success/20",
  }[tone];
  return <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${cls}`}>{children}</span>;
};

/* ---------- Screens ---------- */

export function ScreenInicial() {
  return (
    <Frame>
      <div className="max-w-sm mx-auto space-y-4">
        <div className="text-center">
          <h3 className="text-lg font-bold">Iniciar Relatório de Serviço</h3>
          <p className="text-xs text-muted-foreground mt-1">Informe seu RE e o ID da escala.</p>
        </div>
        <Field label="Seu RE" value="123456-0" hint="Últimos usados aparecem como sugestão." />
        <Field label="ID da Escala" value="8649043" hint="Número da escala no SICOORDOP." />
        <div className="flex justify-center pt-1">
          <Btn primary>Baixar escala e continuar <ArrowRight className="h-3 w-3" /></Btn>
        </div>
      </div>
    </Frame>
  );
}

export function ScreenEtapa1() {
  return (
    <Frame>
      <div className="space-y-3">
        <h3 className="font-semibold">Etapa 1 — Serviço e Efetivo</h3>
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-md border-2 border-primary bg-primary/5 px-3 py-2 text-center text-xs font-medium">DEJEM ✓</div>
          <div className="rounded-md border px-3 py-2 text-center text-xs text-muted-foreground">DELEGADA</div>
        </div>
        <Field label="Subtipo do DEJEM" value="DEJEM Ordinário" />
        <div className="grid grid-cols-2 gap-3">
          <Field label="MAPA FORÇA SICOORDOP" value="123456" />
          <Field label="Data" value="15/07/2026" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Oficiais" value="1" />
          <Field label="Praças" value="12" />
        </div>
      </div>
    </Frame>
  );
}

export function ScreenEtapa2() {
  return (
    <Frame>
      <div className="space-y-3">
        <h3 className="font-semibold">Etapa 2 — Encarregado</h3>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Posto/Graduação" value="1º Ten PM" />
          <Field label="RE" value="123456-0" />
        </div>
        <Field label="Nome completo" value="JOÃO DA SILVA SANTOS" />
        <Field label="Telefone" value="(11) 91234-5678" />
        <div className="rounded-md border border-dashed p-3 text-center">
          <div className="text-xs text-muted-foreground mb-1">Assinatura do Encarregado</div>
          <div className="h-12 flex items-center justify-center text-primary italic text-lg">J. Santos</div>
          <div className="mt-1"><Btn><PenLine className="h-3 w-3" /> Assinar</Btn></div>
        </div>
        <label className="flex items-center gap-2 text-xs">
          <input type="checkbox" checked readOnly /> Também é o Chefe de Escala (reaproveita assinatura)
        </label>
      </div>
    </Frame>
  );
}

export function ScreenEtapa3() {
  return (
    <Frame>
      <div className="space-y-3">
        <h3 className="font-semibold">Etapa 3 — Integrantes</h3>
        <p className="text-xs text-muted-foreground">Importados automaticamente da escala. Toque em cada policial para expandir e adicionar telefone/assinatura.</p>
        {[
          { nome: "SILVA — 3º Sgt PM", re: "111111-1", ausente: false },
          { nome: "OLIVEIRA — Cb PM", re: "222222-2", ausente: true },
          { nome: "PEREIRA — Sd PM", re: "333333-3", ausente: false },
        ].map((p) => (
          <div key={p.re} className="rounded-md border p-2.5 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs font-medium truncate">{p.nome}</div>
              <div className="text-[10px] text-muted-foreground">RE {p.re}</div>
            </div>
            {p.ausente ? <Chip tone="danger"><AlertTriangle className="h-3 w-3" /> AUSENTE</Chip> : <Chip tone="success"><UserCheck className="h-3 w-3" /> Presente</Chip>}
          </div>
        ))}
      </div>
    </Frame>
  );
}

export function ScreenEtapa4() {
  return (
    <Frame>
      <div className="space-y-3">
        <h3 className="font-semibold">Etapa 4 — Ausências e Ocorrências</h3>
        <Field label="Processo SEI (se houver ausente)" value="2026.0.000.123-4" />
        <div className="space-y-1">
          <div className="text-xs font-medium text-muted-foreground">Descrição das ocorrências</div>
          <div className="rounded-md border bg-muted/30 px-3 py-2 text-xs min-h-24">
            Serviço transcorrido sem intercorrências. Realizadas 3 abordagens preventivas na área do CPP-3…
          </div>
        </div>
      </div>
    </Frame>
  );
}

export function ScreenEtapa5() {
  return (
    <Frame>
      <div className="space-y-3">
        <h3 className="font-semibold">Etapa 5 — Alterações no Turno</h3>
        <p className="text-[11px] text-muted-foreground uppercase font-medium">Constar qualquer alteração ou remanejamento das equipes realizado no decorrer do turno</p>
        <div className="rounded-md border bg-muted/30 px-3 py-2 text-xs min-h-20">
          Às 14h00, o Sd PM PEREIRA foi remanejado do CPP-3 para o CPP-5 para reforço, retornando às 16h30.
        </div>
        <div className="text-[10px] text-muted-foreground text-right">220 / 1000 caracteres</div>
      </div>
    </Frame>
  );
}

export function ScreenEtapa6() {
  return (
    <Frame>
      <div className="space-y-3">
        <h3 className="font-semibold">Etapa 6 — Distribuição das Equipes</h3>
        <div className="rounded-md border p-3 space-y-2">
          <div className="flex items-center justify-between">
            <div className="text-xs font-semibold">Equipe 1</div>
            <Btn><FileText className="h-3 w-3" /> CPP-3</Btn>
          </div>
          <div className="flex flex-wrap gap-1">
            <Chip tone="primary"><Users className="h-3 w-3" /> SILVA</Chip>
            <Chip tone="primary"><Users className="h-3 w-3" /> PEREIRA</Chip>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Viatura" value="M-40123" />
            <Field label="Local de emprego" value="CPP-3" />
          </div>
        </div>
      </div>
    </Frame>
  );
}

export function ScreenEtapaFinal() {
  return (
    <Frame>
      <div className="space-y-3 text-center">
        <CheckCircle2 className="h-10 w-10 text-success mx-auto" />
        <h3 className="font-semibold">Revisão e Envio</h3>
        <div className="text-left space-y-3">
          <Field label="PROTOCOLO DE RESULTADO" value="7890123" />
          <div className="rounded-md border bg-muted/30 p-3 text-xs">
            Confira todos os dados na tela de revisão antes de enviar. Após o envio, o protocolo <b>DEJ-2026-000123</b> será gerado.
          </div>
        </div>
        <div className="flex justify-center gap-2 pt-1">
          <Btn>Voltar</Btn>
          <Btn primary>Enviar relatório</Btn>
        </div>
      </div>
    </Frame>
  );
}

/* ---------- Steps ---------- */

export type TutorialStep = {
  title: string;
  screen: React.ReactNode;
  tips: string[];
};

export const TUTORIAL_STEPS: TutorialStep[] = [
  {
    title: "Tela inicial",
    screen: <ScreenInicial />,
    tips: [
      "Digite seu RE — ele identifica você como responsável pelo preenchimento.",
      "Informe o ID da escala do SICOORDOP para o sistema baixar os dados automaticamente.",
      "Os últimos RE e escalas usados neste aparelho aparecem como sugestão.",
      "Use o botão CPP no topo para consultar/baixar o PDF do CPP a qualquer momento.",
    ],
  },
  {
    title: "Etapa 1 — Serviço e efetivo",
    screen: <ScreenEtapa1 />,
    tips: [
      "Escolha DEJEM ou DELEGADA (nada vem pré-selecionado, evite erros).",
      "Preencha o MAPA FORÇA SICOORDOP e a quantidade de oficiais/praças.",
      "Data e horário já vêm da escala baixada — confira antes de avançar.",
    ],
  },
  {
    title: "Etapa 2 — Encarregado",
    screen: <ScreenEtapa2 />,
    tips: [
      "Preencha posto, nome, RE e telefone do Encarregado.",
      "Assine no quadro — no celular ele abre em tela cheia.",
      "Se você também é o Chefe de Escala, marque a opção: a assinatura é reaproveitada.",
    ],
  },
  {
    title: "Etapa 3 — Integrantes",
    screen: <ScreenEtapa3 />,
    tips: [
      "Os policiais são importados da escala automaticamente.",
      "Toque no policial para expandir e preencher telefone + assinatura.",
      "Marque AUSENTE se o policial não compareceu — ele será filtrado das equipes.",
    ],
  },
  {
    title: "Etapa 4 — Ausências e ocorrências",
    screen: <ScreenEtapa4 />,
    tips: [
      "Se houver policial ausente, informe o número do Processo SEI.",
      "Descreva as principais ocorrências e atividades do serviço.",
      "Seja objetivo — este texto vai no PDF final.",
    ],
  },
  {
    title: "Etapa 5 — Alterações no turno",
    screen: <ScreenEtapa5 />,
    tips: [
      "Registre remanejamentos, trocas de CPP ou qualquer alteração da escala original.",
      "Existe um limite de caracteres para o texto caber no PDF.",
      "Se não houve alteração, pode deixar em branco.",
    ],
  },
  {
    title: "Etapa 6 — Distribuição das equipes",
    screen: <ScreenEtapa6 />,
    tips: [
      "Adicione as equipes e selecione os policiais que compõem cada uma (chips).",
      "Cada equipe pode ter seu próprio CPP — use o botão CPP na linha da equipe.",
      "Informe a viatura (o sistema sugere as já utilizadas antes).",
      "Se marcar 'Outro' em local de emprego, digite o CPP desejado.",
    ],
  },
  {
    title: "Revisão e envio",
    screen: <ScreenEtapaFinal />,
    tips: [
      "Confira todas as informações na tela de revisão.",
      "Preencha o PROTOCOLO DE RESULTADO antes de enviar.",
      "Após o envio, o protocolo (DEJ-… ou DEL-…) é gerado e você pode baixar o PDF.",
      "O rascunho fica salvo no aparelho — se sair, entre novamente com o mesmo RE e ID.",
    ],
  },
];
