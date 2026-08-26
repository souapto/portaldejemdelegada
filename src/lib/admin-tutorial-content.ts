/**
 * ============================================================================
 * CONTEÚDO DO TUTORIAL DO PAINEL ADMINISTRATIVO
 * ============================================================================
 *
 * ⚠️  MANUTENÇÃO OBRIGATÓRIA:
 * Sempre que uma nova funcionalidade for adicionada ao painel administrativo,
 * adicione (ou atualize) uma entrada correspondente neste arquivo. Este é o
 * único lugar em que o tutorial é definido — a página /admin/tutorial faz
 * apenas o `map` deste array.
 *
 * Cada seção deve ser escrita em linguagem simples, para um usuário leigo
 * conseguir entender o que a função faz e como usar em poucos segundos.
 * ============================================================================
 */

import {
  BarChart3,
  CalendarClock,
  ClipboardList,
  FileStack,
  FolderTree,
  Layers,
  MapPin,
  Settings2,
  ShieldCheck,
  Smartphone,
  Tags,
  Trash2,
  Users,
  Workflow,
  type LucideIcon,
} from "lucide-react";

export type TutorialSection = {
  id: string;
  icon: LucideIcon;
  title: string;
  summary: string;
  steps: string[];
  warnings?: string[];
  relatedRoute?: string;
};

export const TUTORIAL_LAST_UPDATED = "26/08/2026";

