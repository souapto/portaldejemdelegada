ALTER TABLE public.relatorios ADD COLUMN escala_incluida boolean, ADD COLUMN pdf_atual_path text;
CREATE TABLE public.relatorio_composicao (relatorio_id uuid PRIMARY KEY REFERENCES public.relatorios(id) ON DELETE CASCADE, unidade_id integer NOT NULL REFERENCES public.configuracao_unidade(id), relatorio_base_path text NOT NULL, assinatura_path text, encarregado_re text, criado_em timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.relatorio_composicao TO service_role;
ALTER TABLE public.relatorio_composicao ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.relatorio_composicao IS 'Private composition metadata; signatures never exposed through public or ordinary authenticated reads.';
CREATE OR REPLACE FUNCTION public.publicar_composicao_relatorio(_id uuid, _versao integer, _path text, _escala_path text, _nome text, _hash text, _admin uuid) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO public AS $$
DECLARE _n integer;
BEGIN
 UPDATE public.relatorios SET pdf_atual_path=_path, escala_upload_path=_escala_path, escala_incluida=true, arquivo_nome=_nome, pdf_sha256=_hash, pdf_versao=pdf_versao+1, pdf_regerado_em=now(), pdf_regerado_por=_admin, baixado_em=NULL WHERE id=_id AND pdf_versao=_versao AND escala_incluida IS DISTINCT FROM true;
 GET DIAGNOSTICS _n=ROW_COUNT;
 IF _n=0 THEN RETURN false; END IF;
 DELETE FROM public.anexos WHERE relatorio_id=_id AND tipo_arquivo='relatorio_pdf';
 INSERT INTO public.anexos(relatorio_id,tipo_arquivo,caminho_storage) VALUES(_id,'relatorio_pdf',_path);
 RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.publicar_composicao_relatorio(uuid,integer,text,text,text,text,uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.publicar_composicao_relatorio(uuid,integer,text,text,text,text,uuid) TO service_role;