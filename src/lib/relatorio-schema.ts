import { z } from "zod";

// Traduz mensagens padrão do Zod para português (fallback para qualquer
// validação que não tenha `message` explícito).
z.setErrorMap((issue, ctx) => {
  if (issue.code === z.ZodIssueCode.too_small) {
    const min = (issue as { minimum?: number | bigint }).minimum ?? 0;
    if (issue.type === "string") {
      return { message: min === 1 ? "Obrigatório" : `Mínimo ${min} caracteres` };
    }
    if (issue.type === "number") return { message: `Deve ser ≥ ${min}` };
    if (issue.type === "array") return { message: `Adicione ao menos ${min} item(ns)` };
  }
  if (issue.code === z.ZodIssueCode.too_big) {
    const max = (issue as { maximum?: number | bigint }).maximum ?? 0;
    if (issue.type === "string") return { message: `Máximo ${max} caracteres` };
    if (issue.type === "number") return { message: `Deve ser ≤ ${max}` };
    if (issue.type === "array") return { message: `No máximo ${max} item(ns)` };
  }
  if (issue.code === z.ZodIssueCode.invalid_type) {
    return { message: "Valor inválido" };
  }
  if (issue.code === z.ZodIssueCode.invalid_string) {
    return { message: "Formato inválido" };
  }
  if (issue.code === z.ZodIssueCode.invalid_enum_value) {
    return { message: "Selecione uma opção válida" };
  }
  return { message: ctx.defaultError };
});

// Aceita "" como estado inicial (nada selecionado) mas exige DEJEM/DELEGADA
// para avançar da etapa 1.
export const tipoServicoSchema = z.enum(["DEJEM", "DELEGADA"], {
  message: "Selecione o tipo de serviço (DEJEM ou DELEGADA)",
});
export type TipoServico = z.infer<typeof tipoServicoSchema>;

export const integranteSchema = z
  .object({
    posto_graduacao: z.string().trim().min(1, "Obrigatório").max(50),
    re: z.string().trim().min(1, "Obrigatório").max(20),
    nome: z.string().trim().min(1, "Obrigatório").max(120),
    qra: z.string().trim().max(20, "Máximo 20 caracteres").optional().default(""),
    // Telefone e assinatura só são exigidos quando o integrante está PRESENTE.
    telefone: z.string().trim().max(30, "Telefone muito longo"),
    assinatura_png: z.string().max(200_000),
    encarregado: z.boolean().optional().default(false),
    ausente: z.boolean().optional().default(false),
  })
  .superRefine((v, ctx) => {
    if (v.ausente) return;
    if (!v.qra || v.qra.trim().length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["qra"],
        message: "Informe o QRA (nome de guerra) deste integrante",
      });
    }
    if (v.telefone.replace(/\D/g, "").length < 10) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["telefone"],
        message: "Informe o telefone com DDD (mínimo 10 dígitos)",
      });
    }
    if (v.assinatura_png.length < 50) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["assinatura_png"],
        message: "Assinatura obrigatória",
      });
    }
  });
export type Integrante = z.infer<typeof integranteSchema>;


// Limites alinhados ao espaço real das células no PDF (uma linha, sem wrap).
export const DIST_VIATURA_MAX = 20;
export const DIST_EQUIPE_MAX = 240;
export const DIST_LOCAL_MAX = 35;
export const distribuicaoSchema = z.object({
  viatura: z.string().trim().max(DIST_VIATURA_MAX, `Máximo ${DIST_VIATURA_MAX} caracteres`).optional().default(""),
  equipe: z.string().trim().max(DIST_EQUIPE_MAX, `Máximo ${DIST_EQUIPE_MAX} caracteres`).optional().default(""),
  local: z.string().trim().max(DIST_LOCAL_MAX, `Máximo ${DIST_LOCAL_MAX} caracteres`).optional().default(""),
  tipo_equipe: z.enum(["VIATURA_4_RODAS", "MOTOS"]).optional().default("VIATURA_4_RODAS"),
  grupo_equipe: z.string().uuid().nullable().optional().default(null),
});
export type DistribuicaoLinha = z.infer<typeof distribuicaoSchema>;

