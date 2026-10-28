CREATE TABLE public.escala_uploads_unidade (
 storage_path text PRIMARY KEY,
 unidade_id integer NOT NULL REFERENCES public.configuracao_unidade(id),
 numero_escala text NOT NULL,
 criado_em timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.escala_uploads_unidade TO service_role;
ALTER TABLE public.escala_uploads_unidade ENABLE ROW LEVEL SECURITY;
INSERT INTO public.escala_uploads_unidade(storage_path,unidade_id,numero_escala)
SELECT r.payload->>'escala_upload_path', r.unidade_id, r.numero_escala
FROM public.relatorio_rascunhos r
WHERE r.payload->>'escala_upload_path' LIKE 'uploads-usuario/' || r.numero_escala || '/%'
AND EXISTS (SELECT 1 FROM storage.objects o WHERE o.bucket_id='escalas' AND o.name=r.payload->>'escala_upload_path')
AND NOT EXISTS (SELECT 1 FROM public.relatorio_rascunhos other WHERE other.payload->>'escala_upload_path'=r.payload->>'escala_upload_path' AND other.unidade_id<>r.unidade_id)
ON CONFLICT DO NOTHING;