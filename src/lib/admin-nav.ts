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
  Tags,
  Users,
} from "lucide-react";
import type { NavGroup, NavItem } from "@/components/portal-shell";

export const ADMIN_OPERACAO: NavItem[] = [
  { title: "Visão Geral", url: "/admin", icon: LayoutDashboard },
  { title: "Relatórios Recebidos", url: "/admin/relatorios", icon: FileStack },
  { title: "Escalas Importadas", url: "/admin/escalas", icon: CalendarClock },
  { title: "Estatísticas", url: "/admin/estatisticas", icon: BarChart3 },
];

export const ADMIN_CADASTROS: NavItem[] = [
  { title: "Grupos de Escalas", url: "/admin/escala-grupos", icon: FolderTree },
  { title: "Tipos de Serviço", url: "/admin/dejem-subtipos", icon: Tags },
  { title: "Locais de Emprego (CPP)", url: "/admin/cpp-locais", icon: MapPin },
  { title: "Documentos CPP", url: "/admin/cpp", icon: Layers },
  { title: "Log de Importação", url: "/admin/parse-log", icon: FileSearch },
];

export const ADMIN_SISTEMA: NavItem[] = [
  { title: "Administradores", url: "/admin/usuarios", icon: Users },
  { title: "Identidade da Unidade", url: "/admin/configuracoes", icon: Settings2 },
  { title: "Tutorial do Painel", url: "/admin/tutorial", icon: BookOpen },
];

export const ADMIN_UNIDADES: NavItem = {
  title: "Unidades (Batalhões)",
  url: "/admin/unidades",
  icon: Building2,
};

/** Descrições usadas nos cartões de atalho da Visão Geral. */
export const ADMIN_NAV_DESCRICOES: Record<string, string> = {
  "/admin": "Painel inicial com indicadores e pendências do dia.",
  "/admin/relatorios": "Consulte, filtre, baixe e gerencie os relatórios enviados.",
  "/admin/escalas": "Gerencie as escalas atuais e anteriores importadas no sistema.",
  "/admin/estatisticas": "Indicadores, gráficos e rankings de produtividade.",
  "/admin/escala-grupos": "Organize escalas em grupos para facilitar a publicação.",
  "/admin/dejem-subtipos": "Configure os tipos e subtipos de serviço disponíveis.",
  "/admin/cpp-locais": "Cadastre e edite os locais CPP por tipo de serviço.",
  "/admin/cpp": "PDFs de CPP por grupo (DEJEM e DELEGADA), com nome e horário.",
  "/admin/parse-log": "Histórico de leitura automática das escalas importadas.",
  "/admin/usuarios": "Crie e administre as contas de administradores.",
  "/admin/configuracoes": "Nome, cores, logo e rodapé exibidos ao efetivo.",
  "/admin/tutorial": "Guia rápido, em linguagem simples, de cada função.",
  "/admin/unidades": "Cadastre e ative outras unidades atendidas pelo portal.",
};

export function adminNavGroups(superAdmin: boolean): NavGroup[] {
  return [
    { label: "Operação", items: ADMIN_OPERACAO },
    { label: "Cadastros", items: ADMIN_CADASTROS },
    {
      label: "Sistema",
      items: superAdmin ? [...ADMIN_SISTEMA, ADMIN_UNIDADES] : ADMIN_SISTEMA,
    },
  ];
}
