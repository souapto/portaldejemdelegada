import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { getRequestHeader, getRequestIP } from "@tanstack/react-start/server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertAdminUnidade, comUnidade, type EscopoUnidade } from "@/lib/unidade-escopo";
import { contarPoliciaisAusentes } from "@/lib/relatorio-ausencias";

type AdminAcao =
  | "visualizar_lista"
  | "visualizar_detalhes"
  | "visualizar_pdf"
  | "visualizar_escala"
  | "baixar_relatorio_pdf"
  | "baixar_escala_assinada"
  | "baixar_zip_relatorios"
  | "imprimir"
  | "exportar_pdf"
  | "exportar_excel"
  | "exportar_csv"
  | "regerar_pdf"
  | "excluir_relatorio"
  | "criar_usuario"
  | "promover_admin"
  | "revogar_admin"
  | "excluir_usuario"
  | "resetar_senha";

async function logAdminAction(input: {
  adminId: string;
  acao: AdminAcao;
  relatorioId?: string | null;
  metadata?: Record<string, unknown>;
  unidadeId?: number;
}) {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const ip = (() => {
      try {
        return getRequestIP({ xForwardedFor: true }) ?? null;
      } catch {
        return null;
      }
    })();
    const ua = (() => {
      try {
        return getRequestHeader("user-agent") ?? null;
      } catch {
        return null;
      }
    })();
    await supabaseAdmin.from("admin_auditoria").insert({
      admin_id: input.adminId,
      acao: input.acao,
      relatorio_id: input.relatorioId ?? null,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      metadata: (input.metadata ?? null) as any,
      ip,
      user_agent: ua,
      ...(input.unidadeId ? { unidade_id: input.unidadeId } : {}),
    });
  } catch {
    // Nunca quebrar a ação por falha de auditoria
  }
}

// ============= Dashboard =============
export const getAdminStats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const escopo = await assertAdminUnidade(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const now = new Date();
    const startOfDay = new Date(now); startOfDay.setHours(0, 0, 0, 0);
    const startOfWeek = new Date(now); startOfWeek.setDate(now.getDate() - 6); startOfWeek.setHours(0, 0, 0, 0);
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const count = (query: ReturnType<typeof supabaseAdmin.from>) =>
      query as unknown as Promise<{ count: number | null; error: { message: string } | null }>;

    const rel = () =>
      comUnidade(supabaseAdmin.from("relatorios").select("id", { count: "exact", head: true }), escopo);

    const [total, djem, delegada, mes, semana, hoje, ultimos] = await Promise.all([
      count(rel() as never),
      count(rel().eq("tipo_servico", "DEJEM") as never),
      count(rel().eq("tipo_servico", "DELEGADA") as never),
      count(rel().gte("enviado_em", startOfMonth.toISOString()) as never),
      count(rel().gte("enviado_em", startOfWeek.toISOString()) as never),
      count(rel().gte("enviado_em", startOfDay.toISOString()) as never),
      comUnidade(
        supabaseAdmin
          .from("relatorios")
          .select("id, codigo_relatorio, protocolo, tipo_servico, opm, data_servico, chefe_escala_nome, chefe_escala_posto, enviado_em"),
        escopo,
      )
        .order("enviado_em", { ascending: false, nullsFirst: false })
        .limit(5),
    ]);

    if (ultimos.error) throw new Error(ultimos.error.message);

    // Pendências que exigem atenção do administrador
    const [naoBaixados, suspeitos] = await Promise.all([
      count(rel().is("baixado_em", null) as never),
      count(
        comUnidade(
          supabaseAdmin.from("relatorios").select("id", { count: "exact", head: true }),
          escopo,
        ).eq("data_suspeita", true) as never,
      ),
    ]);
    const totalRel = total.count ?? 0;

    return {
      hoje: hoje.count ?? 0,
      semana: semana.count ?? 0,
      mes: mes.count ?? 0,
      total: totalRel,
      djem: djem.count ?? 0,
      delegada: delegada.count ?? 0,
      ultimos: ultimos.data ?? [],
      atencao: {
        naoBaixados: naoBaixados.count ?? 0,
        dataSuspeita: suspeitos.count ?? 0,
      },
    };
  });


// ============= Listagem =============
const filtrosSchema = z.object({
  search: z.string().trim().max(200).optional().default(""),
  tipo: z.enum(["TODOS", "DEJEM", "DELEGADA"]).optional().default("TODOS"),
  dataInicio: z.string().optional().default(""),
  dataFim: z.string().optional().default(""),
  campoData: z.enum(["servico", "envio"]).optional().default("servico"),
  ano: z.string().optional().default(""),
  mes: z.string().optional().default(""),
  sort: z.enum(["recentes", "antigos", "escala", "responsavel", "data"]).optional().default("recentes"),
  statusDownload: z.enum(["todos", "novos", "baixados"]).optional().default("todos"),
  dataSuspeita: z.boolean().optional().default(false),
  comAusentes: z.boolean().optional().default(false),
  // Categorias DEJEM (subtipos). Vazio = todas.
  subtipos: z.array(z.string().trim().max(80)).optional().default([]),
  page: z.number().int().min(1).optional().default(1),
  pageSize: z.number().int().min(1).max(5000).optional().default(20),
});

