import {
  BarChart3,
  BookOpen,
  Building2,
  CalendarClock,
  FileStack,
  FolderTree,
  Layers,
  FileSearch,
  LayoutDashboard,
  MapPin,
  Settings2,
  SlidersHorizontal,
  Tags,
  Users,
} from "lucide-react";
import type { NavGroup, NavItem } from "@/components/portal-shell";

/** Itens do dia a dia — únicos exibidos na navegação principal. */
export const ADMIN_OPERACAO: NavItem[] = [
  { title: "Visão Geral", url: "/admin", icon: LayoutDashboard, description: "Pendências, números e acessos do dia." },
  { title: "Relatórios Recebidos", url: "/admin/relatorios", icon: FileStack, description: "Consulte, baixe ou exclua relatórios." },
  { title: "Escalas Importadas", url: "/admin/escalas", icon: CalendarClock, description: "Veja as escalas atuais e anteriores." },
  { title: "Estatísticas", url: "/admin/estatisticas", icon: BarChart3, description: "Acompanhe resultados e produtividade." },
];

/** Hub que reúne todos os cadastros e ajustes do sistema. */
export const ADMIN_CONFIG_HUB: NavItem = {
  title: "Configurações",
  url: "/admin/config",
  icon: SlidersHorizontal,
  description: "Cadastros, contas e identidade do portal.",
};

export const ADMIN_CADASTROS: NavItem[] = [
  { title: "Grupos de Escalas", url: "/admin/escala-grupos", icon: FolderTree, description: "Organize as escalas publicadas." },
  { title: "Tipos de Serviço", url: "/admin/dejem-subtipos", icon: Tags, description: "Edite as opções DEJEM do formulário." },
  { title: "Locais para as Equipes (CPP)", url: "/admin/cpp-locais", icon: MapPin, description: "Edite os locais escolhidos pelas equipes." },
  { title: "Documentos CPP", url: "/admin/cpp", icon: Layers, description: "Publique os PDFs exibidos em Ver CPP." },
  { title: "Log de Importação", url: "/admin/parse-log", icon: FileSearch, description: "Confira a leitura automática das escalas." },
];

export const ADMIN_SISTEMA: NavItem[] = [
  { title: "Administradores", url: "/admin/usuarios", icon: Users, description: "Crie e gerencie acessos administrativos." },
  { title: "Identidade da Unidade", url: "/admin/configuracoes", icon: Settings2, description: "Altere nome, cores, logo e rodapé." },
  { title: "Tutoriais", url: "/admin/tutorial", icon: BookOpen, description: "Baixe os tutoriais em PDF do policial e do administrador." },
];

export const ADMIN_UNIDADES: NavItem = {
  title: "Unidades (Batalhões)",
  url: "/admin/unidades",
  icon: Building2,
  description: "Cadastre e ative unidades atendidas.",
};

/** Descrições usadas nos cartões de atalho e nos cabeçalhos das telas. */
export const ADMIN_NAV_DESCRICOES: Record<string, string> = {
  "/admin": "Painel inicial com indicadores e pendências do dia.",
  "/admin/relatorios": "Consulte, filtre, baixe e gerencie os relatórios enviados.",
  "/admin/escalas": "Gerencie as escalas atuais e anteriores importadas no sistema.",
  "/admin/estatisticas": "Indicadores, gráficos e rankings de produtividade.",
  "/admin/config": "Cadastros, contas e ajustes do portal em um só lugar.",
  "/admin/escala-grupos": "Organize escalas em grupos para facilitar a publicação.",
  "/admin/dejem-subtipos": "Configure os tipos e subtipos de serviço disponíveis.",
  "/admin/cpp-locais": "Opções de Local de Emprego escolhidas em cada equipe do relatório.",
  "/admin/cpp": "PDFs exibidos em Ver CPP; cada novo documento também cria um local para as equipes.",
  "/admin/parse-log": "Histórico de leitura automática das escalas importadas.",
  "/admin/usuarios": "Crie e administre as contas de administradores.",
  "/admin/configuracoes": "Nome, cores, logo e rodapé exibidos ao efetivo.",
  "/admin/tutorial": "Guia rápido, em linguagem simples, de cada função.",
  "/admin/unidades": "Cadastre e ative outras unidades atendidas pelo portal.",
};

/**
 * Navegação principal (barra lateral): apenas 4 destinos do dia a dia
 * + o hub de Configurações. O resto vive dentro do hub.
 */
export function adminNavGroups(_superAdmin: boolean): NavGroup[] {
  return [
    { label: "Acompanhar", items: ADMIN_OPERACAO },
    { label: "Administrar", items: [ADMIN_CONFIG_HUB] },
  ];
}

/** Todas as telas — usada pela busca rápida e pelo hub de Configurações. */
export function adminNavGroupsCompletos(superAdmin: boolean): NavGroup[] {
  return [
    { label: "Operação", items: ADMIN_OPERACAO },
    { label: "Cadastros", items: ADMIN_CADASTROS },
    {
      label: "Sistema",
      items: superAdmin ? [...ADMIN_SISTEMA, ADMIN_UNIDADES] : ADMIN_SISTEMA,
    },
  ];
}
