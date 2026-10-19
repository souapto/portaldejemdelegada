import {
  AlertTriangle,
  ArrowRight,
  Bike,
  Check,
  CheckCircle2,
  FileText,
  PenLine,
  ShieldCheck,
  UserCheck,
  Users,
} from "lucide-react";

const Frame = ({ children }: { children: React.ReactNode }) => (
  <div className="overflow-hidden rounded-lg border bg-background shadow-sm">
    <div className="flex items-center gap-1.5 border-b bg-muted/50 px-3 py-1.5">
      <span className="h-2.5 w-2.5 rounded-full bg-destructive/70" />
      <span className="h-2.5 w-2.5 rounded-full bg-warning/70" />
      <span className="h-2.5 w-2.5 rounded-full bg-success/70" />
      <span className="ml-2 truncate text-[10px] text-muted-foreground">Portal DEJEM e Delegada</span>
    </div>
    <div className="p-4 text-sm sm:p-5">{children}</div>
  </div>
);

const Field = ({ label, value, hint }: { label: string; value: string; hint?: string }) => (
  <div className="min-w-0 space-y-1">
    <div className="text-xs font-medium text-muted-foreground">{label}</div>
    <div className="break-words rounded-md border bg-muted/30 px-3 py-2 text-sm">{value}</div>
    {hint && <div className="text-[10px] text-muted-foreground">{hint}</div>}
  </div>
);

const Btn = ({ children, primary = false }: { children: React.ReactNode; primary?: boolean }) => (
  <div className={`inline-flex min-h-8 items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${primary ? "bg-primary text-primary-foreground" : "border bg-background"}`}>
    {children}
  </div>
);