export const listRelatoriosAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => filtrosSchema.parse(input ?? {}))
  .handler(async ({ data, context }) => {
    const escopo = await assertAdminUnidade(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    let q = comUnidade(
      supabaseAdmin
        .from("relatorios")
        .select(
          "id, codigo_relatorio, protocolo, tipo_servico, dejem_subtipo, numero_escala, opm, data_servico, hora_inicio, hora_termino, total_efetivo, chefe_escala_nome, chefe_escala_posto, enviado_em, criado_em, usuario_id, baixado_em, equipe(ausente), filtro_ausentes:equipe()",
          { count: "exact" },
        ),
      escopo,
    ).eq("equipe.ausente", true).eq("filtro_ausentes.ausente", true);

    if (data.comAusentes) q = q.not("filtro_ausentes", "is", null);

    if (data.statusDownload === "baixados") {
      q = q.not("baixado_em", "is", null);
    } else if (data.statusDownload === "novos") {
      q = q.is("baixado_em", null);
    }


    // apply filters (need proper typing)
    if (data.tipo !== "TODOS") q = q.eq("tipo_servico", data.tipo);
    if (data.dataSuspeita) q = q.eq("data_suspeita", true);
    if (data.subtipos.length > 0) q = q.in("dejem_subtipo", data.subtipos);
    if (data.campoData === "envio") {
      // enviado_em é timestamptz — usa janela local (-03:00) para o dia YYYY-MM-DD
      if (data.dataInicio) q = q.gte("enviado_em", `${data.dataInicio}T00:00:00-03:00`);
      if (data.dataFim) q = q.lte("enviado_em", `${data.dataFim}T23:59:59.999-03:00`);
    } else {
      if (data.dataInicio) q = q.gte("data_servico", data.dataInicio);
      if (data.dataFim) q = q.lte("data_servico", data.dataFim);
    }
    if (data.ano) {
      const y = parseInt(data.ano, 10);
      if (!isNaN(y)) {
        if (data.mes) {
          const m = parseInt(data.mes, 10);
          const lastDay = new Date(y, m, 0).getDate();
          q = q
            .gte("data_servico", `${y}-${String(m).padStart(2, "0")}-01`)
            .lte("data_servico", `${y}-${String(m).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`);
        } else {
          q = q.gte("data_servico", `${y}-01-01`).lte("data_servico", `${y}-12-31`);
        }
      }
    }
    if (data.search) {
      const s = data.search.replace(/[%,()]/g, " ").trim();
      if (s) {
        q = q.or(
          [
            `codigo_relatorio.ilike.%${s}%`,
            `protocolo.ilike.%${s}%`,
            `numero_escala.ilike.%${s}%`,
            `opm.ilike.%${s}%`,
            `livro_id.ilike.%${s}%`,
            `chefe_escala_nome.ilike.%${s}%`,
            `coordenador_nome.ilike.%${s}%`,
            `historico.ilike.%${s}%`,
            `observacoes.ilike.%${s}%`,
          ].join(","),
        );
      }
    }

    // sort
    switch (data.sort) {
      case "antigos":
        q = q.order("enviado_em", { ascending: true, nullsFirst: true });
        break;
      case "escala":
        q = q.order("numero_escala", { ascending: true, nullsFirst: true });
        break;
      case "responsavel":
        q = q.order("chefe_escala_nome", { ascending: true, nullsFirst: true });
        break;
      case "data":
        q = q.order("data_servico", { ascending: false, nullsFirst: false });
        break;
      case "recentes":
      default:
        q = q.order("enviado_em", { ascending: false, nullsFirst: false });
    }

    const from = (data.page - 1) * data.pageSize;
    const to = from + data.pageSize - 1;
    q = q.range(from, to);

    const { data: rows, count, error } = await q;
    if (error) throw new Error(error.message);

    const relatorios = (rows ?? []).map(({ equipe, ...r }) => ({
      ...r,
      baixado: Boolean(r.baixado_em),
      quantidade_ausentes: contarPoliciaisAusentes(equipe),
    }));

    // Total global de relatórios ainda não baixados
    const { count: totalGeral } = await comUnidade(
      supabaseAdmin.from("relatorios").select("id", { count: "exact", head: true }),
      escopo,
    );
    const { count: novosTotal } = await comUnidade(
      supabaseAdmin.from("relatorios").select("id", { count: "exact", head: true }),
      escopo,
    ).is("baixado_em", null);
    const novosTotalGlobal = Math.min(totalGeral ?? 0, novosTotal ?? 0);



    // Log leve (uma vez a cada listagem, mas não polui detalhes)
    void logAdminAction({
      adminId: context.userId,
      unidadeId: escopo.unidadeId,
      acao: "visualizar_lista",
      metadata: {
        search: data.search,
        tipo: data.tipo,
        dataInicio: data.dataInicio,
        dataFim: data.dataFim,
        ano: data.ano,
        mes: data.mes,
        sort: data.sort,
        statusDownload: data.statusDownload,
        dataSuspeita: data.dataSuspeita,
        comAusentes: data.comAusentes,
        page: data.page,
        pageSize: data.pageSize,
        resultCount: rows?.length ?? 0,
      },
    });

    return {
      relatorios,
      total: count ?? 0,
      page: data.page,
      pageSize: data.pageSize,
      novosTotal: novosTotalGlobal,
    };

  });

// ============= Detalhes =============
const detailSchema = z.object({ relatorioId: z.string().uuid() });

export const getRelatorioAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => detailSchema.parse(input))
  .handler(async ({ data, context }) => {
    const escopo = await assertAdminUnidade(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const rel = await comUnidade(supabaseAdmin.from("relatorios").select("*"), escopo)
      .eq("id", data.relatorioId)
      .maybeSingle();
    if (rel.error) throw new Error(rel.error.message);
    if (!rel.data) throw new Error("Relatório não encontrado");
    const [eq, dist, anx] = await Promise.all([
      supabaseAdmin.from("equipe").select("*").eq("relatorio_id", data.relatorioId),
      supabaseAdmin.from("distribuicao").select("*").eq("relatorio_id", data.relatorioId),
      supabaseAdmin.from("anexos").select("*").eq("relatorio_id", data.relatorioId),
    ]);

    // Autor (opcional)
    let autor: { nome: string | null; re: string | null; posto_graduacao: string | null } | null = null;
    if (rel.data.usuario_id) {
      const { data: p } = await supabaseAdmin
        .from("profiles")
        .select("nome, re, posto_graduacao")
        .eq("id", rel.data.usuario_id)
        .maybeSingle();
      autor = p ?? null;
    }

    void logAdminAction({
      adminId: context.userId,
      unidadeId: escopo.unidadeId,
      acao: "visualizar_detalhes",
      relatorioId: data.relatorioId,
    });

    const { data: versoesEscala, error: escalaError } = await supabaseAdmin.from("escalas")
      .select("id,nome_arquivo,enviado_em")
      .eq("unidade_id", rel.data.unidade_id)
      .eq("codigo", rel.data.numero_escala ?? "");
    const { pickEscalaMaisRecente } = await import("@/lib/escala-versoes");
    const escalaCadastrada = escalaError ? null : pickEscalaMaisRecente(versoesEscala);

    return {
      relatorio: rel.data,
      escalaCadastrada: escalaCadastrada ? { id: escalaCadastrada.id, nome: escalaCadastrada.nome_arquivo } : null,
      cadastroEscalaVerificado: !escalaError,
      escalaIncluida: await (await import("@/lib/relatorio-composicao.server")).situacaoEscalaRelatorio(rel.data),
      equipe: eq.data ?? [],
      distribuicao: dist.data ?? [],
      anexos: anx.data ?? [],
      autor,
    };
  });

// ============= PDF do relatório =============
const pdfSchema = z.object({
  relatorioId: z.string().uuid(),
  intent: z.enum(["visualizar", "baixar"]).optional().default("baixar"),
});

export const getRelatorioPdfAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => pdfSchema.parse(input))
  .handler(async ({ data, context }) => {
    const escopo = await assertAdminUnidade(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rel, error } = await comUnidade(
      supabaseAdmin
        .from("relatorios")
        .select("codigo_relatorio, arquivo_nome, numero_escala, tipo_servico, data_servico, hora_inicio, hora_termino, pdf_atual_path"),
      escopo,
    )
      .eq("id", data.relatorioId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!rel) throw new Error("Relatório não encontrado");

    const path = rel.pdf_atual_path ?? `${rel.codigo_relatorio}.pdf`;
    // Prioriza o nome original da escala; se ausente (usuário não anexou e não
    // havia oficial cadastrada), monta no mesmo padrão com os dados que ele
    // preencheu, incluindo o tipo de serviço:
    //   DDMMMYY_<id>_DAS HHhMM ÀS HHhMM DEJEM.pdf
    const downloadName = sanitizeFilename(
      rel.arquivo_nome || buildEscalaFilename(rel) || `${rel.codigo_relatorio}.pdf`,
    );

    const { data: arquivo, error: arquivoError } = await supabaseAdmin.storage.from("relatorios_pdf").download(path);
    if (arquivoError || !arquivo) throw new Error("O PDF original não está disponível. Nenhuma assinatura foi substituída.");

    // Sempre re-assina com Content-Disposition apontando para o nome original
    // da escala — o atributo `a.download` do navegador é ignorado quando o
    // arquivo está em outra origem (Supabase Storage), então precisamos
    // instruir o próprio storage a sugerir o filename correto.
    const opts = data.intent === "baixar" ? { download: downloadName } : undefined;
    const { data: signed, error: sErr } = await supabaseAdmin.storage
      .from("relatorios_pdf")
      .createSignedUrl(path, 300, opts);
    if (sErr) throw new Error(sErr.message);
    const signedUrl = signed.signedUrl;

    // await: em runtime serverless o worker pode encerrar antes de um insert
    // "fire-and-forget", e o registro de download se perderia.
    await logAdminAction({
      adminId: context.userId,
      unidadeId: escopo.unidadeId,
      acao: data.intent === "visualizar" ? "visualizar_pdf" : "baixar_relatorio_pdf",
      relatorioId: data.relatorioId,
    });
    if (data.intent === "baixar") {
      await comUnidade(
        supabaseAdmin.from("relatorios").update({ baixado_em: new Date().toISOString() }),
        escopo,
      ).eq("id", data.relatorioId).is("baixado_em", null);
    }


    return { signed_url: signedUrl, filename: downloadName };
  });

