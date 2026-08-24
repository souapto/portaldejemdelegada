INSERT INTO public.admin_auditoria (admin_id, acao, relatorio_id, metadata, criado_em)
SELECT ur.user_id, 'baixar_relatorio_pdf', r.id,
       jsonb_build_object('backfill', true),
       COALESCE(r.enviado_em, r.criado_em, now())
FROM public.relatorios r
CROSS JOIN LATERAL (
  SELECT user_id FROM public.user_roles WHERE role = 'administrador' ORDER BY id LIMIT 1
) ur
WHERE NOT EXISTS (
  SELECT 1 FROM public.admin_auditoria a
  WHERE a.relatorio_id = r.id
    AND a.acao IN ('baixar_relatorio_pdf','baixar_zip_relatorios')
);