export const TUTORIAL_SECTIONS: TutorialSection[] = [
  {
    id: "fluxo-geral",
    icon: Workflow,
    title: "Visão geral do fluxo",
    summary:
      "Entenda em 4 passos como o sistema funciona, do envio da escala até o arquivamento do relatório.",
    steps: [
      "O administrador envia o PDF da escala oficial no menu 'Escalas Importadas'.",
      "O policial acessa o portal, informa o RE e o ID da escala e o sistema preenche automaticamente os dados a partir do PDF enviado.",
      "O policial preenche os campos restantes (equipes, histórico, protocolos) e assina no próprio dispositivo. O relatório é enviado ao painel.",
      "O relatório fica disponível em 'Relatórios Recebidos' por 1 ano. Depois desse prazo é excluído automaticamente pelo sistema.",
    ],
  },
  {
    id: "escalas",
    icon: CalendarClock,
    title: "Escalas Importadas",
    summary:
      "Aqui você envia os PDFs das escalas para que os policiais consigam preenchê-las no portal.",
    steps: [
      "Clique em 'Nova escala' para enviar um ou vários PDFs de uma vez.",
      "O sistema identifica o ID da escala pelo nome do arquivo (ex: 17JUL26_8634251_DAS 17H00 ÀS 01H00.pdf).",
      "Se enviar uma versão atualizada da mesma escala, acrescente ' 1', ' 2', ' 3'... no final do nome. O número maior sempre é a versão mais recente.",
      "Para substituir uma escala, basta enviar outro arquivo com o mesmo ID e um sufixo numérico maior.",
    ],
    warnings: [
      "O nome do arquivo que você enviar aqui será o mesmo nome do PDF final baixado do relatório. Mantenha o padrão correto.",
    ],
    relatedRoute: "/admin/escalas",
  },
  {
    id: "grupos-escalas",
    icon: FolderTree,
    title: "Grupos de Escalas",
    summary:
      "Agrupe escalas relacionadas (por operação, data ou batalhão) para facilitar publicação em lote.",
    steps: [
      "Crie um grupo com um nome descritivo (ex: 'Operação Pancadão - 17JUL').",
      "Adicione as escalas do grupo pelo botão 'Adicionar escala'.",
      "Use o grupo para baixar ou publicar várias escalas de uma só vez.",
    ],
    relatedRoute: "/admin/escala-grupos",
  },
  {
    id: "relatorios",
    icon: FileStack,
    title: "Relatórios Recebidos",
    summary:
      "Consulte, filtre, baixe e exclua todos os relatórios enviados pelos policiais.",
    steps: [
      "Use os filtros no topo (RE, ID, período, tipo de serviço) para encontrar relatórios específicos.",
      "Use o filtro 'Categoria DEJEM' para selecionar uma ou várias categorias cadastradas em Subtipos DEJEM (ex.: Fórum, Mercadão). Ele fica desativado quando o tipo escolhido é Delegada.",
      "Use o filtro de status de download (Todos / Novos / Baixados) para ver rapidamente o que ainda não foi baixado.",
      "Clique em um relatório para ver detalhes, visualizar o PDF final e conferir as assinaturas. O botão 'Voltar' retorna para a lista exatamente como você deixou (filtros e página preservados).",
      "Use 'Baixar ZIP (filtro atual)' para gerar um ZIP com vários relatórios de uma vez (limite: 5000 relatórios por download). Os PDFs vêm separados em pastas por categoria (ex.: FORUM/, MERCADAO/, SEM_CATEGORIA/).",
      "Exportações em CSV e PDF da lista seguem exatamente os mesmos filtros que estiverem aplicados.",
      "Se um relatório precisar ser removido, use o botão de excluir (ação irreversível).",
    ],
    warnings: [
      "'Data suspeita' é um alerta amarelo que aparece quando a data do serviço preenchida pelo policial está há mais de 7 dias no passado. Não bloqueia o envio — apenas sinaliza para conferência.",
      "O selo 'NOVO' indica que nenhum administrador baixou aquele PDF ainda. Após baixar (individual ou por ZIP), o selo muda para 'Baixado' com a data do último download.",
      "O nome do PDF baixado segue o nome do arquivo da escala enviada pelo administrador. Se o relatório não tiver escala vinculada, o nome é montado com os dados preenchidos pelo policial.",
    ],
    relatedRoute: "/admin/relatorios",
  },
  {
    id: "estatisticas",
    icon: BarChart3,
    title: "Dashboard e Estatísticas",
    summary:
      "Bloco principal com indicadores em tempo real do que está sendo enviado pelo efetivo.",
    steps: [
      "O bloco 'Hoje' mostra quantos relatórios chegaram desde 00h.",
      "'7 dias' e 'Mês atual' mostram o volume nos últimos 7 dias e no mês corrente.",
      "'DEJEM' e 'Delegada' separam o total por tipo de serviço.",
      "O gráfico 'Volume por mês' compara DEJEM x DELEGADA ao longo do tempo.",
      "'Top 10 OPMs' mostra as unidades com mais relatórios recebidos.",
    ],
    relatedRoute: "/admin/estatisticas",
  },
  {
    id: "tipos-servico",
    icon: Tags,
    title: "Tipos de Serviço (Subtipos DEJEM)",
    summary:
      "Configure os subtipos de serviço DEJEM que aparecerão para o policial durante o preenchimento.",
    steps: [
      "Clique em 'Novo subtipo' e informe o nome (ex: 'Pancadão', 'Ronda Escolar').",
      "Ative ou desative subtipos conforme a necessidade da corporação.",
      "Os subtipos ativos aparecem no formulário do policial na Etapa 1.",
    ],
    relatedRoute: "/admin/dejem-subtipos",
  },
  {
    id: "cpp-locais",
    icon: MapPin,
    title: "Locais de Emprego (CPP)",
    summary:
      "Cadastre os locais CPP (CPP-1, CPP-2, ...) que aparecem no seletor 'Local de Emprego' da Etapa 6.",
    steps: [
      "Escolha o tipo de serviço (DEJEM ou DELEGADA).",
      "Adicione os locais na ordem que devem aparecer.",
      "Ative ou desative locais sem precisar excluí-los.",
    ],
    relatedRoute: "/admin/cpp-locais",
  },
  {
    id: "cpp-docs",
    icon: Layers,
    title: "Documentos CPP",
    summary:
      "Envie os PDFs de referência de cada CPP, separados por grupo DEJEM e DELEGADA.",
    steps: [
      "Entre em 'CPP DEJEM' ou 'CPP DELEGADA'.",
      "Envie o PDF com o nome do CPP e o horário correspondente.",
      "Esses documentos ficam disponíveis para consulta interna e para anexo automático nos relatórios.",
    ],
    relatedRoute: "/admin/cpp",
  },
  {
    id: "usuarios",
    icon: Users,
    title: "Administradores",
    summary:
      "Gerencie quem tem acesso ao painel administrativo.",
    steps: [
      "Clique em 'Novo administrador' e informe o e-mail.",
      "O usuário receberá acesso ao painel no próximo login.",
      "Você pode revogar o acesso a qualquer momento pelo mesmo menu.",
    ],
    warnings: [
      "Apenas administradores conseguem ver relatórios, escalas e configurações. Policiais comuns nunca veem a tela de login.",
    ],
    relatedRoute: "/admin/usuarios",
  },
  {
    id: "identidade",
    icon: Settings2,
    title: "Identidade da Unidade",
    summary:
      "Personalize nome, sigla, logotipo e textos do sistema — usado quando o sistema é replicado em outro batalhão.",
    steps: [
      "Abra 'Identidade da Unidade' e altere o nome da unidade, a sigla e o logotipo exibido no portal e no painel.",
      "As alterações valem imediatamente para todas as telas, sem precisar mexer no código.",
      "Ao replicar o sistema para outra unidade, o primeiro acesso é feito pela página /bootstrap, que cria o primeiro administrador e define a identidade daquela instância.",
    ],
    warnings: [
      "Cada unidade roda em uma instância independente: os relatórios de um batalhão nunca aparecem no painel de outro.",
    ],
    relatedRoute: "/admin/configuracoes",
  },
  {
    id: "navegacao",
    icon: Workflow,
    title: "Navegação no painel",
    summary:
      "Atalhos que facilitam circular entre as telas do painel administrativo.",
    steps: [
      "O botão 'Voltar' navega para a página anterior dentro do painel, preservando filtros e paginação.",
      "As trilhas (breadcrumbs) no topo mostram onde você está e permitem subir um nível.",
      "O sino de notificações avisa sobre novos relatórios recebidos.",
      "O botão de tema alterna entre claro e escuro e fica salvo no seu navegador.",
    ],
  },
  {
    id: "expurgo",
    icon: Trash2,
    title: "Expurgo automático (1 ano)",
    summary:
      "O sistema apaga automaticamente relatórios com mais de 1 ano, cumprindo a política de retenção.",
    steps: [
      "Nenhuma ação é necessária — a limpeza roda diariamente de forma automática.",
      "Se precisar manter um relatório por mais tempo, baixe-o antes do vencimento.",
    ],
  },
  {
    id: "seguranca",
    icon: ShieldCheck,
    title: "Segurança e integridade",
    summary:
      "Recursos que garantem que o relatório é autêntico e não foi adulterado.",
    steps: [
      "Cada relatório recebe um hash SHA-256 no momento do envio.",
      "As assinaturas são vinculadas ao dispositivo em que o preenchimento começou — trocar de aparelho invalida as assinaturas.",
      "RE duplicado na mesma equipe é bloqueado automaticamente.",
      "Datas de serviço fora da janela permitida são recusadas ou marcadas como 'suspeitas'.",
    ],
  },
  {
    id: "mobile",
    icon: Smartphone,
    title: "Dicas para o policial (uso mobile)",
    summary:
      "Como orientar o efetivo a preencher pelo celular sem erros.",
    steps: [
      "Comece e termine o preenchimento no mesmo dispositivo — trocar de aparelho faz o sistema pedir assinaturas novamente.",
      "Se sair no meio do preenchimento, ao voltar informe o RE e o ID da escala — o sistema retoma exatamente na etapa em que parou.",
      "A etapa de efetivo (quantidade de policiais e viaturas) foi removida: o sistema conta oficiais e praças automaticamente pela lista da equipe.",
      "Na etapa Equipe, o QRA pode ter mais de um nome: basta tocar em vários pedaços do nome (inclusive DA, DE, DOS) — tocar de novo remove.",
      "O telefone informado pelo encarregado fica salvo no navegador do aparelho e é preenchido automaticamente nas próximas vezes.",
      "As escalas são sempre as oficiais já cadastradas pelo administrador — o anexo manual de escala foi desativado.",
      "Antes de enviar aparece uma confirmação: o envio é definitivo e deve ser feito somente ao final do serviço.",
      "No topo da tela inicial existe um botão 'Tutorial' com PDF ilustrado para os policiais.",
    ],
  },
  {
    id: "log-parse",
    icon: ClipboardList,
    title: "Log de Extração de Escalas",
    summary:
      "Diagnóstico de problemas quando o sistema não conseguiu extrair dados de uma escala em PDF.",
    steps: [
      "Acesse quando um policial reclamar que os dados da escala não foram preenchidos automaticamente.",
      "Veja qual regex falhou e quais campos ficaram vazios.",
      "Reenvie a escala corrigida em 'Escalas Importadas' se o PDF estiver corrompido ou fora do padrão.",
    ],
    relatedRoute: "/admin/parse-log",
  },
];
