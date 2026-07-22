
-- Helper: resolve date range from _ano/_mes
-- Reused patterns via inline logic in each fn.

CREATE OR REPLACE FUNCTION public.admin_estatisticas_por_dia(
  _ano text DEFAULT NULL, _mes text DEFAULT NULL,
  _tipo text DEFAULT NULL, _opm text DEFAULT NULL
) RETURNS TABLE(dia date, dejem bigint, delegada bigint, total bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  _y int := NULLIF(_ano,'')::int;
  _m int := NULLIF(_mes,'')::int;
  _di date; _df date;
BEGIN
  IF NOT public.has_role(auth.uid(),'administrador'::app_role) THEN
    RAISE EXCEPTION 'Acesso negado';
  END IF;
  IF _y IS NOT NULL THEN
    IF _m IS NOT NULL THEN
      _di := make_date(_y,_m,1);
      _df := (_di + interval '1 month - 1 day')::date;
    ELSE
      _di := make_date(_y,1,1);
      _df := make_date(_y,12,31);
    END IF;
  END IF;
  RETURN QUERY
  SELECT r.data_servico AS dia,
    count(*) FILTER (WHERE r.tipo_servico='DEJEM')::bigint,
    count(*) FILTER (WHERE r.tipo_servico='DELEGADA')::bigint,
    count(*)::bigint
  FROM public.relatorios r
  WHERE (_tipo IS NULL OR _tipo='' OR _tipo='TODOS' OR r.tipo_servico=_tipo)
    AND (_opm IS NULL OR _opm='' OR r.opm ILIKE '%'||_opm||'%')
    AND (_di IS NULL OR r.data_servico >= _di)
    AND (_df IS NULL OR r.data_servico <= _df)
    AND r.data_servico IS NOT NULL
  GROUP BY r.data_servico
  ORDER BY r.data_servico;
END; $$;

CREATE OR REPLACE FUNCTION public.admin_estatisticas_por_dow(
  _ano text DEFAULT NULL, _mes text DEFAULT NULL,
  _tipo text DEFAULT NULL, _opm text DEFAULT NULL
) RETURNS TABLE(dow int, total bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  _y int := NULLIF(_ano,'')::int;
  _m int := NULLIF(_mes,'')::int;
  _di date; _df date;
BEGIN
  IF NOT public.has_role(auth.uid(),'administrador'::app_role) THEN
    RAISE EXCEPTION 'Acesso negado';
  END IF;
  IF _y IS NOT NULL THEN
    IF _m IS NOT NULL THEN
      _di := make_date(_y,_m,1);
      _df := (_di + interval '1 month - 1 day')::date;
    ELSE
      _di := make_date(_y,1,1); _df := make_date(_y,12,31);
    END IF;
  END IF;
  RETURN QUERY
  SELECT EXTRACT(DOW FROM r.data_servico)::int AS dow, count(*)::bigint
  FROM public.relatorios r
  WHERE (_tipo IS NULL OR _tipo='' OR _tipo='TODOS' OR r.tipo_servico=_tipo)
    AND (_opm IS NULL OR _opm='' OR r.opm ILIKE '%'||_opm||'%')
    AND (_di IS NULL OR r.data_servico >= _di)
    AND (_df IS NULL OR r.data_servico <= _df)
    AND r.data_servico IS NOT NULL
  GROUP BY 1 ORDER BY 1;
END; $$;

CREATE OR REPLACE FUNCTION public.admin_estatisticas_por_subtipo(
  _ano text DEFAULT NULL, _mes text DEFAULT NULL,
  _tipo text DEFAULT NULL, _opm text DEFAULT NULL
) RETURNS TABLE(subtipo text, total bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  _y int := NULLIF(_ano,'')::int;
  _m int := NULLIF(_mes,'')::int;
  _di date; _df date;
BEGIN
  IF NOT public.has_role(auth.uid(),'administrador'::app_role) THEN
    RAISE EXCEPTION 'Acesso negado';
  END IF;
  IF _y IS NOT NULL THEN
    IF _m IS NOT NULL THEN
      _di := make_date(_y,_m,1);
      _df := (_di + interval '1 month - 1 day')::date;
    ELSE
      _di := make_date(_y,1,1); _df := make_date(_y,12,31);
    END IF;
  END IF;
  RETURN QUERY
  SELECT COALESCE(NULLIF(trim(r.dejem_subtipo),''),'(sem subtipo)') AS subtipo,
    count(*)::bigint
  FROM public.relatorios r
  WHERE r.tipo_servico='DEJEM'
    AND (_tipo IS NULL OR _tipo='' OR _tipo='TODOS' OR r.tipo_servico=_tipo)
    AND (_opm IS NULL OR _opm='' OR r.opm ILIKE '%'||_opm||'%')
    AND (_di IS NULL OR r.data_servico >= _di)
    AND (_df IS NULL OR r.data_servico <= _df)
  GROUP BY 1 ORDER BY 2 DESC;
END; $$;

CREATE OR REPLACE FUNCTION public.admin_estatisticas_top_usuarios(
  _ano text DEFAULT NULL, _mes text DEFAULT NULL,
  _tipo text DEFAULT NULL, _opm text DEFAULT NULL,
  _limit int DEFAULT 10
) RETURNS TABLE(usuario_id uuid, nome text, re text, total bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  _y int := NULLIF(_ano,'')::int;
  _m int := NULLIF(_mes,'')::int;
  _di date; _df date;
BEGIN
  IF NOT public.has_role(auth.uid(),'administrador'::app_role) THEN
    RAISE EXCEPTION 'Acesso negado';
  END IF;
  IF _y IS NOT NULL THEN
    IF _m IS NOT NULL THEN
      _di := make_date(_y,_m,1);
      _df := (_di + interval '1 month - 1 day')::date;
    ELSE
      _di := make_date(_y,1,1); _df := make_date(_y,12,31);
    END IF;
  END IF;
  RETURN QUERY
  SELECT r.usuario_id, COALESCE(p.nome, r.nome_responsavel, '(desconhecido)') AS nome,
    COALESCE(p.re, r.re_responsavel, '') AS re,
    count(*)::bigint
  FROM public.relatorios r
  LEFT JOIN public.profiles p ON p.id = r.usuario_id
  WHERE (_tipo IS NULL OR _tipo='' OR _tipo='TODOS' OR r.tipo_servico=_tipo)
    AND (_opm IS NULL OR _opm='' OR r.opm ILIKE '%'||_opm||'%')
    AND (_di IS NULL OR r.data_servico >= _di)
    AND (_df IS NULL OR r.data_servico <= _df)
  GROUP BY r.usuario_id, p.nome, r.nome_responsavel, p.re, r.re_responsavel
  ORDER BY 4 DESC
  LIMIT COALESCE(_limit,10);
END; $$;

CREATE OR REPLACE FUNCTION public.admin_estatisticas_integridade(
  _ano text DEFAULT NULL, _mes text DEFAULT NULL,
  _tipo text DEFAULT NULL, _opm text DEFAULT NULL
) RETURNS TABLE(data_suspeita bigint, trocou_dispositivo bigint, regerados bigint, atraso_medio_horas numeric)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  _y int := NULLIF(_ano,'')::int;
  _m int := NULLIF(_mes,'')::int;
  _di date; _df date;
BEGIN
  IF NOT public.has_role(auth.uid(),'administrador'::app_role) THEN
    RAISE EXCEPTION 'Acesso negado';
  END IF;
  IF _y IS NOT NULL THEN
    IF _m IS NOT NULL THEN
      _di := make_date(_y,_m,1);
      _df := (_di + interval '1 month - 1 day')::date;
    ELSE
      _di := make_date(_y,1,1); _df := make_date(_y,12,31);
    END IF;
  END IF;
  RETURN QUERY
  SELECT
    count(*) FILTER (WHERE r.data_suspeita = true)::bigint,
    count(*) FILTER (WHERE r.trocou_de_dispositivo = true)::bigint,
    count(*) FILTER (WHERE COALESCE(r.pdf_versao,1) > 1)::bigint,
    ROUND(AVG(EXTRACT(EPOCH FROM (r.enviado_em - r.data_servico::timestamptz))/3600.0)::numeric, 2)
  FROM public.relatorios r
  WHERE (_tipo IS NULL OR _tipo='' OR _tipo='TODOS' OR r.tipo_servico=_tipo)
    AND (_opm IS NULL OR _opm='' OR r.opm ILIKE '%'||_opm||'%')
    AND (_di IS NULL OR r.data_servico >= _di)
    AND (_df IS NULL OR r.data_servico <= _df);
END; $$;

CREATE OR REPLACE FUNCTION public.admin_estatisticas_heatmap(
  _ano text DEFAULT NULL, _mes text DEFAULT NULL,
  _tipo text DEFAULT NULL, _opm text DEFAULT NULL
) RETURNS TABLE(dow int, faixa int, total bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  _y int := NULLIF(_ano,'')::int;
  _m int := NULLIF(_mes,'')::int;
  _di date; _df date;
BEGIN
  IF NOT public.has_role(auth.uid(),'administrador'::app_role) THEN
    RAISE EXCEPTION 'Acesso negado';
  END IF;
  IF _y IS NOT NULL THEN
    IF _m IS NOT NULL THEN
      _di := make_date(_y,_m,1);
      _df := (_di + interval '1 month - 1 day')::date;
    ELSE
      _di := make_date(_y,1,1); _df := make_date(_y,12,31);
    END IF;
  END IF;
  RETURN QUERY
  SELECT
    EXTRACT(DOW FROM r.data_servico)::int AS dow,
    (EXTRACT(HOUR FROM r.hora_inicio)::int / 6) AS faixa,
    count(*)::bigint
  FROM public.relatorios r
  WHERE (_tipo IS NULL OR _tipo='' OR _tipo='TODOS' OR r.tipo_servico=_tipo)
    AND (_opm IS NULL OR _opm='' OR r.opm ILIKE '%'||_opm||'%')
    AND (_di IS NULL OR r.data_servico >= _di)
    AND (_df IS NULL OR r.data_servico <= _df)
    AND r.data_servico IS NOT NULL
    AND r.hora_inicio IS NOT NULL
  GROUP BY 1,2 ORDER BY 1,2;
END; $$;

CREATE OR REPLACE FUNCTION public.admin_estatisticas_detalhe_opm(
  _ano text DEFAULT NULL, _mes text DEFAULT NULL,
  _tipo text DEFAULT NULL, _opm text DEFAULT NULL
) RETURNS TABLE(opm text, total bigint, dejem bigint, delegada bigint,
  efetivo bigint, oficiais bigint, pracas bigint,
  viaturas4 bigint, viaturas2 bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  _y int := NULLIF(_ano,'')::int;
  _m int := NULLIF(_mes,'')::int;
  _di date; _df date;
BEGIN
  IF NOT public.has_role(auth.uid(),'administrador'::app_role) THEN
    RAISE EXCEPTION 'Acesso negado';
  END IF;
  IF _y IS NOT NULL THEN
    IF _m IS NOT NULL THEN
      _di := make_date(_y,_m,1);
      _df := (_di + interval '1 month - 1 day')::date;
    ELSE
      _di := make_date(_y,1,1); _df := make_date(_y,12,31);
    END IF;
  END IF;
  RETURN QUERY
  SELECT
    COALESCE(NULLIF(trim(r.opm),''),'Não informado') AS opm,
    count(*)::bigint,
    count(*) FILTER (WHERE r.tipo_servico='DEJEM')::bigint,
    count(*) FILTER (WHERE r.tipo_servico='DELEGADA')::bigint,
    COALESCE(sum(r.total_efetivo),0)::bigint,
    COALESCE(sum(r.oficiais),0)::bigint,
    COALESCE(sum(r.pracas),0)::bigint,
    COALESCE(sum(r.viaturas_4_rodas),0)::bigint,
    COALESCE(sum(r.viaturas_2_rodas),0)::bigint
  FROM public.relatorios r
  WHERE (_tipo IS NULL OR _tipo='' OR _tipo='TODOS' OR r.tipo_servico=_tipo)
    AND (_opm IS NULL OR _opm='' OR r.opm ILIKE '%'||_opm||'%')
    AND (_di IS NULL OR r.data_servico >= _di)
    AND (_df IS NULL OR r.data_servico <= _df)
  GROUP BY 1 ORDER BY 2 DESC;
END; $$;
