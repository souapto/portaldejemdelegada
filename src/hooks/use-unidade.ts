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
    queryKey: [...UNIDADE_QUERY_KEY, slug ?? "auto"],
    queryFn: async () => {
      // 1) Usuário logado (admin): a identidade SEMPRE vem da unidade do perfil.
      //    Isso evita que um slug guardado no navegador (visita anterior a /55i,
      //    ?u=..., etc.) misture a identidade de outra unidade no painel.
      const { data: userData } = await supabase.auth.getUser();
      if (userData.user) {
        const { data: perfil } = await supabase
          .from("profiles")
          .select("unidade_id")
          .eq("id", userData.user.id)
          .maybeSingle();
        const unidadeId = (perfil as { unidade_id?: number } | null)?.unidade_id;
        if (unidadeId) {
          const data = await getConfiguracaoUnidade({ data: { id: unidadeId } });
          return data ? { ...defaultUnidade, ...data } : defaultUnidade;
        }
      }
      // 2) Visitante: slug no link (?u= ou /slug)
      if (slug) {
        const data = await getConfiguracaoUnidade({ data: { slug } });
        return data ? { ...defaultUnidade, ...data } : defaultUnidade;
      }
      // 3) unidade padrão
      const data = await getConfiguracaoUnidade({});
      return data ? { ...defaultUnidade, ...data } : defaultUnidade;
    },
    staleTime: 5 * 60 * 1000,
  });
}


