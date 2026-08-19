CREATE POLICY "Branding: leitura pública"
  ON storage.objects
  FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'branding');

CREATE POLICY "Branding: escrita apenas por administradores"
  ON storage.objects
  FOR ALL
  TO authenticated
  USING (bucket_id = 'branding' AND public.has_role(auth.uid(), 'administrador'::app_role))
  WITH CHECK (bucket_id = 'branding' AND public.has_role(auth.uid(), 'administrador'::app_role));