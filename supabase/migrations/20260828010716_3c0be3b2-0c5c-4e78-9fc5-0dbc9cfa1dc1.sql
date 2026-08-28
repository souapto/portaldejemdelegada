-- filtro padrão: administrador só enxerga a própria unidade

CREATE OR REPLACE FUNCTION public.admin_contagem_relatorios_por_usuario()
 RETURNS TABLE(usuario_id uuid, total bigint)
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE _u int := public.unidade_do_usuario(auth.uid());
        _s boolean := public.is_super_admin(auth.uid());
BEGIN
  IF NOT public.has_role(auth.uid(), 'administrador'::app_role) AND NOT _s THEN
    RAISE EXCEPTION 'Acesso negado';
  END IF;
  RETURN QUERY
  SELECT r.usuario_id, count(*)::bigint
  FROM public.relatorios r
  WHERE r.usuario_id IS NOT NULL AND (_s OR r.unidade_id = _u)
  GROUP BY r.usuario_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_estatisticas_totais(_ano text DEFAULT NULL, _mes text DEFAULT NULL, _tipo text DEFAULT NULL, _opm text DEFAULT NULL)
 RETURNS TABLE(total bigint, dejem bigint, delegada bigint, efetivo bigint, oficiais bigint, pracas bigint, viaturas4 bigint, viaturas2 bigint)
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE _y int := NULLIF(_ano,'')::int; _m int := NULLIF(_mes,'')::int; _di date; _df date;
        _u int := public.unidade_do_usuario(auth.uid()); _s boolean := public.is_super_admin(auth.uid());
BEGIN
  IF NOT public.has_role(auth.uid(),'administrador'::app_role) AND NOT _s THEN RAISE EXCEPTION 'Acesso negado'; END IF;
  IF _y IS NOT NULL THEN
    IF _m IS NOT NULL THEN _di := make_date(_y,_m,1); _df := (_di + interval '1 month - 1 day')::date;
    ELSE _di := make_date(_y,1,1); _df := make_date(_y,12,31); END IF;
  END IF;
  RETURN QUERY
  SELECT count(*)::bigint,
    count(*) FILTER (WHERE r.tipo_servico='DEJEM')::bigint,
    count(*) FILTER (WHERE r.tipo_servico='DELEGADA')::bigint,
    COALESCE(sum(r.total_efetivo),0)::bigint,
    COALESCE(sum(r.oficiais),0)::bigint,
    COALESCE(sum(r.pracas),0)::bigint,
    COALESCE(sum(r.viaturas_4_rodas),0)::bigint,
    COALESCE(sum(r.viaturas_2_rodas),0)::bigint
  FROM public.relatorios r
  WHERE (_s OR r.unidade_id = _u)
    AND (_tipo IS NULL OR _tipo='' OR _tipo='TODOS' OR r.tipo_servico=_tipo)
    AND (_opm IS NULL OR _opm='' OR r.opm ILIKE '%'||_opm||'%')
    AND (_di IS NULL OR r.data_servico >= _di)
    AND (_df IS NULL OR r.data_servico <= _df);
END; $function$;

CREATE OR REPLACE FUNCTION public.admin_estatisticas_por_mes(_ano text DEFAULT NULL, _mes text DEFAULT NULL, _tipo text DEFAULT NULL, _opm text DEFAULT NULL)
 RETURNS TABLE(mes text, dejem bigint, delegada bigint, total bigint)
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE _y int := NULLIF(_ano,'')::int; _m int := NULLIF(_mes,'')::int; _di date; _df date;
        _u int := public.unidade_do_usuario(auth.uid()); _s boolean := public.is_super_admin(auth.uid());
BEGIN
  IF NOT public.has_role(auth.uid(),'administrador'::app_role) AND NOT _s THEN RAISE EXCEPTION 'Acesso negado'; END IF;
  IF _y IS NOT NULL THEN
    IF _m IS NOT NULL THEN _di := make_date(_y,_m,1); _df := (_di + interval '1 month - 1 day')::date;
    ELSE _di := make_date(_y,1,1); _df := make_date(_y,12,31); END IF;
  END IF;
  RETURN QUERY
  SELECT to_char(r.data_servico,'YYYY-MM'),
    count(*) FILTER (WHERE r.tipo_servico='DEJEM')::bigint,
    count(*) FILTER (WHERE r.tipo_servico='DELEGADA')::bigint,
    count(*)::bigint
  FROM public.relatorios r
  WHERE (_s OR r.unidade_id = _u)
    AND (_tipo IS NULL OR _tipo='' OR _tipo='TODOS' OR r.tipo_servico=_tipo)
    AND (_opm IS NULL OR _opm='' OR r.opm ILIKE '%'||_opm||'%')
    AND (_di IS NULL OR r.data_servico >= _di)
    AND (_df IS NULL OR r.data_servico <= _df)
    AND r.data_servico IS NOT NULL
  GROUP BY to_char(r.data_servico,'YYYY-MM')
  ORDER BY to_char(r.data_servico,'YYYY-MM');
