import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { resumoPosse, mesmoResponsavel } from "@/lib/unidade-isolamento";

const chaveSchema = z.object({
  numero_escala: z.string().trim().min(1).max(50),
  unidade_slug: z.string().optional(),
  device_id: z.string().min(8).max(128).optional(),
});

const iniciarSchema = z.object({
  numero_escala: z.string().trim().min(1).max(50),
  unidade_slug: z.string().optional(),
  re: z.string().trim().min(1).max(30),
  device_id: z.string().trim().min(8).max(128),
});

const salvarSchema = z.object({
  numero_escala: z.string().trim().min(1).max(50),
  unidade_slug: z.string().optional(),
  payload: z.record(z.string(), z.unknown()),
  etapa: z.number().int().min(0).max(20),
  device_id: z.string().trim().min(8).max(128),
  re: z.string().trim().min(1).max(30).optional(),
});

type PosseEvento = {
  em: string;
  tipo: "criado" | "posse_trocada" | "aparelho_trocado";
  re_anterior?: string | null;
  re_novo: string;
  device_anterior?: string | null;
  device_novo: string;
  assinaturas_apagadas?: boolean;
};

/**
 * Inicia (ou retoma) um rascunho. Regras:
 *  - Se a escala já foi enviada como relatório final → bloqueia.
 *  - Se não há rascunho → cria novo com este RE + device_id.
 *  - Se há rascunho e device_id bate → apenas retoma.
 *  - Se há rascunho e device_id NÃO bate → troca de posse:
 *      * limpa assinaturas do payload (chefe + integrantes)
 *      * registra evento em historico_posses
 *      * atualiza device_id / re / nome_responsavel
 */