function sanitizeFilename(name: string): string {
  // Remove diacríticos (À→A, ç→c, etc.) porque o Content-Disposition do
  // Supabase Storage percent-encoda caracteres não-ASCII e alguns
  // navegadores (Safari iOS) exibem o valor cru — o usuário via "%C3%80"
  // no lugar de "À".
  const ascii = name.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const cleaned = ascii
    .replace(/[\\/:*?"<>|\x00-\x1f]/g, "_")
    .replace(/[^\x20-\x7e]/g, "_")
    .replace(/\s+/g, " ")
    .trim();
  const withExt = /\.pdf$/i.test(cleaned) ? cleaned : `${cleaned}.pdf`;
  return withExt.slice(0, 180);
}

// Monta um nome no padrão da escala oficial quando não temos o arquivo_nome
// original — usado apenas como fallback para relatórios antigos.
//   Ex.: "31JUL26_8629991_DAS 18H30 ÀS 02H30.pdf"
function buildEscalaFilename(rel: {
  numero_escala?: string | null;
  tipo_servico?: string | null;
  data_servico?: string | null;
  hora_inicio?: string | null;
  hora_termino?: string | null;
}): string | null {
  if (!rel.numero_escala || !rel.data_servico) return null;
  const meses = ["JAN", "FEV", "MAR", "ABR", "MAI", "JUN", "JUL", "AGO", "SET", "OUT", "NOV", "DEZ"];
  const m = rel.data_servico.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  const [, yyyy, mm, dd] = m;
  const mi = parseInt(mm, 10) - 1;
  if (mi < 0 || mi > 11) return null;
  const dataFmt = `${dd}${meses[mi]}${yyyy.slice(2)}`;
  const hIni = (rel.hora_inicio ?? "").replace(":", "H").slice(0, 5) || "00H00";
  const hFim = (rel.hora_termino ?? "").replace(":", "H").slice(0, 5) || "00H00";
  const tipo = (rel.tipo_servico ?? "").trim().toUpperCase();
  const sufixo = tipo ? ` ${tipo}` : "";
  return `${dataFmt}_${rel.numero_escala}_DAS ${hIni} ÀS ${hFim}${sufixo}.pdf`;
}

// ============= Escala assinada =============
const escalaSchema = z.object({
  path: z.string().min(3).max(300),
  relatorioId: z.string().uuid().optional(),
  intent: z.enum(["visualizar", "baixar"]).optional().default("baixar"),
});

export const getEscalaPdfAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => escalaSchema.parse(input))
  .handler(async ({ data, context }) => {
    const escopo = await assertAdminUnidade(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    if (!data.relatorioId) throw new Error("Informe o relatório vinculado à escala.");
    const { data: rel } = await comUnidade(supabaseAdmin.from("relatorios").select("id"), escopo).eq("id", data.relatorioId).maybeSingle();
    if (!rel) throw new Error("Relatório não encontrado ou acesso negado.");
    const { data: anexo } = await supabaseAdmin.from("anexos").select("id").eq("relatorio_id", rel.id).eq("tipo_arquivo", "escala_assinada").eq("caminho_storage", data.path).maybeSingle();
    if (!anexo) throw new Error("Esta escala não pertence ao relatório.");
    const { data: signed, error } = await supabaseAdmin.storage
      .from("escalas_assinadas")
      .createSignedUrl(data.path, 300);
    if (error) throw new Error(error.message);

    void logAdminAction({
      adminId: context.userId,
      unidadeId: escopo.unidadeId,
      acao: data.intent === "visualizar" ? "visualizar_escala" : "baixar_escala_assinada",
      relatorioId: data.relatorioId ?? null,
      metadata: { path: data.path },
    });

    return { signed_url: signed.signedUrl };
  });

// ============= Regerar PDF =============
export const regenerarRelatorioPdf = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ relatorioId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const escopo = await assertAdminUnidade(context.userId);
    const { gerarRelatorioPdfById } = await import("@/lib/relatorio-pdf.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: pertence } = await comUnidade(
      supabaseAdmin.from("relatorios").select("id"),
      escopo,
    )
      .eq("id", data.relatorioId)
      .maybeSingle();
    if (!pertence) throw new Error("Relatório não encontrado");
    const res = await gerarRelatorioPdfById(data.relatorioId);
    await comUnidade(
      supabaseAdmin.from("relatorios").update({ pdf_regerado_por: context.userId }),
      escopo,
    ).eq("id", data.relatorioId);
    void logAdminAction({
      adminId: context.userId,
      unidadeId: escopo.unidadeId,
      acao: "regerar_pdf",
      relatorioId: data.relatorioId,
      metadata: { pdf_sha256: res.pdf_sha256, pdf_versao: res.pdf_versao },
    });
    return res;
  });

