
-- ========================================================================
-- Bloco 1: Robustez e desempenho
-- ========================================================================

-- Extensão para busca ilike acelerada
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- ========== Índices em relatorios ==========
CREATE INDEX IF NOT EXISTS idx_relatorios_enviado_em_desc
  ON public.relatorios (enviado_em DESC NULLS LAST);
CREATE INDEX IF NOT EXISTS idx_relatorios_data_servico
  ON public.relatorios (data_servico);
CREATE INDEX IF NOT EXISTS idx_relatorios_tipo_servico
  ON public.relatorios (tipo_servico);
CREATE INDEX IF NOT EXISTS idx_relatorios_usuario_id
  ON public.relatorios (usuario_id);
CREATE INDEX IF NOT EXISTS idx_relatorios_protocolo
  ON public.relatorios (protocolo);
CREATE INDEX IF NOT EXISTS idx_relatorios_codigo_relatorio
  ON public.relatorios (codigo_relatorio);

-- Índices trigram para busca por texto (ilike '%x%')
CREATE INDEX IF NOT EXISTS idx_relatorios_opm_trgm
  ON public.relatorios USING gin (opm gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_relatorios_chefe_nome_trgm
  ON public.relatorios USING gin (chefe_escala_nome gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_relatorios_coordenador_nome_trgm
  ON public.relatorios USING gin (coordenador_nome gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_relatorios_numero_escala_trgm
  ON public.relatorios USING gin (numero_escala gin_trgm_ops);

-- ========== Índices em notificacoes ==========
CREATE INDEX IF NOT EXISTS idx_notificacoes_role_lida_criado
  ON public.notificacoes (destinatario_role, lida, criado_em DESC);
CREATE INDEX IF NOT EXISTS idx_notificacoes_relatorio
  ON public.notificacoes (relatorio_id);

-- ========== Índices em admin_auditoria ==========
CREATE INDEX IF NOT EXISTS idx_admin_auditoria_admin_criado
  ON public.admin_auditoria (admin_id, criado_em DESC);
CREATE INDEX IF NOT EXISTS idx_admin_auditoria_relatorio
  ON public.admin_auditoria (relatorio_id);
CREATE INDEX IF NOT EXISTS idx_admin_auditoria_criado_em
  ON public.admin_auditoria (criado_em DESC);

-- ========== Índices em sistema_logs ==========
CREATE INDEX IF NOT EXISTS idx_sistema_logs_criado_em
  ON public.sistema_logs (criado_em DESC);
CREATE INDEX IF NOT EXISTS idx_sistema_logs_user_id
  ON public.sistema_logs (user_id);

-- ========== RPCs de estatísticas ==========

-- Filtros: ano/mês/tipo/OPM. Todos opcionais (null / "" para "todos").
-- SECURITY DEFINER + checagem de admin dentro da função.

CREATE OR REPLACE FUNCTION public.admin_estatisticas_por_mes(
  _ano text DEFAULT NULL,
  _mes text DEFAULT NULL,
  _tipo text DEFAULT NULL,
  _opm  text DEFAULT NULL
)
RETURNS TABLE (
  mes text,
  dejem bigint,
  delegada bigint,
  total bigint
)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _y int := NULLIF(_ano, '')::int;
  _m int := NULLIF(_mes, '')::int;
  _di date;
  _df date;
BEGIN
  IF NOT public.has_role(auth.uid(), 'administrador'::app_role) THEN
    RAISE EXCEPTION 'Acesso negado';
  END IF;

  IF _y IS NOT NULL THEN
    IF _m IS NOT NULL THEN
      _di := make_date(_y, _m, 1);
      _df := (_di + interval '1 month - 1 day')::date;
    ELSE
      _di := make_date(_y, 1, 1);
      _df := make_date(_y, 12, 31);
    END IF;
  END IF;

  RETURN QUERY
  SELECT
    to_char(r.data_servico, 'YYYY-MM') AS mes,
    count(*) FILTER (WHERE r.tipo_servico = 'DEJEM')::bigint AS dejem,
    count(*) FILTER (WHERE r.tipo_servico = 'DELEGADA')::bigint AS delegada,
    count(*)::bigint AS total
  FROM public.relatorios r
  WHERE (_tipo IS NULL OR _tipo = '' OR _tipo = 'TODOS' OR r.tipo_servico = _tipo)
    AND (_opm  IS NULL OR _opm  = '' OR r.opm ILIKE '%' || _opm || '%')
    AND (_di   IS NULL OR r.data_servico >= _di)
    AND (_df   IS NULL OR r.data_servico <= _df)
    AND r.data_servico IS NOT NULL
  GROUP BY to_char(r.data_servico, 'YYYY-MM')
  ORDER BY to_char(r.data_servico, 'YYYY-MM');
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_estatisticas_por_opm(
  _ano text DEFAULT NULL,
  _mes text DEFAULT NULL,
  _tipo text DEFAULT NULL,
  _opm  text DEFAULT NULL,
  _limit int DEFAULT 10
)
RETURNS TABLE (
  opm text,
  total bigint
)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _y int := NULLIF(_ano, '')::int;
  _m int := NULLIF(_mes, '')::int;
  _di date;
  _df date;
BEGIN
  IF NOT public.has_role(auth.uid(), 'administrador'::app_role) THEN
    RAISE EXCEPTION 'Acesso negado';
  END IF;

  IF _y IS NOT NULL THEN
    IF _m IS NOT NULL THEN
      _di := make_date(_y, _m, 1);
      _df := (_di + interval '1 month - 1 day')::date;
    ELSE
      _di := make_date(_y, 1, 1);
      _df := make_date(_y, 12, 31);
    END IF;
  END IF;

  RETURN QUERY
  SELECT
    COALESCE(NULLIF(trim(r.opm), ''), 'Não informado') AS opm,
    count(*)::bigint AS total
  FROM public.relatorios r
  WHERE (_tipo IS NULL OR _tipo = '' OR _tipo = 'TODOS' OR r.tipo_servico = _tipo)
    AND (_opm  IS NULL OR _opm  = '' OR r.opm ILIKE '%' || _opm || '%')
    AND (_di   IS NULL OR r.data_servico >= _di)
    AND (_df   IS NULL OR r.data_servico <= _df)
  GROUP BY 1
  ORDER BY 2 DESC
  LIMIT COALESCE(_limit, 10);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_estatisticas_totais(
  _ano text DEFAULT NULL,
  _mes text DEFAULT NULL,
  _tipo text DEFAULT NULL,
  _opm  text DEFAULT NULL
)
RETURNS TABLE (
  total bigint,
  dejem bigint,
  delegada bigint,
  efetivo bigint,
  oficiais bigint,
  pracas bigint,
  viaturas4 bigint,
  viaturas2 bigint
)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _y int := NULLIF(_ano, '')::int;
  _m int := NULLIF(_mes, '')::int;
  _di date;
  _df date;
BEGIN
  IF NOT public.has_role(auth.uid(), 'administrador'::app_role) THEN
    RAISE EXCEPTION 'Acesso negado';
  END IF;

  IF _y IS NOT NULL THEN
    IF _m IS NOT NULL THEN
      _di := make_date(_y, _m, 1);
      _df := (_di + interval '1 month - 1 day')::date;
    ELSE
      _di := make_date(_y, 1, 1);
      _df := make_date(_y, 12, 31);
    END IF;
  END IF;

  RETURN QUERY
  SELECT
    count(*)::bigint,
    count(*) FILTER (WHERE r.tipo_servico = 'DEJEM')::bigint,
    count(*) FILTER (WHERE r.tipo_servico = 'DELEGADA')::bigint,
    COALESCE(sum(r.total_efetivo), 0)::bigint,
    COALESCE(sum(r.oficiais), 0)::bigint,
    COALESCE(sum(r.pracas), 0)::bigint,
    COALESCE(sum(r.viaturas_4_rodas), 0)::bigint,
    COALESCE(sum(r.viaturas_2_rodas), 0)::bigint
  FROM public.relatorios r
  WHERE (_tipo IS NULL OR _tipo = '' OR _tipo = 'TODOS' OR r.tipo_servico = _tipo)
    AND (_opm  IS NULL OR _opm  = '' OR r.opm ILIKE '%' || _opm || '%')
    AND (_di   IS NULL OR r.data_servico >= _di)
    AND (_df   IS NULL OR r.data_servico <= _df);
END;
$$;

-- Contagem de relatórios por usuário
CREATE OR REPLACE FUNCTION public.admin_contagem_relatorios_por_usuario()
RETURNS TABLE (usuario_id uuid, total bigint)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'administrador'::app_role) THEN
    RAISE EXCEPTION 'Acesso negado';
  END IF;

  RETURN QUERY
  SELECT r.usuario_id, count(*)::bigint
  FROM public.relatorios r
  WHERE r.usuario_id IS NOT NULL
  GROUP BY r.usuario_id;
END;
$$;

-- ========== Manutenção: limpar logs antigos ==========
CREATE OR REPLACE FUNCTION public.admin_limpar_logs_antigos(_dias int DEFAULT 180)
RETURNS TABLE (tabela text, removidos bigint)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _corte timestamptz := now() - make_interval(days => GREATEST(_dias, 30));
  _n1 bigint;
  _n2 bigint;
  _n3 bigint;
BEGIN
  IF NOT public.has_role(auth.uid(), 'administrador'::app_role) THEN
    RAISE EXCEPTION 'Acesso negado';
  END IF;

  DELETE FROM public.admin_auditoria WHERE criado_em < _corte;
  GET DIAGNOSTICS _n1 = ROW_COUNT;

  DELETE FROM public.sistema_logs WHERE criado_em < _corte;
  GET DIAGNOSTICS _n2 = ROW_COUNT;

  DELETE FROM public.notificacoes
   WHERE lida = true AND criado_em < _corte;
  GET DIAGNOSTICS _n3 = ROW_COUNT;

  RETURN QUERY VALUES
    ('admin_auditoria', _n1),
    ('sistema_logs',    _n2),
    ('notificacoes',    _n3);
END;
$$;

-- Permissões de execução das funções
REVOKE ALL ON FUNCTION public.admin_estatisticas_por_mes(text, text, text, text) FROM public;
REVOKE ALL ON FUNCTION public.admin_estatisticas_por_opm(text, text, text, text, int) FROM public;
REVOKE ALL ON FUNCTION public.admin_estatisticas_totais(text, text, text, text) FROM public;
REVOKE ALL ON FUNCTION public.admin_contagem_relatorios_por_usuario() FROM public;
REVOKE ALL ON FUNCTION public.admin_limpar_logs_antigos(int) FROM public;

GRANT EXECUTE ON FUNCTION public.admin_estatisticas_por_mes(text, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_estatisticas_por_opm(text, text, text, text, int) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_estatisticas_totais(text, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_contagem_relatorios_por_usuario() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_limpar_logs_antigos(int) TO authenticated;