// Uma linha é considerada "iniciada" quando o usuário preencheu viatura
// ou local — nesse caso é obrigatório selecionar pelo menos um integrante
// (com QRA) para a equipe.
function linhaDistribuicaoIniciada(d: { viatura?: string; local?: string; equipe?: string }): boolean {
  return (
    (d.viatura ?? "").trim().length > 0 ||
    (d.local ?? "").trim().length > 0 ||
    (d.equipe ?? "").trim().length > 0
  );
}
function parseLabelsEquipe(equipe: string): string[] {
  return (equipe ?? "")
    .split(";")
    .map((s) => s.trim())
    .filter(Boolean);
}
function validarDistribuicao(
  dist: { viatura?: string; equipe?: string; local?: string; tipo_equipe?: "VIATURA_4_RODAS" | "MOTOS"; grupo_equipe?: string | null }[] | undefined,
  ctx: z.RefinementCtx,
) {
  const vistas = new Map<string, number>(); // labelUpper -> primeira linha em que apareceu
  const prefixosMoto = new Map<string, number>();
  const gruposMoto = new Map<string, number[]>();
  (dist ?? []).forEach((linha, idx) => {
    if (!linhaDistribuicaoIniciada(linha)) return;
    const equipe = (linha.equipe ?? "").trim();
    if (equipe.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["distribuicao", idx, "equipe"],
        message: "Selecione ao menos 1 integrante (com QRA) para esta equipe.",
      });
      return;
    }
    if (linha.tipo_equipe === "MOTOS") {
      if (!linha.grupo_equipe) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["distribuicao", idx, "grupo_equipe"],
          message: "Não foi possível identificar esta equipe de motos. Troque para viatura e selecione motos novamente.",
        });
      } else {
        gruposMoto.set(linha.grupo_equipe, [...(gruposMoto.get(linha.grupo_equipe) ?? []), idx]);
      }
      if (!(linha.viatura ?? "").trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["distribuicao", idx, "viatura"],
          message: "Informe o prefixo desta moto.",
        });
      }
      if (parseLabelsEquipe(equipe).length !== 1) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["distribuicao", idx, "equipe"],
          message: "Selecione exatamente 1 policial para esta moto.",
        });
      }
      const prefixo = (linha.viatura ?? "").trim().toUpperCase();
      const anterior = prefixosMoto.get(prefixo);
      if (prefixo && anterior !== undefined) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["distribuicao", idx, "viatura"],
          message: "Este prefixo já foi usado em outra moto. Informe um prefixo diferente.",
        });
      } else if (prefixo) {
        prefixosMoto.set(prefixo, idx);
      }
    }
    const labels = parseLabelsEquipe(equipe);
    for (const label of labels) {
      const key = label.toUpperCase();
      const anterior = vistas.get(key);
      if (anterior !== undefined && anterior !== idx) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["distribuicao", idx, "equipe"],
          message: `"${label}" já está na Equipe ${anterior + 1}. Um policial só pode estar em uma equipe.`,
        });
      } else if (anterior === undefined) {
        vistas.set(key, idx);
      }
      // QRA obrigatório: rótulo não pode terminar em "PM" (postos PMESP
      // terminam em PM; um rótulo com QRA termina no sobrenome).
      const ultimoToken = label.trim().split(/\s+/).pop() ?? "";
      if (ultimoToken.toUpperCase() === "PM") {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["distribuicao", idx, "equipe"],
          message: `Selecione o QRA de "${label}" antes de prosseguir.`,
        });
      }
    }
  });
  gruposMoto.forEach((indices) => {
    const locais = new Set(indices.map((idx) => (dist?.[idx]?.local ?? "").trim().toUpperCase()));
    if (locais.size > 1) {
      indices.forEach((idx) => ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["distribuicao", idx, "local"],
        message: "Todas as motos desta equipe devem usar o mesmo Local de Emprego.",
      }));
    }
  });
}

