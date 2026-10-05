CREATE OR REPLACE FUNCTION public.sincronizar_nome_categoria_dejem()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.nome IS DISTINCT FROM OLD.nome THEN
    UPDATE public.relatorios
    SET dejem_subtipo = NEW.nome
    WHERE unidade_id = OLD.unidade_id
      AND dejem_subtipo = OLD.nome;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.sincronizar_nome_categoria_dejem() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.sincronizar_nome_categoria_dejem() TO service_role;

CREATE TRIGGER sincronizar_nome_categoria_dejem_ao_renomear
AFTER UPDATE OF nome ON public.dejem_subtipos
FOR EACH ROW
EXECUTE FUNCTION public.sincronizar_nome_categoria_dejem();