export const iniciarOuAssumirRascunho = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => iniciarSchema.parse(input))
  .handler(async ({ data }) => {
    const unidadeId = await (await import("@/lib/unidade-escopo")).resolverUnidadePublica(data.unidade_slug);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // 1. Verifica se já existe relatório enviado para esta escala.
    const { data: enviado } = await supabaseAdmin
      .from("relatorios")
      .select("codigo_relatorio, enviado_em, chefe_escala_nome, re_responsavel")
      .eq("numero_escala", data.numero_escala).eq("unidade_id", unidadeId)
      .maybeSingle();

    if (enviado) {
      const quando = enviado.enviado_em
        ? new Date(enviado.enviado_em).toLocaleString("pt-BR")
        : "";
      const quem =
        (enviado as { re_responsavel?: string | null }).re_responsavel ||
        enviado.chefe_escala_nome ||
        "outro usuário";
      return {
        status: "enviado" as const,
        rascunho: null,
        posse_trocada: false,
        assinaturas_apagadas: false,
        mensagem: `Esta escala já foi enviada em ${quando} por ${quem}. Não é possível preencher novamente.`,
      };
    }

    // 2. Busca rascunho atual.
    const { data: atual, error: selErr } = await supabaseAdmin
      .from("relatorio_rascunhos")
      .select("payload, etapa, atualizado_em, device_id, re_responsavel, nome_responsavel, historico_posses, iniciado_em")
      .eq("numero_escala", data.numero_escala).eq("unidade_id", unidadeId)
      .maybeSingle();
    if (selErr) throw new Error(selErr.message);

    const agora = new Date().toISOString();

    // 3. Não existe → cria vazio.
    if (!atual) {
      const evento: PosseEvento = {
        em: agora,
        tipo: "criado",
        re_novo: data.re,
        device_novo: data.device_id,
      };
      const { error } = await supabaseAdmin
        .from("relatorio_rascunhos")
        .insert({
          numero_escala: data.numero_escala,
          unidade_id: unidadeId,
          payload: { numero_escala: data.numero_escala } as never,
          etapa: 0,
          device_id: data.device_id,
          re_responsavel: data.re,
          iniciado_em: agora,
          atualizado_em: agora,
          historico_posses: [evento] as never,
        });
      if (error) throw new Error(error.message);
      return {
        status: "novo" as const,
        rascunho: null,
        posse_trocada: false,
        assinaturas_apagadas: false,
      };
    }

    // 4. Mesmo device → apenas retoma.
    if (atual.device_id && atual.device_id === data.device_id) {
      // Atualiza RE apenas se mudou (mesmo device, outro usuário digitou o RE).
      if (atual.re_responsavel !== data.re) {
        await supabaseAdmin
          .from("relatorio_rascunhos")
          .update({ re_responsavel: data.re })
          .eq("numero_escala", data.numero_escala).eq("unidade_id", unidadeId).eq("device_id", data.device_id ?? "");
      }
      return {
        status: "retomado" as const,
        rascunho: {
          payload: atual.payload,
          etapa: atual.etapa,
          atualizado_em: atual.atualizado_em,
        },
        posse_trocada: false,
        assinaturas_apagadas: false,
      };
    }

    // 4b. Mesmo RE em outro aparelho/navegador → mantém assinaturas.
    if (mesmoResponsavel(atual.re_responsavel, data.re)) {
      const histPrev = Array.isArray(atual.historico_posses) ? (atual.historico_posses as PosseEvento[]) : [];
      const evento: PosseEvento = {
        em: agora,
        tipo: "aparelho_trocado",
        re_anterior: atual.re_responsavel ?? null,
        re_novo: data.re,
        device_anterior: atual.device_id ?? null,
        device_novo: data.device_id,
        assinaturas_apagadas: false,
      };
      let q = supabaseAdmin
        .from("relatorio_rascunhos")
        .update({ device_id: data.device_id, historico_posses: [...histPrev, evento] as never })
        .eq("numero_escala", data.numero_escala).eq("unidade_id", unidadeId);
      q = atual.device_id === null ? q.is("device_id", null) : q.eq("device_id", atual.device_id);
      const { data: ok, error: e } = await q.select("numero_escala").maybeSingle();
      if (e) throw new Error(e.message);
      if (!ok) throw new Error("A posse mudou durante a retomada. Tente novamente.");
      return {
        status: "retomado" as const,
        rascunho: { payload: atual.payload, etapa: atual.etapa, atualizado_em: atual.atualizado_em },
        posse_trocada: false,
        assinaturas_apagadas: false,
      };
    }

    // 5. Device diferente → posse trocada. Limpa assinaturas.
    // Anti ping-pong: se ≥3 trocas nos últimos 5 min, bloqueia.
    const historicoAtual = Array.isArray(atual.historico_posses)
      ? (atual.historico_posses as PosseEvento[])
      : [];
    const cincoMinAtras = Date.now() - 5 * 60 * 1000;
    const trocasRecentes = historicoAtual.filter(
      (e) => e.tipo === "posse_trocada" && new Date(e.em).getTime() >= cincoMinAtras,
    ).length;
    if (trocasRecentes >= 3) {
      return {
        status: "bloqueado" as const,
        rascunho: null,
        posse_trocada: false,
        assinaturas_apagadas: false,
        mensagem:
          "Esta escala teve muitas trocas de posse em pouco tempo (proteção anti-fraude). Aguarde alguns minutos ou contate o administrador.",
      };
    }

    const payload = (atual.payload ?? {}) as Record<string, unknown>;
    const equipeOriginal = Array.isArray(payload.equipe) ? (payload.equipe as Array<Record<string, unknown>>) : [];
    const equipeLimpa = equipeOriginal.map((m) => ({ ...m, assinatura_png: "" }));
    const payloadLimpo = {
      ...payload,
      chefe_escala_assinatura: "",
      equipe: equipeLimpa,
    };

    const evento: PosseEvento = {
      em: agora,
      tipo: "posse_trocada",
      re_anterior: atual.re_responsavel ?? null,
      re_novo: data.re,
      device_anterior: atual.device_id ?? null,
      device_novo: data.device_id,
      assinaturas_apagadas: true,
    };
    const novoHistorico = [...historicoAtual, evento];


    // Rascunhos anteriores podem não ter iniciado_em → volta para o instante
    // atual só para não ter null; a coluna já tem default.
    let trocaQuery = supabaseAdmin
      .from("relatorio_rascunhos")
      .update({
        payload: payloadLimpo as never,
        device_id: data.device_id,
        re_responsavel: data.re,
        historico_posses: novoHistorico as never,
        atualizado_em: agora,
      })
      .eq("numero_escala", data.numero_escala).eq("unidade_id", unidadeId);
    trocaQuery = atual.device_id === null ? trocaQuery.is("device_id", null) : trocaQuery.eq("device_id", atual.device_id);
    const { data: trocado, error: upErr } = await trocaQuery.select("numero_escala").maybeSingle();
    if (upErr) throw new Error(upErr.message);
    if (!trocado) throw new Error("A posse mudou durante a retomada. Tente novamente.");

    return {
      status: "posse_trocada" as const,
      rascunho: {
        payload: payloadLimpo,
        etapa: atual.etapa,
        atualizado_em: agora,
      },
      posse_trocada: true,
      assinaturas_apagadas: true,
      re_anterior: atual.re_responsavel,
    };
  });