export const step1BaseSchema = z.object({
  // Aceita "" como estado inicial (rascunho), mas é validado abaixo.
  tipo_servico: z.union([tipoServicoSchema, z.literal("")]),
  dejem_subtipo: z.string().trim().max(80),
  numero_escala: z.string().trim().min(1, "Obrigatório").max(50),
  opm: z.string().trim().min(1, "Obrigatório").max(100),
  data_servico: z.string().min(1, "Obrigatório"),
  hora_inicio: z.string().min(1, "Obrigatório"),
  hora_termino: z.string().min(1, "Obrigatório"),
  mapa_forca: z
    .string()
    .trim()
    .max(15, "Máximo 15 dígitos")
    .regex(/^\d*$/, "Apenas números")
    .optional()
    .default(""),
  protocolo_resultado: z
    .string()
    .trim()
    .max(15, "Máximo 15 dígitos")
    .regex(/^\d*$/, "Apenas números")
    .optional()
    .default(""),
});

// Limites de campos longos — dimensionados para caber na caixa fixa do PDF
// (histórico e observações não geram nova página).
export const HISTORICO_MAX = 1000;
export const OBSERVACOES_MAX = 700;

export const PROCESSO_SEI_MAX = 30;

export const step1Schema = step1BaseSchema
  .refine(
    (v) => v.tipo_servico === "DEJEM" || v.tipo_servico === "DELEGADA",
    { path: ["tipo_servico"], message: "Selecione o tipo de serviço (DEJEM ou DELEGADA)" },
  )
  .refine(
    (v) => v.tipo_servico !== "DEJEM" || (v.dejem_subtipo && v.dejem_subtipo.trim().length > 0),
    { path: ["dejem_subtipo"], message: "Selecione a categoria da escala DEJEM" },
  );


export const step2Schema = z.object({
  oficiais: z.coerce.number().int().min(0, "≥ 0"),
  pracas: z.coerce.number().int().min(0, "≥ 0"),
  viaturas_4_rodas: z.coerce.number().int().min(0, "≥ 0"),
  viaturas_2_rodas: z.coerce.number().int().min(0, "≥ 0"),
});

export const step3Schema = z.object({
  equipe: z.array(integranteSchema).min(1, "Adicione ao menos 1 integrante"),
});

// Se houver qualquer integrante marcado como AUSENTE, o Processo SEI é obrigatório.
export const step4Schema = z
  .object({
    historico: z.string().trim().max(HISTORICO_MAX, `Máximo ${HISTORICO_MAX} caracteres`),
    processo_sei: z.string().trim().max(PROCESSO_SEI_MAX, `Máximo ${PROCESSO_SEI_MAX} caracteres`).optional().default(""),
    equipe: z.array(integranteSchema).optional().default([]),
  })
  .superRefine((v, ctx) => {
    const temAusente = (v.equipe ?? []).some((m) => m.ausente);
    if (temAusente && (!v.processo_sei || v.processo_sei.trim().length === 0)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["processo_sei"],
        message:
          "Como há integrante(s) marcado(s) como ausente, informe o número do Processo SEI da parte confeccionada.",
      });
    }
  });

export const step5Schema = z.object({
  observacoes: z.string().trim().max(OBSERVACOES_MAX, `Máximo ${OBSERVACOES_MAX} caracteres`),
});

export const step6Schema = z
  .object({
    distribuicao: z.array(distribuicaoSchema).optional().default([]),
  })
  .superRefine((v, ctx) => validarDistribuicao(v.distribuicao, ctx));


export const step7Schema = z.object({
  chefe_escala_posto: z.string().trim().min(1, "Selecione o Chefe de Escala").max(50),
  chefe_escala_nome: z.string().trim().min(1, "Selecione o Chefe de Escala").max(120),
  chefe_escala_assinatura: z
    .string()
    .min(50, "Assine no quadro do Chefe de Escala antes de continuar"),
});

export const SICOORDOP_JUSTIFICATIVA_MIN = 10;

