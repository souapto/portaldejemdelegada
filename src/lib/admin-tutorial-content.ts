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
  Building2,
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

export const TUTORIAL_LAST_UPDATED = "04/12/2026";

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
      "O policial confere o serviço identificado, escolhe o encarregado, completa assinaturas, histórico, equipes e protocolos. Em RPM, organiza uma moto e um policial por linha.",
      "Relatórios recebidos ficam armazenados por 6 meses a partir do envio; escalas, por 90 dias. Depois de cada prazo são excluídos automaticamente pelo sistema.",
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
      "Ao importar uma atualização vigente, o sistema avisa que ela substituiu a versão anterior, que permanece no histórico até o prazo de retenção.",
      "Confira a categoria e os destaques Nova ou Atualizada antes de abrir a escala. O download em lote baixa PDFs separados, sem unir os documentos.",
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
      "Escolha o grupo ao importar escalas DEJEM em Escalas Importadas.",
      "O grupo pertence ao seu batalhão. Outra unidade pode ter um grupo com o mesmo nome.",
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
      "Para excluir, abra os detalhes do relatório e confirme a exclusão definitiva; não existe exclusão na lista.",
      "Os filtros rápidos Não baixados, Com ausentes, Recebidos hoje e Data suspeita podem ser combinados. A categoria DEJEM ou Delegada aparece no resumo; ausências só aparecem quando existem policiais marcados como ausentes.",
      "A linha inteira fica verde enquanto o relatório é novo e cinza depois do download.",
      "Nos detalhes, Baixar Relatório baixa o PDF final. Baixar Escala e Imprimir ficam no menu Mais opções.",
      "O painel mostra o filtro ativo e a quantidade encontrada. Use 'Limpar filtro' para voltar à lista completa.",
    ],
    warnings: [
      "'Data suspeita' é um alerta amarelo que aparece quando a data do serviço preenchida pelo policial está há mais de 7 dias no passado. Não bloqueia o envio — apenas sinaliza para conferência.",
      "O selo 'NOVO' indica que nenhum administrador baixou aquele PDF ainda. Após baixar (individual ou por ZIP), o selo muda para 'Baixado' com a data do último download.",
      "O nome do PDF baixado segue o nome do arquivo da escala enviada pelo administrador. Se o relatório não tiver escala vinculada, o nome é montado com os dados preenchidos pelo policial.",
    ],
    relatedRoute: "/admin/relatorios",
  },
  {
    id: "completar-escala",
    icon: FileStack,
    title: "Completar relatório com a escala",
    summary: "Inclua a escala faltante sem refazer as páginas assinadas do relatório recebido.",
    steps: [
      "Abra os detalhes do relatório. Se a escala já estiver cadastrada, use Completar PDF com escala cadastrada e confirme.",
      "Se faltar a escala, use Anexar escala e completar PDF. O PDF deve corresponder ao ID e ao batalhão do relatório.",
      "O PDF final fica com a escala primeiro e o relatório assinado em seguida. Baixar Relatório, visualização e impressão usam o documento atualizado.",
    ],
    warnings: ["A assinatura na folha da escala só é aplicada quando o RE corresponde ao comandante identificado. Em dúvida, o campo permanece em branco. Equipes, ausências, datas e páginas já assinadas são preservadas."],
    relatedRoute: "/admin/relatorios",
  },
  {
    id: "estatisticas",
    icon: BarChart3,
    title: "Dashboard e Estatísticas",
    summary:
      "Bloco principal com indicadores em tempo real do que está sendo enviado pelo efetivo.",
    steps: [
      "Clique em 'Recebidos hoje', 'Ainda não baixados' ou 'Data suspeita' para abrir diretamente a lista com aquele filtro aplicado.",
      "O bloco 'Hoje' considera o horário de Brasília e mostra quantos relatórios chegaram desde 00h.",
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
      "Configure as categorias DEJEM usadas na identificação, nos filtros e nas pastas de download.",
    steps: [
      "Clique em 'Novo subtipo' e informe o nome (ex.: RPM, Fórum ou Ronda Escolar).",
      "Ative ou desative subtipos conforme a necessidade da corporação.",
      "Use Editar para alterar nome e ordem. Ao renomear, os relatórios anteriores da mesma unidade acompanham a nova categoria.",
      "O sistema identifica a categoria pela versão mais recente da escala; a seleção manual só aparece quando essa classificação não existe.",
    ],
    relatedRoute: "/admin/dejem-subtipos",
  },
  {
    id: "cpp-locais",
    icon: MapPin,
    title: "Locais para as Equipes (CPP)",
    summary:
      "Gerencie as opções que o policial escolhe no campo 'Local de Emprego' ao montar uma equipe.",
    steps: [
      "Escolha o tipo de serviço (DEJEM ou DELEGADA).",
      "Use Editar para alterar o nome e a ordem; ative ou desative opções sem precisar excluí-las.",
      "Ao criar um Documento CPP, um local ativo com o mesmo nome é criado aqui automaticamente.",
      "Depois da criação, documento e local são independentes: editar ou excluir um não altera o outro.",
    ],
    relatedRoute: "/admin/cpp-locais",
  },
  {
    id: "cpp-docs",
    icon: Layers,
    title: "Documentos CPP",
    summary:
      "Envie os PDFs que o policial consulta pelo botão 'Ver CPP', separados por grupo DEJEM e Delegada.",
    steps: [
      "Entre em 'CPP DEJEM' ou 'CPP DELEGADA'.",
      "Envie o PDF com o nome e o grupo correspondentes. O arquivo fica disponível para consulta no preenchimento.",
      "Ao criar o documento, o sistema também cria automaticamente um Local para as Equipes com o mesmo nome, grupo e unidade.",
      "Documento é o PDF consultado; Local para as Equipes é a opção selecionada na distribuição. Após a criação, os dois podem ser editados separadamente.",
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
      "Clique em 'Novo administrador' e informe nome, login e senha.",
      "A conta fica vinculada à unidade escolhida e só enxerga os dados permitidos para ela.",
      "Você pode revogar o acesso a qualquer momento pelo mesmo menu.",
    ],
    warnings: [
      "Uma conta administrativa de unidade não deve ser confundida com a conta do administrador geral.",
    ],
    relatedRoute: "/admin/usuarios",
  },
  {
    id: "unidades",
    icon: Building2,
    title: "Unidades e links de acesso",
    summary:
      "Crie e organize as unidades atendidas, cada uma com dados, administradores e identidade próprios.",
    steps: [
      "A gestão de Unidades (Batalhões) é exclusiva do superadministrador. Cadastre o batalhão e escolha um identificador livre.",
      "A lista mostra o endereço completo de cada unidade. Use Copiar link para divulgar ou Abrir portal para conferir. Exemplo fictício: https://portaldejemdelegada.lovable.app/batalhao-exemplo.",
      "O endereço aparece durante a criação e após o cadastro. Unidade sem identificador mostra Sem link configurado; unidades inativas não permitem iniciar preenchimentos.",
      "O policial usa esse link para abrir a identidade correta sem precisar escolher a unidade.",
      "Vincule os administradores à unidade correspondente para manter relatórios, escalas e configurações separados.",
      "Use o link atual enquanto prepara uma nova identidade; a configuração visual não altera o endereço já divulgado.",
    ],
    warnings: [
      "Confirme a unidade antes de criar uma conta administrativa. A separação impede que dados de unidades diferentes sejam misturados.",
    ],
    relatedRoute: "/admin/unidades",
  },
  {
    id: "identidade",
    icon: Settings2,
    title: "Identidade da Unidade",
    summary:
      "Personalize nome, sigla, logotipo e textos exibidos no link de cada unidade.",
    steps: [
      "Abra 'Identidade da Unidade' e altere o nome da unidade, a sigla e o logotipo exibido no portal e no painel.",
      "As alterações valem imediatamente para todas as telas, sem precisar mexer no código.",
      "Na preparação de uma nova instalação, /bootstrap cria a configuração inicial e o primeiro administrador; depois, a gestão acontece pelo painel.",
    ],
    warnings: [
      "A identidade e os dados obedecem ao vínculo da unidade. Confira o link antes de divulgá-lo ao efetivo.",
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
    title: "Expurgo automático (relatórios: 6 meses)",
    summary:
      "O sistema guarda os relatórios recebidos e seus PDFs por 6 meses a partir do envio. As escalas continuam sendo guardadas por 90 dias.",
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
      "O serviço, o grupo e os policiais vêm da versão mais recente da escala. A seleção manual só aparece quando não há classificação.",
      "Na etapa Equipe, o QRA pode ter mais de um nome: basta tocar em vários pedaços do nome (inclusive DA, DE, DOS) — tocar de novo remove.",
      "O telefone informado pelo encarregado fica salvo no navegador do aparelho e é preenchido automaticamente nas próximas vezes.",
      "Se a escala não estiver cadastrada, o policial pode anexar o PDF durante o preenchimento. Sem anexo, o relatório pode ser enviado com pendência.",
      "SICOORDOP indisponível exige confirmação antes de bloquear os campos; Reativar campos desfaz essa marcação.",
      "Na primeira tentativa de avançar com policiais presentes sem equipe, aparece um alerta. A partir da segunda, é permitido continuar; ausentes não precisam ser distribuídos.",
      "Em RPM, cada equipe começa com duas motos. O policial informa um policial e um prefixo em cada linha, escolhe o local compartilhado, salva e então cria a próxima equipe.",
      "Antes de enviar aparece uma confirmação: o envio é definitivo e deve ser feito somente ao final do serviço.",
      "No topo da tela inicial existe o botão 'Tutorial', com este fluxo ilustrado e atualizado.",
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
      "Confira o ID, a quantidade esperada, a quantidade extraída e a mensagem registrada para localizar a falha.",
      "Reenvie uma versão mais recente em 'Escalas Importadas' se o PDF estiver corrompido ou fora do padrão.",
      "Se o PDF estiver correto e continuar sem importar policiais, registre o ID e encaminhe o diagnóstico para correção do leitor.",
    ],
    relatedRoute: "/admin/parse-log",
  },
];