// ============= Exportação =============
const exportSchema = filtrosSchema.extend({
  formato: z.enum(["pdf", "excel", "csv"]),
});

export const exportRelatoriosAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => exportSchema.parse(input))
  .handler(async ({ data, context }) => {
    const escopo = await assertAdminUnidade(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    let q = comUnidade(
      supabaseAdmin
        .from("relatorios")
        .select(
          "id, codigo_relatorio, tipo_servico, numero_escala, opm, livro_id, data_servico, hora_inicio, hora_termino, oficiais, pracas, total_efetivo, viaturas_4_rodas, viaturas_2_rodas, chefe_escala_posto, chefe_escala_nome, coordenador_posto, coordenador_nome, enviado_em, filtro_ausentes:equipe()",
        ),
      escopo,
    ).eq("filtro_ausentes.ausente", true).limit(5000);

    if (data.comAusentes) q = q.not("filtro_ausentes", "is", null);
    if (data.dataSuspeita) q = q.eq("data_suspeita", true);
    if (data.statusDownload === "novos") q = q.is("baixado_em", null);
    if (data.statusDownload === "baixados") q = q.not("baixado_em", "is", null);

    if (data.tipo !== "TODOS") q = q.eq("tipo_servico", data.tipo);
    if (data.subtipos.length > 0) q = q.in("dejem_subtipo", data.subtipos);
    if (data.campoData === "envio") {
      if (data.dataInicio) q = q.gte("enviado_em", `${data.dataInicio}T00:00:00-03:00`);
      if (data.dataFim) q = q.lte("enviado_em", `${data.dataFim}T23:59:59.999-03:00`);
    } else {
      if (data.dataInicio) q = q.gte("data_servico", data.dataInicio);
      if (data.dataFim) q = q.lte("data_servico", data.dataFim);
    }
    if (data.ano) {
      const y = parseInt(data.ano, 10);
      if (!isNaN(y)) {
        if (data.mes) {
          const m = parseInt(data.mes, 10);
          const lastDay = new Date(y, m, 0).getDate();
          q = q
            .gte("data_servico", `${y}-${String(m).padStart(2, "0")}-01`)
            .lte("data_servico", `${y}-${String(m).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`);
        } else {
          q = q.gte("data_servico", `${y}-01-01`).lte("data_servico", `${y}-12-31`);
        }
      }
    }
    if (data.search) {
      const s = data.search.replace(/[%,()]/g, " ").trim();
      if (s) {
        q = q.or(
          [
            `codigo_relatorio.ilike.%${s}%`,
            `numero_escala.ilike.%${s}%`,
            `opm.ilike.%${s}%`,
            `livro_id.ilike.%${s}%`,
            `chefe_escala_nome.ilike.%${s}%`,
          ].join(","),
        );
      }
    }
    q = q.order("enviado_em", { ascending: false, nullsFirst: false });

    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);

    const acao: AdminAcao =
      data.formato === "pdf" ? "exportar_pdf" : data.formato === "excel" ? "exportar_excel" : "exportar_csv";
    void logAdminAction({
      adminId: context.userId,
      unidadeId: escopo.unidadeId,
      acao,
      metadata: { filtros: { ...data }, total: rows?.length ?? 0 },
    });

    return { rows: rows ?? [] };
  });

