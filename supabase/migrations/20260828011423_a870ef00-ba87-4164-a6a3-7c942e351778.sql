CREATE OR REPLACE FUNCTION public.notificar_novo_relatorio()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  INSERT INTO public.notificacoes (tipo, titulo, mensagem, relatorio_id, destinatario_role, unidade_id)
  VALUES (
    'novo_relatorio',
    'Novo relatório recebido',
    'Protocolo ' || COALESCE(NEW.protocolo, NEW.codigo_relatorio) ||
      ' — ' || NEW.tipo_servico || ' — OPM ' || COALESCE(NEW.opm, ''),
    NEW.id,
    'administrador',
    COALESCE(NEW.unidade_id, 1)
  );
  RETURN NEW;
END;
$function$;