END; $function$;

CREATE OR REPLACE FUNCTION public.admin_estatisticas_por_dia(_ano text DEFAULT NULL, _mes text DEFAULT NULL, _tipo text DEFAULT NULL, _opm text DEFAULT NULL)
 RETURNS TABLE(dia date, dejem bigint, delegada bigint, total bigint)
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE _y int := NULLIF(_ano,'')::int; _m int := NULLIF(_mes,'')::int; _di date; _df date;
        _u int := public.unidade_do_usuario(auth.uid()); _s boolean := public.is_super_admin(auth.uid());
BEGIN
  IF NOT public.has_role(auth.uid(),'administrador'::app_role) AND NOT _s THEN RAISE EXCEPTION 'Acesso negado'; END IF;
  IF _y IS NOT NULL THEN
    IF _m IS NOT NULL THEN _di := make_date(_y,_m,1); _df := (_di + interval '1 month - 1 day')::date;
    ELSE _di := make_date(_y,1,1); _df := make_date(_y,12,31); END IF;
  END IF;
  RETURN QUERY
  SELECT r.data_servico,
    count(*) FILTER (WHERE r.tipo_servico='DEJEM')::bigint,
    count(*) FILTER (WHERE r.tipo_servico='DELEGADA')::bigint,
    count(*)::bigint
  FROM public.relatorios r
  WHERE (_s OR r.unidade_id = _u)
    AND (_tipo IS NULL OR _tipo='' OR _tipo='TODOS' OR r.tipo_servico=_tipo)
    AND (_opm IS NULL OR _opm='' OR r.opm ILIKE '%'||_opm||'%')
    AND (_di IS NULL OR r.data_servico >= _di)
    AND (_df IS NULL OR r.data_servico <= _df)
    AND r.data_servico IS NOT NULL
  GROUP BY r.data_servico ORDER BY r.data_servico;
END; $function$;

CREATE OR REPLACE FUNCTION public.admin_estatisticas_por_dow(_ano text DEFAULT NULL, _mes text DEFAULT NULL, _tipo text DEFAULT NULL, _opm text DEFAULT NULL)
 RETURNS TABLE(dow integer, total bigint)
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE _y int := NULLIF(_ano,'')::int; _m int := NULLIF(_mes,'')::int; _di date; _df date;
        _u int := public.unidade_do_usuario(auth.uid()); _s boolean := public.is_super_admin(auth.uid());
BEGIN
  IF NOT public.has_role(auth.uid(),'administrador'::app_role) AND NOT _s THEN RAISE EXCEPTION 'Acesso negado'; END IF;
  IF _y IS NOT NULL THEN
    IF _m IS NOT NULL THEN _di := make_date(_y,_m,1); _df := (_di + interval '1 month - 1 day')::date;
    ELSE _di := make_date(_y,1,1); _df := make_date(_y,12,31); END IF;
  END IF;
  RETURN QUERY
  SELECT EXTRACT(DOW FROM r.data_servico)::int, count(*)::bigint
  FROM public.relatorios r
  WHERE (_s OR r.unidade_id = _u)
    AND (_tipo IS NULL OR _tipo='' OR _tipo='TODOS' OR r.tipo_servico=_tipo)
    AND (_opm IS NULL OR _opm='' OR r.opm ILIKE '%'||_opm||'%')
    AND (_di IS NULL OR r.data_servico >= _di)
    AND (_df IS NULL OR r.data_servico <= _df)
    AND r.data_servico IS NOT NULL
  GROUP BY 1 ORDER BY 1;
END; $function$;

CREATE OR REPLACE FUNCTION public.admin_estatisticas_heatmap(_ano text DEFAULT NULL, _mes text DEFAULT NULL, _tipo text DEFAULT NULL, _opm text DEFAULT NULL)
 RETURNS TABLE(dow integer, faixa integer, total bigint)
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE _y int := NULLIF(_ano,'')::int; _m int := NULLIF(_mes,'')::int; _di date; _df date;
        _u int := public.unidade_do_usuario(auth.uid()); _s boolean := public.is_super_admin(auth.uid());
