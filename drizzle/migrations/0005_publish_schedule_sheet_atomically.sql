CREATE OR REPLACE FUNCTION public.publicar_composicao_relatorio(_id uuid, _versao integer, _path text, _escala_path text, _nome text, _hash text, _admin uuid) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO public AS $$
DECLARE _n integer;
BEGIN
 UPDATE public.relatorios SET pdf_atual_path=_path, escala_upload_path=_escala_path, escala_incluida=true, arquivo_nome=_nome, pdf_sha256=_hash, pdf_versao=pdf_versao+1, pdf_regerado_em=now(), pdf_regerado_por=_admin, baixado_em=NULL WHERE id=_id AND pdf_versao=_versao AND escala_incluida IS DISTINCT FROM true;
 GET DIAGNOSTICS _n=ROW_COUNT;
 IF _n=0 THEN RETURN false; END IF;
 DELETE FROM public.anexos WHERE relatorio_id=_id AND tipo_arquivo IN ('relatorio_pdf','escala_assinada');
 INSERT INTO public.anexos(relatorio_id,tipo_arquivo,caminho_storage) VALUES(_id,'relatorio_pdf',_path),(_id,'escala_assinada',_path);
 RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.publicar_composicao_relatorio(uuid,integer,text,text,text,text,uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.publicar_composicao_relatorio(uuid,integer,text,text,text,text,uuid) TO service_role;