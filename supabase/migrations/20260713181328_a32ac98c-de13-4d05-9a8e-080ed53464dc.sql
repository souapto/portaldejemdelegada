
-- Policies for storage.objects on the two buckets
CREATE POLICY "Usuário lê próprios arquivos DJEM"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id IN ('relatorios_pdf','escalas_assinadas')
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.has_role(auth.uid(), 'administrador')
    )
  );

CREATE POLICY "Usuário envia próprios arquivos DJEM"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id IN ('relatorios_pdf','escalas_assinadas')
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "Usuário atualiza próprios arquivos DJEM"
  ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id IN ('relatorios_pdf','escalas_assinadas')
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "Usuário apaga próprios arquivos DJEM"
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id IN ('relatorios_pdf','escalas_assinadas')
    AND (storage.foldername(name))[1] = auth.uid()::text
  );