export const stepMapaSchema = z
  .object({
    sicoordop_indisponivel: z.boolean().optional().default(false),
    mapa_forca: z
      .string()
      .trim()
      .max(15, "Máximo 15 dígitos")
      .regex(/^\d*$/, "Apenas números")
      .optional()
      .default(""),
    protocolo_resultado: z
      .string()
      .trim()
      .max(15, "Máximo 15 dígitos")
      .regex(/^\d*$/, "Apenas números")
      .optional()
      .default(""),
    observacoes: z
      .string()
      .trim()
      .max(OBSERVACOES_MAX, `Máximo ${OBSERVACOES_MAX} caracteres`)
      .optional()
      .default(""),
    historico: z
      .string()
      .trim()
      .max(HISTORICO_MAX, `Máximo ${HISTORICO_MAX} caracteres`)
      .optional()
      .default(""),
  })
  .superRefine((v, ctx) => {
    if (v.sicoordop_indisponivel) {
      if ((v.historico ?? "").trim().length < SICOORDOP_JUSTIFICATIVA_MIN) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["historico"],
          message: `Volte à Etapa 4 (Histórico) e descreva o problema do SICOORDOP (mínimo ${SICOORDOP_JUSTIFICATIVA_MIN} caracteres).`,
        });
      }
      return;
    }
    if (!v.mapa_forca || !/^\d+$/.test(v.mapa_forca)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["mapa_forca"],
        message: "Informe o número do MAPA FORÇA SICOORDOP",
      });
    }
    if (!v.protocolo_resultado || !/^\d+$/.test(v.protocolo_resultado)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["protocolo_resultado"],
        message: "Informe o número do PROTOCOLO DE RESULTADO",
      });
    }
  });


// Janela aceita para data_servico: até 1 dia no futuro e até 30 dias no passado.
export const DATA_SERVICO_MAX_FUTURO_DIAS = 1;
export const DATA_SERVICO_MAX_PASSADO_DIAS = 30;

export function avaliarDataServico(
  dataISO: string,
  agora: Date = new Date(),
): { ok: boolean; motivo?: "futura" | "muito_antiga"; diasDiferenca: number } {
  if (!dataISO) return { ok: false, motivo: "muito_antiga", diasDiferenca: 0 };
  const alvo = new Date(`${dataISO}T12:00:00`);
  if (isNaN(alvo.getTime())) return { ok: false, motivo: "muito_antiga", diasDiferenca: 0 };
  const hoje = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate(), 12, 0, 0);
  const dias = Math.round((alvo.getTime() - hoje.getTime()) / 86400000);
  if (dias > DATA_SERVICO_MAX_FUTURO_DIAS) return { ok: false, motivo: "futura", diasDiferenca: dias };
  if (dias < -DATA_SERVICO_MAX_PASSADO_DIAS) return { ok: false, motivo: "muito_antiga", diasDiferenca: dias };
  return { ok: true, diasDiferenca: dias };
}