const Chip = ({ children, tone = "default" }: { children: React.ReactNode; tone?: "default" | "primary" | "danger" | "success" }) => {
  const cls = {
    default: "bg-muted text-foreground",
    primary: "border border-primary/20 bg-primary/10 text-primary",
    danger: "border border-destructive/20 bg-destructive/10 text-destructive",
    success: "border border-success/20 bg-success/10 text-success",
  }[tone];
  return <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${cls}`}>{children}</span>;
};

export function ScreenInicial() {
  return (
    <Frame>
      <div className="mx-auto max-w-sm space-y-4">
        <div className="text-center">
          <h3 className="text-lg font-bold">Iniciar Relatório de Serviço</h3>
          <p className="mt-1 text-xs text-muted-foreground">Informe seu RE e o ID da escala.</p>
        </div>
        <Field label="Seu RE (responsável)" value="123456-0" hint="O rascunho será vinculado a este RE e aparelho." />
        <Field label="ID da Escala" value="8876285" hint="Número da escala no SICOORDOP." />
        <div className="flex flex-wrap justify-center gap-2 pt-1">
          <Btn><FileText className="h-3 w-3" /> Ver CPP</Btn>
          <Btn primary>Baixar escala e continuar <ArrowRight className="h-3 w-3" /></Btn>
        </div>
      </div>
    </Frame>
  );
}

export function ScreenIdentificacao() {
  return (
    <Frame>
      <div className="space-y-3">
        <h3 className="font-semibold">Etapa 1 — Identificação</h3>
        <div className="rounded-md border-2 border-primary bg-primary/5 px-3 py-2 text-xs">
          <div className="flex items-center gap-1.5 font-semibold"><ShieldCheck className="h-3.5 w-3.5" /> Serviço identificado: DEJEM</div>
          <div className="mt-1 text-muted-foreground">Tipo de DEJEM: RPM</div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Número da Escala" value="8876285" />
          <Field label="OPM" value="7º BPM/I" />
          <Field label="Data do Serviço" value="05/10/2026" />
          <Field label="Horário" value="18:00 às 02:00" />
        </div>
      </div>
    </Frame>
  );
}

export function ScreenEquipe() {
  const policiais = [
    { nome: "SILVA — 3º Sgt PM", re: "111111-1", encarregado: true, ausente: false },
    { nome: "OLIVEIRA — Cb PM", re: "222222-2", encarregado: false, ausente: false },
    { nome: "PEREIRA — Sd PM", re: "333333-3", encarregado: false, ausente: true },
  ];
  return (
    <Frame>
      <div className="space-y-3">
        <div><h3 className="font-semibold">Etapa 2 — Equipe</h3><p className="text-xs text-muted-foreground">Policiais importados automaticamente da escala.</p></div>
        {policiais.map((policial) => (
          <div key={policial.re} className="space-y-2 rounded-md border p-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0"><div className="truncate text-xs font-semibold">{policial.nome}</div><div className="text-[10px] text-muted-foreground">RE {policial.re}</div></div>
              {policial.ausente ? <Chip tone="danger"><AlertTriangle className="h-3 w-3" /> AUSENTE</Chip> : policial.encarregado ? <Chip tone="primary"><UserCheck className="h-3 w-3" /> Encarregado</Chip> : <Chip tone="success">Presente</Chip>}
            </div>
            {!policial.ausente && <div className="flex flex-wrap gap-2"><Chip>QRA: {policial.nome.split(" ")[0]}</Chip><Btn><PenLine className="h-3 w-3" /> Assinar</Btn></div>}
          </div>
        ))}
      </div>
    </Frame>
  );
}

export function ScreenHistorico() {
  return (
    <Frame>
      <div className="space-y-3">
        <h3 className="font-semibold">Etapa 3 — Histórico</h3>
        <div className="rounded-md border border-destructive/30 bg-destructive/5 p-3">
          <div className="flex items-center gap-2 text-xs font-semibold"><AlertTriangle className="h-3.5 w-3.5 text-destructive" /> 1 integrante marcado como ausente</div>
          <div className="mt-2"><Field label="Processo SEI Nº" value="2026-0.000.123/0000-00" /></div>
        </div>
        <Field label="Histórico das atividades desenvolvidas" value="Serviço transcorrido com patrulhamento e abordagens preventivas na área designada." />
      </div>
    </Frame>
  );
}

export function ScreenObservacoes() {
  return (
    <Frame>
      <div className="space-y-3">
        <h3 className="font-semibold">Etapa 4 — Observações</h3>
        <p className="text-xs font-medium">Alterações ou remanejamentos realizados durante o turno</p>
        <div className="min-h-20 rounded-md border bg-muted/30 px-3 py-3 text-xs">Às 22h, a Equipe 2 foi remanejada do CPP-3 para o CPP-5.</div>
        <div className="text-right text-[10px] text-muted-foreground">Campo opcional</div>
      </div>
    </Frame>
  );
}

export function ScreenDistribuicao() {
  return (
    <Frame>
      <div className="space-y-3">
        <h3 className="font-semibold">Etapa 5 — Distribuição</h3>
        <div className="rounded-md border border-success/40 bg-success/10 p-2 text-xs"><Check className="mr-1 inline h-3.5 w-3.5 text-success" /> <b>Escala RPM identificada:</b> modo Motos selecionado.</div>
        <div className="overflow-hidden rounded-md border-2 border-primary/40">
          <div className="flex items-center gap-2 bg-primary/10 p-3"><span className="grid h-8 w-8 place-items-center rounded-md bg-primary font-bold text-primary-foreground">1</span><div><b>Equipe 1</b><div className="text-[10px] text-muted-foreground">Um policial e um prefixo por moto</div></div></div>
          <div className="grid gap-2 p-3 sm:grid-cols-2"><Field label="Policial 1 + Moto 1" value="SILVA · M-12345" /><Field label="Policial 2 + Moto 2" value="OLIVEIRA · M-12346" /></div>
          <div className="px-3 pb-3"><Field label="Local da Equipe 1" value="CPP-3" /></div>
          <div className="flex flex-wrap gap-2 border-t p-3"><Btn><Users className="h-3 w-3" /> Adicionar policial + moto</Btn><Btn primary><Check className="h-3 w-3" /> Salvar Equipe 1</Btn></div>
        </div>
        <Btn primary><Bike className="h-3 w-3" /> Criar Equipe 2</Btn>
      </div>
    </Frame>
  );
}

export function ScreenMapa() {
  return (
    <Frame>
      <div className="space-y-3">
        <h3 className="font-semibold">Etapa 6 — Mapa Força</h3>
        <div className="grid grid-cols-2 gap-3"><Field label="MAPA FORÇA SICOORDOP" value="123456" /><Field label="PROTOCOLO DE RESULTADO" value="7890123" /></div>
        <div className="rounded-md border border-dashed p-3 text-xs"><b>Marcar SICOORDOP como indisponível</b><div className="mt-1 text-muted-foreground">Marque a opção e descreva o motivo. A justificativa entra no histórico.</div></div>
      </div>
    </Frame>
  );
}

export function ScreenRevisao() {
  return (
    <Frame>
      <div className="space-y-3 text-center">
        <CheckCircle2 className="mx-auto h-10 w-10 text-success" />
        <h3 className="font-semibold">Etapa 7 — Revisão</h3>
        <div className="rounded-md border bg-muted/30 p-3 text-left text-xs">Confira identificação, policiais, assinaturas, histórico, equipes e protocolos. Depois do envio não é possível editar.</div>
        <div className="flex justify-center gap-2 pt-1"><Btn>Editar</Btn><Btn primary><FileText className="h-3 w-3" /> Pré-visualizar PDF</Btn></div>
      </div>
    </Frame>
  );
}

export type TutorialStep = { title: string; screen: React.ReactNode; tips: string[] };

export const TUTORIAL_STEPS: TutorialStep[] = [
  { title: "Antes de começar", screen: <ScreenInicial />, tips: ["Digite seu RE e o ID da escala do SICOORDOP.", "O sistema baixa a escala, identifica o serviço e importa os policiais automaticamente.", "Se existir um rascunho neste aparelho, ele será retomado com o mesmo RE e ID.", "Use Ver CPP para consultar o documento correspondente ao serviço."] },
  { title: "Etapa 1 — Identificação", screen: <ScreenIdentificacao />, tips: ["O tipo e o grupo vêm da versão mais recente da escala.", "Quando a escala não tem classificação, selecione a categoria disponível.", "Confira número, OPM, data e horário antes de avançar."] },
  { title: "Etapa 2 — Equipe", screen: <ScreenEquipe />, tips: ["Confira os policiais importados e complete QRA, telefone e assinatura.", "Marque o encarregado correto; ele não precisa ser o policial mais antigo.", "Marque AUSENTE quando necessário. O ausente não poderá entrar na distribuição.", "Na folha da escala, a assinatura só aparece se o RE selecionado for o comandante identificado no PDF; caso contrário, o campo original fica em branco."] },
  { title: "Etapa 3 — Histórico", screen: <ScreenHistorico />, tips: ["Descreva as atividades e ocorrências do serviço de forma objetiva.", "Se houver ausente, informe o número do Processo SEI da parte confeccionada.", "A ausência marcada na Equipe aparece aqui para conferência."] },
  { title: "Etapa 4 — Observações", screen: <ScreenObservacoes />, tips: ["Registre remanejamentos, trocas de CPP ou alterações feitas durante o turno.", "Se não houve alteração, deixe o campo em branco.", "O texto possui limite para caber corretamente no PDF."] },
  { title: "Etapa 5 — Distribuição", screen: <ScreenDistribuicao />, tips: ["Em viatura de quatro rodas, uma equipe pode receber vários policiais.", "Em RPM, cada linha corresponde a uma moto, com um policial e um prefixo.", "Cada equipe RPM começa com duas motos; use Adicionar policial + moto quando precisar.", "Escolha um local compartilhado, salve a equipe e então crie Equipe 2, Equipe 3 e seguintes."] },
  { title: "Etapa 6 — Mapa Força", screen: <ScreenMapa />, tips: ["Informe o MAPA FORÇA e o PROTOCOLO DE RESULTADO.", "Se o SICOORDOP estiver indisponível, marque a opção e escreva a justificativa.", "Os números ou a justificativa aparecem no PDF final."] },
  { title: "Etapa 7 — Revisão e envio", screen: <ScreenRevisao />, tips: ["Use Editar em qualquer bloco para voltar diretamente à etapa necessária.", "Abra a prévia e confira o PDF unificado antes de confirmar o envio.", "Após enviar, baixe o PDF final; qualquer correção exigirá exclusão pelo administrador e novo preenchimento."] },
];
