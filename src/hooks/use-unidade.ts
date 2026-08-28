import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { getConfiguracaoUnidade } from "@/lib/unidade.functions";
import type { ConfiguracaoUnidade } from "@/lib/unidade.functions";
import { getUnidadeSlug } from "@/lib/unidade-slug";

export const UNIDADE_QUERY_KEY = ["configuracao-unidade"];


export const defaultUnidade: ConfiguracaoUnidade = {
  id: 1,
  nome_portal: "Portal DEJEM/Delegada",
  nome_unidade_curto: "7º BC",
  nome_unidade_longo: "7º Batalhão de Polícia Militar do Interior",
  subtitulo: "Sistema de Relatórios de Serviço",
  descricao:
    "Sistema institucional para preenchimento e consulta de relatórios de serviço da DEJEM e da Atividade Delegada.",
  logo_url: null,
  favicon_url: null,
  cor_principal: "#3b82f6",
  rodape: "7º Batalhão de Polícia Militar do Interior",
  email_contato: null,
  slug: "unidade-1",
  ativo: true,
  atualizado_em: new Date().toISOString(),
};

export function useUnidade() {
  const slug = getUnidadeSlug();
  return useQuery({
    queryKey: [...UNIDADE_QUERY_KEY, slug ?? "padrao"],
    queryFn: async () => {
      const data = await getConfiguracaoUnidade({ data: slug ? { slug } : {} });
      return data ? { ...defaultUnidade, ...data } : defaultUnidade;
    },
    staleTime: 5 * 60 * 1000,
  });
}

