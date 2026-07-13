CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;

CREATE OR REPLACE FUNCTION private.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  );
$$;

REVOKE ALL ON FUNCTION private.has_role(uuid, public.app_role) FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.has_role(uuid, public.app_role) TO authenticated, service_role;

DROP POLICY IF EXISTS "Dono vê próprios relatórios; admin vê todos" ON public.relatorios;
CREATE POLICY "Dono vê próprios relatórios; admin vê todos"
ON public.relatorios
FOR SELECT
TO authenticated
USING ((usuario_id = auth.uid()) OR private.has_role(auth.uid(), 'administrador'::public.app_role));

DROP POLICY IF EXISTS "Ver equipe do próprio relatório ou admin" ON public.equipe;
CREATE POLICY "Ver equipe do próprio relatório ou admin"
ON public.equipe
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.relatorios r
    WHERE r.id = equipe.relatorio_id
      AND ((r.usuario_id = auth.uid()) OR private.has_role(auth.uid(), 'administrador'::public.app_role))
  )
);

DROP POLICY IF EXISTS "Ver distribuição do próprio relatório ou admin" ON public.distribuicao;
CREATE POLICY "Ver distribuição do próprio relatório ou admin"
ON public.distribuicao
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.relatorios r
    WHERE r.id = distribuicao.relatorio_id
      AND ((r.usuario_id = auth.uid()) OR private.has_role(auth.uid(), 'administrador'::public.app_role))
  )
);

DROP POLICY IF EXISTS "Ver anexos do próprio relatório ou admin" ON public.anexos;
CREATE POLICY "Ver anexos do próprio relatório ou admin"
ON public.anexos
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.relatorios r
    WHERE r.id = anexos.relatorio_id
      AND ((r.usuario_id = auth.uid()) OR private.has_role(auth.uid(), 'administrador'::public.app_role))
  )
);

DROP POLICY IF EXISTS "Usuários veem o próprio perfil" ON public.profiles;
CREATE POLICY "Usuários veem o próprio perfil"
ON public.profiles
FOR SELECT
TO authenticated
USING ((auth.uid() = id) OR private.has_role(auth.uid(), 'administrador'::public.app_role));

DROP POLICY IF EXISTS "Somente admin gerencia papéis" ON public.user_roles;
CREATE POLICY "Somente admin gerencia papéis"
ON public.user_roles
FOR ALL
TO authenticated
USING (private.has_role(auth.uid(), 'administrador'::public.app_role))
WITH CHECK (private.has_role(auth.uid(), 'administrador'::public.app_role));

DROP POLICY IF EXISTS "Ver próprios papéis ou admin vê todos" ON public.user_roles;
CREATE POLICY "Ver próprios papéis ou admin vê todos"
ON public.user_roles
FOR SELECT
TO authenticated
USING ((auth.uid() = user_id) OR private.has_role(auth.uid(), 'administrador'::public.app_role));

REVOKE ALL ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO service_role;