BEGIN
  IF NOT public.has_role(auth.uid(),'administrador'::app_role) AND NOT _s THEN RAISE EXCEPTION 'Acesso negado'; END IF;
  IF _y IS NOT NULL THEN
    IF _m IS NOT NULL THEN _di := make_date(_y,_m,1); _df := (_di + interval '1 month - 1 day')::date;
    ELSE _di := make_date(_y,1,1); _df := make_date(_y,12,31); END IF;
  END IF;
  RETURN QUERY
  SELECT EXTRACT(DOW FROM r.data_servico)::int, (EXTRACT(HOUR FROM r.hora_inicio)::int / 6), count(*)::bigint
  FROM public.relatorios r
  WHERE (_s OR r.unidade_id = _u)
    AND (_tipo IS NULL OR _tipo='' OR _tipo='TODOS' OR r.tipo_servico=_tipo)
    AND (_opm IS NULL OR _opm='' OR r.opm ILIKE '%'||_opm||'%')
    AND (_di IS NULL OR r.data_servico >= _di)
    AND (_df IS NULL OR r.data_servico <= _df)
    AND r.data_servico IS NOT NULL AND r.hora_inicio IS NOT NULL
  GROUP BY 1,2 ORDER BY 1,2;
END; $function$;

CREATE OR REPLACE FUNCTION public.admin_estatisticas_por_opm(_ano text DEFAULT NULL, _mes text DEFAULT NULL, _tipo text DEFAULT NULL, _opm text DEFAULT NULL, _limit integer DEFAULT 10)
 RETURNS TABLE(opm text, total bigint)
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE _y int := NULLIF(_ano,'')::int; _m int := NULLIF(_mes,'')::int; _di date; _df date;
        _u int := public.unidade_do_usuario(auth.uid()); _s boolean := public.is_super_admin(auth.uid());
BEGIN
  IF NOT public.has_role(auth.uid(),'administrador'::app_role) AND NOT _s THEN RAISE EXCEPTION 'Acesso negado'; END IF;
  IF _y IS NOT NULL THEN
    IF _m IS NOT NULL THEN _di := make_date(_y,_m,1); _df := (_di + interval '1 month - 1 day')::date;
    ELSE _di := make_date(_y,1,1); _df := make_date(_y,12,31); END IF;
  END IF;
  RETURN QUERY
  SELECT COALESCE(NULLIF(trim(r.opm),''),'Não informado'), count(*)::bigint
  FROM public.relatorios r
  WHERE (_s OR r.unidade_id = _u)
    AND (_tipo IS NULL OR _tipo='' OR _tipo='TODOS' OR r.tipo_servico=_tipo)
    AND (_opm IS NULL OR _opm='' OR r.opm ILIKE '%'||_opm||'%')
    AND (_di IS NULL OR r.data_servico >= _di)
    AND (_df IS NULL OR r.data_servico <= _df)
  GROUP BY 1 ORDER BY 2 DESC LIMIT COALESCE(_limit,10);
END; $function$;

CREATE OR REPLACE FUNCTION public.admin_estatisticas_detalhe_opm(_ano text DEFAULT NULL, _mes text DEFAULT NULL, _tipo text DEFAULT NULL, _opm text DEFAULT NULL)
 RETURNS TABLE(opm text, total bigint, dejem bigint, delegada bigint, efetivo bigint, oficiais bigint, pracas bigint, viaturas4 bigint, viaturas2 bigint)
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE _y int := NULLIF(_ano,'')::int; _m int := NULLIF(_mes,'')::int; _di date; _df date;
        _u int := public.unidade_do_usuario(auth.uid()); _s boolean := public.is_super_admin(auth.uid());