// ============= Registro de auditoria (impressão) =============
export const registrarImpressaoAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ relatorioId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const escopo = await assertAdminUnidade(context.userId);
    await logAdminAction({
      adminId: context.userId,
      unidadeId: escopo.unidadeId,
      acao: "imprimir",
      relatorioId: data.relatorioId,
    });
    return { ok: true };
  });

// ============= Estatísticas (via RPCs no banco) =============
const estatisticasSchema = z.object({
  ano: z.string().optional().default(""),
  mes: z.string().optional().default(""),
  tipo: z.enum(["TODOS", "DEJEM", "DELEGADA"]).optional().default("TODOS"),
  opm: z.string().optional().default(""),
});

export const getAdminEstatisticas = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => estatisticasSchema.parse(input ?? {}))
  .handler(async ({ data, context }) => {
    const supabase = context.supabase;
    const args = {
      _ano: data.ano || null,
      _mes: data.mes || null,
      _tipo: data.tipo || null,
      _opm: data.opm || null,
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rpc = (name: string, params: Record<string, unknown>) =>
      (supabase.rpc as any).call(supabase, name, params);
    const [
      porMes, porOpm, totais,
      porDia, porDow, porSubtipo,
      topUsuarios, integridade, heatmap, detalheOpm,
    ] = await Promise.all([
      rpc("admin_estatisticas_por_mes", args),
      rpc("admin_estatisticas_por_opm", { ...args, _limit: 15 }),
      rpc("admin_estatisticas_totais", args),
      rpc("admin_estatisticas_por_dia", args),
      rpc("admin_estatisticas_por_dow", args),
      rpc("admin_estatisticas_por_subtipo", args),
      rpc("admin_estatisticas_top_usuarios", { ...args, _limit: 10 }),
      rpc("admin_estatisticas_integridade", args),
      rpc("admin_estatisticas_heatmap", args),
      rpc("admin_estatisticas_detalhe_opm", args),
    ]);


    for (const r of [porMes, porOpm, totais, porDia, porDow, porSubtipo, topUsuarios, integridade, heatmap, detalheOpm]) {
      if (r.error) throw new Error(r.error.message);
    }

    type MesRow = { mes: string; dejem: number; delegada: number; total: number };
    type OpmRow = { opm: string; total: number };
    type TotaisRow = {
      total: number; dejem: number; delegada: number;
      efetivo: number; oficiais: number; pracas: number;
      viaturas4: number; viaturas2: number;
    };
    type DiaRow = { dia: string; dejem: number; delegada: number; total: number };
    type DowRow = { dow: number; total: number };
    type SubRow = { subtipo: string; total: number };
    type UsuarioRow = { usuario_id: string | null; nome: string; re: string; total: number };
    type IntegRow = { data_suspeita: number; trocou_dispositivo: number; regerados: number; atraso_medio_horas: number | null };
    type HeatRow = { dow: number; faixa: number; total: number };
    type DetalheOpmRow = {
      opm: string; total: number; dejem: number; delegada: number;
      efetivo: number; oficiais: number; pracas: number;
      viaturas4: number; viaturas2: number;
    };

    const seriePorMes = ((porMes.data ?? []) as MesRow[]).map((r) => ({
      mes: r.mes,
      DEJEM: Number(r.dejem ?? 0),
      DELEGADA: Number(r.delegada ?? 0),
      total: Number(r.total ?? 0),
    }));
    const topOpm = ((porOpm.data ?? []) as OpmRow[]).map((r) => ({
      opm: r.opm, total: Number(r.total ?? 0),
    }));
    const t = (totais.data?.[0] ?? {}) as Partial<TotaisRow>;
    const seriePorDia = ((porDia.data ?? []) as DiaRow[]).map((r) => ({
      dia: r.dia,
      DEJEM: Number(r.dejem ?? 0),
      DELEGADA: Number(r.delegada ?? 0),
      total: Number(r.total ?? 0),
    }));
    const porDiaSemana = ((porDow.data ?? []) as DowRow[]).map((r) => ({
      dow: Number(r.dow), total: Number(r.total ?? 0),
    }));
    const subtipos = ((porSubtipo.data ?? []) as SubRow[]).map((r) => ({
      subtipo: r.subtipo, total: Number(r.total ?? 0),
    }));
    const usuarios = ((topUsuarios.data ?? []) as UsuarioRow[]).map((r) => ({
      usuario_id: r.usuario_id, nome: r.nome, re: r.re, total: Number(r.total ?? 0),
    }));
    const integ = (integridade.data?.[0] ?? {}) as Partial<IntegRow>;
    const heat = ((heatmap.data ?? []) as HeatRow[]).map((r) => ({
      dow: Number(r.dow), faixa: Number(r.faixa), total: Number(r.total ?? 0),
    }));
    const opmDetalhe = ((detalheOpm.data ?? []) as DetalheOpmRow[]).map((r) => ({
      opm: r.opm,
      total: Number(r.total ?? 0),
      dejem: Number(r.dejem ?? 0),
      delegada: Number(r.delegada ?? 0),
      efetivo: Number(r.efetivo ?? 0),
      oficiais: Number(r.oficiais ?? 0),
      pracas: Number(r.pracas ?? 0),
      viaturas4: Number(r.viaturas4 ?? 0),
      viaturas2: Number(r.viaturas2 ?? 0),
    }));

    return {
      total: Number(t.total ?? 0),
      porTipo: {
        DEJEM: Number(t.dejem ?? 0),
        DELEGADA: Number(t.delegada ?? 0),
      },
      totais: {
        efetivo: Number(t.efetivo ?? 0),
        oficiais: Number(t.oficiais ?? 0),
        pracas: Number(t.pracas ?? 0),
        viaturas4: Number(t.viaturas4 ?? 0),
        viaturas2: Number(t.viaturas2 ?? 0),
      },
      integridade: {
        dataSuspeita: Number(integ.data_suspeita ?? 0),
        trocouDispositivo: Number(integ.trocou_dispositivo ?? 0),
        regerados: Number(integ.regerados ?? 0),
        atrasoMedioHoras: integ.atraso_medio_horas != null ? Number(integ.atraso_medio_horas) : null,
      },
      seriePorMes,
      seriePorDia,
      porDiaSemana,
      subtipos,
      usuarios,
      heatmap: heat,
      opmDetalhe,
      topOpm,
    };
  });


// ============= Usuários (mantido) =============
export const listUsuariosAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const escopo = await assertAdminUnidade(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [profiles, roles, counts] = await Promise.all([
      comUnidade(
        supabaseAdmin
          .from("profiles")
          .select("id, nome, re, posto_graduacao, unidade, perfil, criado_em"),
        escopo,
      )
        .order("criado_em", { ascending: false }),
      supabaseAdmin.from("user_roles").select("user_id, role"),
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (context.supabase.rpc as any)("admin_contagem_relatorios_por_usuario"),
    ]);
    if (profiles.error) throw new Error(profiles.error.message);
    const rolesByUser = new Map<string, string[]>();
    for (const r of roles.data ?? []) {
      const list = rolesByUser.get(r.user_id) ?? [];
      list.push(r.role as string);
      rolesByUser.set(r.user_id, list);
    }
    const countByUser = new Map<string, number>();
    for (const c of (counts.data ?? []) as Array<{ usuario_id: string; total: number }>) {
      if (!c.usuario_id) continue;
      countByUser.set(c.usuario_id, Number(c.total ?? 0));
    }
    return {
      usuarios: (profiles.data ?? []).map((p) => ({
        ...p,
        roles: rolesByUser.get(p.id) ?? [],
        total_relatorios: countByUser.get(p.id) ?? 0,
      })),
    };
  });

