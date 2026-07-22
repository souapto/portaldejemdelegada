
CREATE TABLE public.cpp_locais (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  grupo text NOT NULL CHECK (grupo IN ('DEJEM','DELEGADA')),
  nome text NOT NULL,
  ordem integer NOT NULL DEFAULT 0,
  ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL DEFAULT now(),
  atualizado_em timestamptz NOT NULL DEFAULT now(),
  UNIQUE (grupo, nome)
);

GRANT SELECT ON public.cpp_locais TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.cpp_locais TO authenticated;
GRANT ALL ON public.cpp_locais TO service_role;

ALTER TABLE public.cpp_locais ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Locais ativos visíveis publicamente"
  ON public.cpp_locais FOR SELECT
  USING (ativo = true);

CREATE POLICY "Admin vê todos os locais"
  ON public.cpp_locais FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'administrador'::app_role));

CREATE POLICY "Admin insere locais"
  ON public.cpp_locais FOR INSERT
  TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'administrador'::app_role));

CREATE POLICY "Admin atualiza locais"
  ON public.cpp_locais FOR UPDATE
  TO authenticated
  USING (public.has_role(auth.uid(), 'administrador'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'administrador'::app_role));

CREATE POLICY "Admin exclui locais"
  ON public.cpp_locais FOR DELETE
  TO authenticated
  USING (public.has_role(auth.uid(), 'administrador'::app_role));

CREATE TRIGGER trg_cpp_locais_atualizado_em
  BEFORE UPDATE ON public.cpp_locais
  FOR EACH ROW EXECUTE FUNCTION public.tocar_rascunho_atualizado_em();

-- Seed inicial
INSERT INTO public.cpp_locais (grupo, nome, ordem) VALUES
  ('DEJEM','CPP-1',1),('DEJEM','CPP-2',2),('DEJEM','CPP-3',3),('DEJEM','CPP-4',4),('DEJEM','CPP-5',5),
  ('DEJEM','CPP-6',6),('DEJEM','CPP-7',7),('DEJEM','CPP-8',8),('DEJEM','CPP-9',9),('DEJEM','CPP-10',10),
  ('DEJEM','CPP Éden',20),('DEJEM','CPP RPM',21),
  ('DELEGADA','CPP-1',1),('DELEGADA','CPP-2',2),('DELEGADA','CPP-3',3),('DELEGADA','CPP-4',4),('DELEGADA','CPP-5',5),
  ('DELEGADA','CPP-6',6),('DELEGADA','CPP-7',7),('DELEGADA','CPP-8',8),('DELEGADA','CPP-9',9),('DELEGADA','CPP-10',10),
  ('DELEGADA','Operações',20),
  ('DELEGADA','Mercado Municipal – dia de semana',21),
  ('DELEGADA','Mercado Municipal – sábado',22),
  ('DELEGADA','Delegada Parques',23),
  ('DELEGADA','Delegada Washington Luiz x Comitre',24);