export const carregarRascunho = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => chaveSchema.parse(input))
  .handler(async ({ data }) => {
    const unidadeId = await (await import("@/lib/unidade-escopo")).resolverUnidadePublica(data.unidade_slug);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin
      .from("relatorio_rascunhos")
      .select("payload, etapa, atualizado_em, device_id, re_responsavel")
      .eq("device_id", data.device_id ?? "")
      .eq("numero_escala", data.numero_escala).eq("unidade_id", unidadeId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return { rascunho: row ?? null };
  });

export const salvarRascunho = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => salvarSchema.parse(input))
  .handler(async ({ data }) => {
    const unidadeId = await (await import("@/lib/unidade-escopo")).resolverUnidadePublica(data.unidade_slug);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: salvo, error } = await supabaseAdmin
      .from("relatorio_rascunhos")
      .update(
        {
          payload: data.payload as never,
          etapa: data.etapa,
          ...(data.re ? { re_responsavel: data.re } : {}),
          atualizado_em: new Date().toISOString(),
        },
      ).eq("numero_escala", data.numero_escala).eq("unidade_id", unidadeId).eq("device_id", data.device_id)
      .select("numero_escala").maybeSingle();
    if (error) throw new Error(error.message);
    if (!salvo) return { ok: false, ignorado: true as const };
    return { ok: true };
  });

export const descartarRascunho = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => chaveSchema.parse(input))
  .handler(async ({ data }) => {
    const unidadeId = await (await import("@/lib/unidade-escopo")).resolverUnidadePublica(data.unidade_slug);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("relatorio_rascunhos")
      .delete()
      .eq("numero_escala", data.numero_escala).eq("unidade_id", unidadeId).eq("device_id", data.device_id ?? "");
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/**
 * Lê rascunho + histórico de posses para uso do submit final (para copiar
 * historico_posses e re_responsavel para a tabela relatorios).
 */
export const lerPosseRascunho = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => chaveSchema.parse(input))
  .handler(async ({ data }) => {
    const unidadeId = await (await import("@/lib/unidade-escopo")).resolverUnidadePublica(data.unidade_slug);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row } = await supabaseAdmin
      .from("relatorio_rascunhos")
      .select("device_id, re_responsavel, nome_responsavel, historico_posses, iniciado_em")
      .eq("device_id", data.device_id ?? "")
      .eq("numero_escala", data.numero_escala).eq("unidade_id", unidadeId)
      .maybeSingle();
    return { posse: row ?? null };
  });

/**
 * Poll leve para o cliente detectar perda de posse.
 * Devolve apenas o estado da posse, sem identificadores dos aparelhos.
 */
const verificarSchema = z.object({
  numero_escala: z.string().trim().min(1).max(50),
  unidade_slug: z.string().optional(),
  device_id: z.string().min(8).max(128),
});

export const verificarPosse = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => verificarSchema.parse(input))
  .handler(async ({ data }) => {
    const unidadeId = await (await import("@/lib/unidade-escopo")).resolverUnidadePublica(data.unidade_slug);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Se já foi enviada, sinaliza.
    const { data: enviado } = await supabaseAdmin
      .from("relatorios")
      .select("codigo_relatorio")
      .eq("numero_escala", data.numero_escala).eq("unidade_id", unidadeId)
      .maybeSingle();
    if (enviado) {
      return { enviado: true as const, posse_perdida: false, re_responsavel: null, ultima_troca: null };
    }

    const { data: row } = await supabaseAdmin
      .from("relatorio_rascunhos")
      .select("device_id, re_responsavel, historico_posses")
      .eq("numero_escala", data.numero_escala).eq("unidade_id", unidadeId)
      .maybeSingle();

    if (!row) {
      return { enviado: false as const, posse_perdida: false, re_responsavel: null, ultima_troca: null };
    }

    const hist = Array.isArray(row.historico_posses)
      ? (row.historico_posses as PosseEvento[])
      : [];
    const ultimaTroca = [...hist].reverse().find((e) => e.tipo === "posse_trocada") ?? null;

    return resumoPosse(row.device_id, data.device_id, row.re_responsavel, ultimaTroca?.em ?? null);
  });