// ============= ZIP em lote =============
// Limite para evitar sobrecarga (~100 PDFs * ~1MB médio = ~100MB → base64 ~135MB).
const ZIP_MAX = 100;

const zipSchema = z.object({
  ids: z.array(z.string().uuid()).min(1).max(ZIP_MAX),
  agruparPorSubtipo: z.boolean().optional().default(true),
});

/** Pasta dentro do ZIP: categoria DEJEM, ou o próprio tipo de serviço. */
function pastaZip(r: { tipo_servico?: string | null; dejem_subtipo?: string | null }): string {
  const base =
    (r.tipo_servico ?? "").toUpperCase() === "DEJEM"
      ? (r.dejem_subtipo ?? "").trim() || "SEM_CATEGORIA"
      : (r.tipo_servico ?? "").trim() || "SEM_TIPO";
  return sanitizeFilename(base.toUpperCase())
    .replace(/\.pdf$/i, "")
    .replace(/[^A-Za-z0-9._-]+/g, "_")
    .replace(/^_+|_+$/g, "") || "SEM_CATEGORIA";
}

export const zipRelatoriosAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => zipSchema.parse(input))
  .handler(async ({ data, context }) => {
    const escopo = await assertAdminUnidade(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { zipSync } = await import("fflate");
    const { gerarRelatorioPdfById } = await import("@/lib/relatorio-pdf.server");

    const { data: rels, error } = await comUnidade(
      supabaseAdmin
        .from("relatorios")
        .select("id, codigo_relatorio, arquivo_nome, numero_escala, tipo_servico, dejem_subtipo, data_servico, hora_inicio, hora_termino, pdf_atual_path"),
      escopo,
    ).in("id", data.ids);
    if (error) throw new Error(error.message);
    if (!rels || rels.length === 0) throw new Error("Nenhum relatório encontrado");

    const usedNames = new Set<string>();
    const files: Record<string, Uint8Array> = {};
    const skipped: string[] = [];
    const includedIds: string[] = [];


    for (const r of rels) {
      const path = r.pdf_atual_path ?? `${r.codigo_relatorio}.pdf`;
      let bytes: Uint8Array | null = null;

      // 1) Tenta baixar do storage
      const dl = await supabaseAdmin.storage.from("relatorios_pdf").download(path);
      if (dl.data) {
        bytes = new Uint8Array(await dl.data.arrayBuffer());
      }
      if (!bytes) {
        skipped.push(r.codigo_relatorio);
        continue;
      }

      const prefixo = data.agruparPorSubtipo ? `${pastaZip(r)}/` : "";
      let name =
        prefixo +
        sanitizeFilename(r.arquivo_nome || buildEscalaFilename(r) || `${r.codigo_relatorio}.pdf`);
      // Dedup: sufixo _1, _2 se colidir
      if (usedNames.has(name)) {
        const base = name.replace(/\.pdf$/i, "");
        let n = 1;
        while (usedNames.has(`${base}_${n}.pdf`)) n++;
        name = `${base}_${n}.pdf`;
      }
      usedNames.add(name);
      files[name] = bytes;
      includedIds.push(r.id);
    }

    const includedCount = Object.keys(files).length;
    if (includedCount === 0) throw new Error("Nenhum PDF pôde ser baixado");

    // Marca cada relatório incluído como baixado (indicador do painel)
    if (includedIds.length > 0) {
      try {
        await comUnidade(
          supabaseAdmin.from("relatorios").update({ baixado_em: new Date().toISOString() }),
          escopo,
        ).in("id", includedIds).is("baixado_em", null);
        await supabaseAdmin.from("admin_auditoria").insert(
          includedIds.map((id) => ({
            admin_id: context.userId,
            acao: "baixar_zip_relatorios",
            relatorio_id: id,
            unidade_id: escopo.unidadeId,
          })),
        );
      } catch {
        // auditoria nunca quebra o download
      }
    }


    const zipped = zipSync(files, { level: 6 });

    // base64 encode em chunks
    let binary = "";
    const chunk = 0x8000;
    for (let i = 0; i < zipped.length; i += chunk) {
      binary += String.fromCharCode(...zipped.subarray(i, i + chunk));
    }
    const base64 = btoa(binary);

    const today = new Date().toISOString().slice(0, 10);
    const zipFilename = `escalas_${today}_${includedCount}.zip`;

    void logAdminAction({
      adminId: context.userId,
      unidadeId: escopo.unidadeId,
      acao: "baixar_zip_relatorios",
      metadata: {
        solicitados: data.ids.length,
        incluidos: includedCount,
        ignorados: skipped,
      },
    });

    return {
      zip_base64: base64,
      filename: zipFilename,
      included: includedCount,
      skipped,
    };
  });

// ============= Excluir relatório (admin) =============
export const excluirRelatorioAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ id: z.string().uuid() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const escopo = await assertAdminUnidade(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Busca metadados para remover arquivos do storage
    const { data: rel, error: relErr } = await comUnidade(
      supabaseAdmin.from("relatorios").select("id, codigo_relatorio, protocolo, pdf_atual_path"),
      escopo,
    )
      .eq("id", data.id)
      .maybeSingle();
    if (relErr) throw new Error(relErr.message);
    if (!rel) throw new Error("Relatório não encontrado");

    const { data: privateMeta } = await supabaseAdmin.from("relatorio_composicao").select("relatorio_base_path,assinatura_path").eq("relatorio_id", rel.id).maybeSingle();
    if (privateMeta) {
      await supabaseAdmin.storage.from("relatorio-composicao").remove([privateMeta.relatorio_base_path, ...(privateMeta.assinatura_path ? [privateMeta.assinatura_path] : [])]);
    }
    const { data: versoesPdf } = await supabaseAdmin.storage.from("relatorios_pdf").list(`versoes/${rel.id}`, { limit: 1000 });
    const paths = (versoesPdf ?? []).map((v) => `versoes/${rel.id}/${v.name}`);
    if (paths.length) {
      await supabaseAdmin.storage.from("relatorios_pdf").remove(paths);
      await supabaseAdmin.storage.from("escalas_assinadas").remove(paths);
    }
    // Remove PDF do storage (best-effort)
    if (rel.codigo_relatorio) {
      try {
        await supabaseAdmin.storage
          .from("relatorios_pdf")
          .remove([...new Set([`${rel.codigo_relatorio}.pdf`, ...(rel.pdf_atual_path ? [rel.pdf_atual_path] : [])])]);
        await supabaseAdmin.storage.from("escalas_assinadas").remove([`${rel.codigo_relatorio}.pdf`]);
      } catch {
        // segue mesmo se o arquivo não existir
      }
    }

    // Anexos (equipe, distribuicao) caem via ON DELETE CASCADE
    const { error: delErr } = await comUnidade(
      supabaseAdmin.from("relatorios").delete(),
      escopo,
    ).eq("id", data.id);
    if (delErr) throw new Error(delErr.message);

    await logAdminAction({
      adminId: context.userId,
      unidadeId: escopo.unidadeId,
      acao: "excluir_relatorio",
      relatorioId: data.id,
      metadata: {
        codigo_relatorio: rel.codigo_relatorio,
        protocolo: rel.protocolo,
      },
    });

    return { ok: true, codigo_relatorio: rel.codigo_relatorio };
  });

