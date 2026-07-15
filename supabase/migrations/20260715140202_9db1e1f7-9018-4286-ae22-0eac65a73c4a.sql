CREATE POLICY "Admins podem ver escalas no storage"
ON storage.objects FOR SELECT
TO authenticated
USING (bucket_id = 'escalas' AND public.has_role(auth.uid(), 'administrador'::app_role));

CREATE POLICY "Admins podem enviar escalas no storage"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'escalas' AND public.has_role(auth.uid(), 'administrador'::app_role));

CREATE POLICY "Admins podem atualizar escalas no storage"
ON storage.objects FOR UPDATE
TO authenticated
USING (bucket_id = 'escalas' AND public.has_role(auth.uid(), 'administrador'::app_role));

CREATE POLICY "Admins podem excluir escalas no storage"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'escalas' AND public.has_role(auth.uid(), 'administrador'::app_role));