BEGIN
  IF NOT public.has_role(auth.uid(),'administrador'::app_role) AND NOT _s THEN RAISE EXCEPTION 'Acesso negado'; END IF;
  IF _y IS NOT NULL THEN
    IF _m IS NOT NULL THEN _di := make_date(_y,_m,1); _df := (_di + interval '1 month - 1 day')::date;
    ELSE _di := make_date(_y,1,1); _df := make_date(_y,12,31); END IF;
  END IF;
  RETURN QUERY
  SELECT COALESCE(NULLIF(trim(r.opm),''),'Não informado'),
    count(*)::bigint,
    count(*) FILTER (WHERE r.tipo_servico='DEJEM')::bigint,
    count(*) FILTER (WHERE r.tipo_servico='DELEGADA')::bigint,
    COALESCE(sum(r.total_efetivo),0)::bigint,
    COALESCE(sum(r.oficiais),0)::bigint,
    COALESCE(sum(r.pracas),0)::bigint,
    COALESCE(sum(r.viaturas_4_rodas),0)::bigint,
    COALESCE(sum(r.viaturas_2_rodas),0)::bigint
  FROM public.relatorios r
  WHERE (_s OR r.unidade_id = _u)
    AND (_tipo IS NULL OR _tipo='' OR _tipo='TODOS' OR r.tipo_servico=_tipo)
    AND (_opm IS NULL OR _opm='' OR r.opm ILIKE '%'||_opm||'%')
    AND (_di IS NULL OR r.data_servico >= _di)
    AND (_df IS NULL OR r.data_servico <= _df)
  GROUP BY 1 ORDER BY 2 DESC;
END; $function$;

CREATE OR REPLACE FUNCTION public.admin_estatisticas_por_subtipo(_ano text DEFAULT NULL, _mes text DEFAULT NULL, _tipo text DEFAULT NULL, _opm text DEFAULT NULL)
 RETURNS TABLE(subtipo text, total bigint)
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE _y int := NULLIF(_ano,'')::int; _m int := NULLIF(_mes,'')::int; _di date; _df date;
        _u int := public.unidade_do_usuario(auth.uid()); _s boolean := public.is_super_admin(auth.uid());
BEGIN
  IF NOT public.has_role(auth.uid(),'administrador'::app_role) AND NOT _s THEN RAISE EXCEPTION 'Acesso negado'; END IF;
  IF _y IS NOT NULL THEN
    IF _m IS NOT NULL THEN _di := make_date(_y,_m,1); _df := (_di + interval '1 month - 1 day')::date;
    ELSE _di := make_date(_y,1,1); _df := make_date(_y,12,31); END IF;
  END IF;
  RETURN QUERY
  SELECT COALESCE(NULLIF(trim(r.dejem_subtipo),''),'(sem subtipo)'), count(*)::bigint
  FROM public.relatorios r
  WHERE r.tipo_servico='DEJEM' AND (_s OR r.unidade_id = _u)
    AND (_tipo IS NULL OR _tipo='' OR _tipo='TODOS' OR r.tipo_servico=_tipo)
    AND (_opm IS NULL OR _opm='' OR r.opm ILIKE '%'||_opm||'%')
    AND (_di IS NULL OR r.data_servico >= _di)
    AND (_df IS NULL OR r.data_servico <= _df)
  GROUP BY 1 ORDER BY 2 DESC;
END; $function$;

CREATE OR REPLACE FUNCTION public.admin_estatisticas_top_usuarios(_ano text DEFAULT NULL, _mes text DEFAULT NULL, _tipo text DEFAULT NULL, _opm text DEFAULT NULL, _limit integer DEFAULT 10)
 RETURNS TABLE(usuario_id uuid, nome text, re text, total bigint)
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE _y int := NULLIF(_ano,'')::int; _m int := NULLIF(_mes,'')::int; _di date; _df date;
        _u int := public.unidade_do_usuario(auth.uid()); _s boolean := public.is_super_admin(auth.uid());
BEGIN
  IF NOT public.has_role(auth.uid(),'administrador'::app_role) AND NOT _s THEN RAISE EXCEPTION 'Acesso negado'; END IF;
  IF _y IS NOT NULL THEN
    IF _m IS NOT NULL THEN _di := make_date(_y,_m,1); _df := (_di + interval '1 month - 1 day')::date;
    ELSE _di := make_date(_y,1,1); _df := make_date(_y,12,31); END IF;
  END IF;
  RETURN QUERY
  SELECT r.usuario_id, COALESCE(p.nome, r.nome_responsavel, '(desconhecido)'),
    COALESCE(p.re, r.re_responsavel, ''), count(*)::bigint
  FROM public.relatorios r
  LEFT JOIN public.profiles p ON p.id = r.usuario_id
  WHERE (_s OR r.unidade_id = _u)
    AND (_tipo IS NULL OR _tipo='' OR _tipo='TODOS' OR r.tipo_servico=_tipo)
    AND (_opm IS NULL OR _opm='' OR r.opm ILIKE '%'||_opm||'%')
    AND (_di IS NULL OR r.data_servico >= _di)
    AND (_df IS NULL OR r.data_servico <= _df)
  GROUP BY r.usuario_id, p.nome, r.nome_responsavel, p.re, r.re_responsavel
  ORDER BY 4 DESC LIMIT COALESCE(_limit,10);