// ============= Gestão de usuários administradores =============

async function countAdmins(escopo: EscopoUnidade): Promise<number> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: roles, error } = await supabaseAdmin
    .from("user_roles")
    .select("user_id")
    .eq("role", "administrador");
  if (error) throw new Error(error.message);
  const ids = (roles ?? []).map((r) => r.user_id);
  if (ids.length === 0) return 0;
  if (escopo.superAdmin) return ids.length;
  const { count } = await supabaseAdmin
    .from("profiles")
    .select("id", { count: "exact", head: true })
    .in("id", ids)
    .eq("unidade_id", escopo.unidadeId);
  return count ?? 0;
}

/** Garante que o usuário alvo pertence à mesma unidade do admin logado. */
async function assertMesmaUnidade(userIdAlvo: string, escopo: EscopoUnidade) {
  if (escopo.superAdmin) return;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("profiles")
    .select("unidade_id")
    .eq("id", userIdAlvo)
    .maybeSingle();
  const unidadeAlvo = (data as { unidade_id?: number } | null)?.unidade_id ?? null;
  if (unidadeAlvo !== escopo.unidadeId) throw new Error("Acesso negado");
}

function gerarSenhaAleatoria(len = 14): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%";
  const buf = new Uint8Array(len);
  crypto.getRandomValues(buf);
  let out = "";
  for (let i = 0; i < len; i++) out += chars[buf[i] % chars.length];
  return out;
}

const criarUsuarioSchema = z.object({
  email: z.string().trim().email().max(255),
  senha: z.string().min(8).max(72),
  nome: z.string().trim().min(1).max(120),
  re: z.string().trim().max(20).optional().default("-"),
  posto_graduacao: z.string().trim().max(40).optional().default("A definir"),
  unidade: z.string().trim().max(120).optional().default(""),
  administrador: z.boolean().optional().default(true),
  unidade_id: z.number().int().positive().optional(),
});