export const relatorioSchema = step1BaseSchema
  .extend({
    oficiais: z.coerce.number().int().min(0),
    pracas: z.coerce.number().int().min(0),
    viaturas_4_rodas: z.coerce.number().int().min(0),
    viaturas_2_rodas: z.coerce.number().int().min(0),
    equipe: z.array(integranteSchema).min(1, "Adicione ao menos 1 integrante"),
    historico: z.string().trim().max(HISTORICO_MAX),
    processo_sei: z.string().trim().max(PROCESSO_SEI_MAX).optional().default(""),
    observacoes: z.string().trim().max(OBSERVACOES_MAX),
    distribuicao: z.array(distribuicaoSchema).optional().default([]),
    chefe_escala_posto: z.string().trim().min(1, "Selecione o Chefe de Escala").max(50, "Máximo 50 caracteres"),
    chefe_escala_nome: z.string().trim().min(1, "Selecione o Chefe de Escala").max(120, "Máximo 120 caracteres"),
    chefe_escala_assinatura: z.string().min(50, "Assine no quadro do Chefe de Escala antes de continuar"),
    sicoordop_indisponivel: z.boolean().optional().default(false),
    escala_upload_path: z.string().max(400).nullable().optional(),
  })
  .refine(
    (v) => v.tipo_servico === "DEJEM" || v.tipo_servico === "DELEGADA",
    { path: ["tipo_servico"], message: "Selecione o tipo de serviço (DEJEM ou DELEGADA)" },
  )
  .refine(
    (v) => v.tipo_servico !== "DEJEM" || (v.dejem_subtipo && v.dejem_subtipo.trim().length > 0),
    { path: ["dejem_subtipo"], message: "Selecione a categoria da escala DEJEM" },
  )
  .refine(
    (v) => !!v.sicoordop_indisponivel || (!!v.mapa_forca && /^\d+$/.test(v.mapa_forca)),
    { path: ["mapa_forca"], message: "Informe o número do MAPA FORÇA SICOORDOP" },
  )
  .refine(
    (v) => !!v.sicoordop_indisponivel || (!!v.protocolo_resultado && /^\d+$/.test(v.protocolo_resultado)),
    { path: ["protocolo_resultado"], message: "Informe o número do PROTOCOLO DE RESULTADO" },
  )
  .refine(
    (v) => !v.sicoordop_indisponivel || (v.historico ?? "").trim().length >= SICOORDOP_JUSTIFICATIVA_MIN,
    {
      path: ["historico"],
      message: `Como o SICOORDOP está indisponível, descreva o problema na Etapa 4 — Histórico (mínimo ${SICOORDOP_JUSTIFICATIVA_MIN} caracteres).`,
    },
  )
  .refine(
    (v) => !v.equipe.some((m) => m.ausente) || (v.processo_sei && v.processo_sei.trim().length > 0),
    {
      path: ["processo_sei"],
      message:
        "Como há integrante(s) ausente(s), informe o número do Processo SEI da parte confeccionada.",
    },
  )
  .superRefine((v, ctx) => {
    // Item 6 — janela de datas plausíveis
    const av = avaliarDataServico(v.data_servico);
    if (!av.ok) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["data_servico"],
        message:
          av.motivo === "futura"
            ? "Data do serviço não pode ser mais de 1 dia no futuro."
            : `Data do serviço muito antiga (mais de ${DATA_SERVICO_MAX_PASSADO_DIAS} dias). Verifique.`,
      });
    }
    // Item 8 — integrante duplicado por RE
    const vistos = new Map<string, number>();
    v.equipe.forEach((m, idx) => {
      const re = (m.re ?? "").trim();
      if (!re) return;
      const anterior = vistos.get(re);
      if (anterior !== undefined) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["equipe", idx, "re"],
          message: `RE ${re} já foi adicionado (integrante ${anterior + 1}).`,
        });
      } else {
        vistos.set(re, idx);
      }
    });
    // Distribuição — se a linha foi iniciada, QRA/integrantes são obrigatórios.
    validarDistribuicao(v.distribuicao, ctx);
  });


export type RelatorioFormData = z.infer<typeof relatorioSchema>;
// Após validação final, tipo_servico nunca é "".
export type RelatorioFinal = Omit<RelatorioFormData, "tipo_servico"> & {
  tipo_servico: TipoServico;
};

export const defaultRelatorio: RelatorioFormData = {
  tipo_servico: "",
  dejem_subtipo: "",
  numero_escala: "",
  opm: "7°BPM/I",
  data_servico: "",
  hora_inicio: "",
  hora_termino: "",
  mapa_forca: "",
  protocolo_resultado: "",
  oficiais: 0,
  pracas: 0,
  viaturas_4_rodas: 0,
  viaturas_2_rodas: 0,
  equipe: [{ posto_graduacao: "", re: "", nome: "", qra: "", telefone: "", assinatura_png: "", encarregado: false, ausente: false }],
  historico: "",
  processo_sei: "",
  observacoes: "",
  distribuicao: [{ viatura: "", equipe: "", local: "", tipo_equipe: "VIATURA_4_RODAS", grupo_equipe: null }],
  chefe_escala_posto: "",
  chefe_escala_nome: "",
  chefe_escala_assinatura: "",
  sicoordop_indisponivel: false,
  escala_upload_path: null,
};


export const STORAGE_KEY = "dejem:rascunho:v1";