END; $function$;

CREATE OR REPLACE FUNCTION public.admin_estatisticas_integridade(_ano text DEFAULT NULL, _mes text DEFAULT NULL, _tipo text DEFAULT NULL, _opm text DEFAULT NULL)
 RETURNS TABLE(data_suspeita bigint, trocou_dispositivo bigint, regerados bigint, atraso_medio_horas numeric)
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE _y int := NULLIF(_ano,'')::int; _m int := NULLIF(_mes,'')::int; _di date; _df date;
        _u int := public.unidade_do_usuario(auth.uid()); _s boolean := public.is_super_admin(auth.uid());
BEGIN
  IF NOT public.has_role(auth.uid(),'administrador'::app_role) AND NOT _s THEN RAISE EXCEPTION 'Acesso negado'; END IF;
  IF _y IS NOT NULL THEN
    IF _m IS NOT NULL THEN _di := make_date(_y,_m,1); _df := (_di + interval '1 month - 1 day')::date;
    ELSE _di := make_date(_y,1,1); _df := make_date(_y,12,31); END IF;
  END IF;
  RETURN QUERY
  SELECT count(*) FILTER (WHERE r.data_suspeita = true)::bigint,
    count(*) FILTER (WHERE r.trocou_de_dispositivo = true)::bigint,
    count(*) FILTER (WHERE COALESCE(r.pdf_versao,1) > 1)::bigint,
    ROUND(AVG(EXTRACT(EPOCH FROM (r.enviado_em - r.data_servico::timestamptz))/3600.0)::numeric, 2)
  FROM public.relatorios r
  WHERE (_s OR r.unidade_id = _u)
    AND (_tipo IS NULL OR _tipo='' OR _tipo='TODOS' OR r.tipo_servico=_tipo)
    AND (_opm IS NULL OR _opm='' OR r.opm ILIKE '%'||_opm||'%')
    AND (_di IS NULL OR r.data_servico >= _di)
    AND (_df IS NULL OR r.data_servico <= _df);
END; $function$;

CREATE OR REPLACE FUNCTION public.admin_limpar_logs_antigos(_dias integer DEFAULT 180)
 RETURNS TABLE(tabela text, removidos bigint)
 LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE _corte timestamptz := now() - make_interval(days => GREATEST(_dias, 30));
        _n1 bigint; _n2 bigint; _n3 bigint;
        _u int := public.unidade_do_usuario(auth.uid()); _s boolean := public.is_super_admin(auth.uid());
BEGIN
  IF NOT public.has_role(auth.uid(),'administrador'::app_role) AND NOT _s THEN RAISE EXCEPTION 'Acesso negado'; END IF;

  DELETE FROM public.admin_auditoria WHERE criado_em < _corte AND (_s OR unidade_id = _u);
  GET DIAGNOSTICS _n1 = ROW_COUNT;

  DELETE FROM public.sistema_logs WHERE criado_em < _corte;
  GET DIAGNOSTICS _n2 = ROW_COUNT;

  DELETE FROM public.notificacoes WHERE lida = true AND criado_em < _corte AND (_s OR unidade_id = _u);
  GET DIAGNOSTICS _n3 = ROW_COUNT;

  RETURN QUERY VALUES ('admin_auditoria', _n1), ('sistema_logs', _n2), ('notificacoes', _n3);
END; $function$;

-- notificação herda a unidade do relatório
CREATE OR REPLACE FUNCTION public.notificar_novo_relatorio()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
BEGIN
  INSERT INTO public.notificacoes (tipo, titulo, mensagem, relatorio_id, destinatario_role, unidade_id)
  VALUES ('novo_relatorio', 'Novo relatório recebido',
    'Protocolo ' || COALESCE(NEW.protocolo, NEW.codigo_relatorio) || ' — ' || NEW.tipo_servico || ' — OPM ' || COALESCE(NEW.opm, ''),
    NEW.id, 'administrador', NEW.unidade_id);
  RETURN NEW;
END; $function$;

REVOKE EXECUTE ON FUNCTION public.is_super_admin(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.unidade_do_usuario(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.admin_da_unidade(integer) FROM anon;
REVOKE EXECUTE ON FUNCTION public.pode_unidade(integer) FROM anon;