export const criarUsuarioAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => criarUsuarioSchema.parse(input))
  .handler(async ({ data, context }) => {
    const escopo = await assertAdminUnidade(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Super administrador pode escolher qualquer unidade; administrador comum fica preso à sua.
    let unidadeDestino = escopo.unidadeId;
    if (data.unidade_id !== undefined) {
      if (!escopo.superAdmin) throw new Error("Apenas super administradores podem escolher a unidade.");
      const { data: unidadeExiste, error: uErr } = await supabaseAdmin
        .from("configuracao_unidade")
        .select("id")
        .eq("id", data.unidade_id)
        .eq("ativo", true)
        .maybeSingle();
      if (uErr) throw new Error(uErr.message);
      if (!unidadeExiste) throw new Error("Unidade não encontrada ou inativa.");
      unidadeDestino = data.unidade_id;
    }

    const { data: created, error: cErr } = await supabaseAdmin.auth.admin.createUser({
      email: data.email,
      password: data.senha,
      email_confirm: true,
      user_metadata: {
        nome: data.nome,
        re: data.re,
        posto_graduacao: data.posto_graduacao,
        unidade: data.unidade ?? "",
      },
    });
    if (cErr || !created?.user) throw new Error(cErr?.message ?? "Falha ao criar usuário");
    const newId = created.user.id;

    // O trigger handle_new_user cria profile + role 'usuario'.
    // Garante os dados do profile (idempotente) e ajusta a role.
    await supabaseAdmin.from("profiles").upsert({
      id: newId,
      unidade_id: unidadeDestino,
      nome: data.nome,
      re: data.re,
      posto_graduacao: data.posto_graduacao,
      unidade: data.unidade ?? "",
      perfil: data.administrador ? "administrador" : "usuario",
    });

    if (data.administrador) {
      await supabaseAdmin
        .from("user_roles")
        .upsert(
{ user_id: newId, role: "administrador" }, { onConflict: "user_id,role" });
    }

    await logAdminAction({
      adminId: context.userId,
      unidadeId: unidadeDestino,
      acao: "criar_usuario",
      metadata: { user_id: newId, email: data.email, administrador: data.administrador, unidade_id: unidadeDestino },
    });

    return { ok: true, user_id: newId };
  });

const userIdSchema = z.object({ userId: z.string().uuid() });

export const promoverParaAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => userIdSchema.parse(input))
  .handler(async ({ data, context }) => {
    const escopo = await assertAdminUnidade(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await assertMesmaUnidade(data.userId, escopo);
    const { error } = await supabaseAdmin
      .from("user_roles")
      .upsert(
{ user_id: data.userId, role: "administrador" }, { onConflict: "user_id,role" });
    if (error) throw new Error(error.message);
    await supabaseAdmin.from("profiles").update({ perfil: "administrador" }).eq("id", data.userId);
    await logAdminAction({
      adminId: context.userId,
      unidadeId: escopo.unidadeId,
      acao: "promover_admin",
      metadata: { user_id: data.userId },
    });
    return { ok: true };
  });

export const revogarAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => userIdSchema.parse(input))
  .handler(async ({ data, context }) => {
    const escopo = await assertAdminUnidade(context.userId);
    if (data.userId === context.userId) {
      throw new Error("Você não pode revogar seu próprio acesso de administrador.");
    }
    await assertMesmaUnidade(data.userId, escopo);
    const total = await countAdmins(escopo);
    if (total <= 1) {
      throw new Error("Não é possível revogar o último administrador do sistema.");
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("user_roles")
      .delete()
      .eq("user_id", data.userId)
      .eq("role", "administrador");
    if (error) throw new Error(error.message);
    await supabaseAdmin.from("profiles").update({ perfil: "usuario" }).eq("id", data.userId);
    await logAdminAction({
      adminId: context.userId,
      unidadeId: escopo.unidadeId,
      acao: "revogar_admin",
      metadata: { user_id: data.userId },
    });
    return { ok: true };
  });

export const excluirUsuarioAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => userIdSchema.parse(input))
  .handler(async ({ data, context }) => {
    const escopo = await assertAdminUnidade(context.userId);
    if (data.userId === context.userId) {
      throw new Error("Você não pode excluir sua própria conta.");
    }
    await assertMesmaUnidade(data.userId, escopo);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // Se for admin, garante que não é o último
    const { data: roles } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", data.userId);
    const eraAdmin = (roles ?? []).some((r) => r.role === "administrador");
    if (eraAdmin) {
      const total = await countAdmins(escopo);
      if (total <= 1) throw new Error("Não é possível excluir o último administrador do sistema.");
    }
    const { error } = await supabaseAdmin.auth.admin.deleteUser(data.userId);
    if (error) throw new Error(error.message);
    await logAdminAction({
      adminId: context.userId,
      unidadeId: escopo.unidadeId,
      acao: "excluir_usuario",
      metadata: { user_id: data.userId, era_admin: eraAdmin },
    });
    return { ok: true };
  });

export const resetarSenhaUsuario = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => userIdSchema.parse(input))
  .handler(async ({ data, context }) => {
    const escopo = await assertAdminUnidade(context.userId);
    await assertMesmaUnidade(data.userId, escopo);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const novaSenha = gerarSenhaAleatoria(14);
    const { error } = await supabaseAdmin.auth.admin.updateUserById(data.userId, {
      password: novaSenha,
    });
    if (error) throw new Error(error.message);
    await logAdminAction({
      adminId: context.userId,
      unidadeId: escopo.unidadeId,
      acao: "resetar_senha",
      metadata: { user_id: data.userId },
    });
    return { ok: true, senha: novaSenha };
  });
