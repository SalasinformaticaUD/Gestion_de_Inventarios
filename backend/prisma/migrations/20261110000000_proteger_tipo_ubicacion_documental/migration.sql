-- Las FK operativas toman KEY SHARE sobre Ubicacion. Las referencias documentales
-- son JSON y necesitan el mismo bloqueo antes de publicarse. PATCH usa FOR UPDATE
-- y READ COMMITTED: si la referencia gana, su siguiente consulta ya la ve;
-- si gana PATCH, la publicación revalida el tipo después de esperar.
-- No modifica registros existentes ni agrega modelos o versiones del catálogo.
CREATE FUNCTION "proteger_ubicacion_documental"() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  ids jsonb := '[]'::jsonb;
  referencia text;
  tipo_actual text;
  exige_aula boolean := false;
BEGIN
  IF TG_TABLE_NAME = 'Trabajo' THEN
    IF NEW."tipo" = 'LAI_GENERAR' THEN
      ids := jsonb_build_array(NEW."parametros" #>> '{solicitud,aulaId}');
      exige_aula := true;
    ELSIF NEW."tipo" = 'HOJAS_VIDA_AULA_GENERAR' THEN
      ids := jsonb_build_array(NEW."parametros" ->> 'aulaId');
      exige_aula := true;
    ELSIF NEW."tipo" = 'DOCUMENTO_GENERAR' THEN
      ids := jsonb_build_array(NEW."parametros" #>> '{solicitud,aulaId}');
      exige_aula := NEW."parametros" ->> 'tipo' = 'LAI';
    END IF;
  ELSIF TG_TABLE_NAME = 'GeneracionDocumento' THEN
    IF jsonb_typeof(NEW."ambitos" -> 'aulas') = 'array' THEN
      ids := NEW."ambitos" -> 'aulas';
    END IF;
    ids := ids || jsonb_build_array(NEW."filtros" ->> 'aulaId');
    exige_aula := NEW."tipo" IN ('LAI', 'HOJA_VIDA_AULA');
  ELSIF TG_TABLE_NAME = 'GeneracionLai' THEN
    ids := jsonb_build_array(NEW."instantanea" #>> '{previsualizacion,aulaId}');
    exige_aula := true;
  END IF;
  -- Orden único para capturas/paquetes con más de un ámbito, sin duplicados.
  FOR referencia IN SELECT DISTINCT lower(valor) FROM jsonb_array_elements_text(ids) AS x(valor)
    WHERE valor IS NOT NULL ORDER BY lower(valor)
  LOOP
    SELECT "tipo"::text INTO tipo_actual FROM "Ubicacion"
      WHERE "id" = referencia::uuid FOR KEY SHARE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'UBICACION_DOCUMENTAL_NO_ENCONTRADA' USING ERRCODE = '23503';
    END IF;
    IF exige_aula AND tipo_actual <> 'AULA' THEN
      RAISE EXCEPTION 'AULA_DOCUMENTAL_RECLASIFICADA' USING ERRCODE = '23514';
    END IF;
  END LOOP;
  RETURN NEW;
END;
$$;

CREATE TRIGGER "trabajo_ubicacion_documental"
BEFORE INSERT OR UPDATE OF "tipo", "parametros" ON "Trabajo"
FOR EACH ROW EXECUTE FUNCTION "proteger_ubicacion_documental"();
CREATE TRIGGER "generacion_ubicacion_documental"
BEFORE INSERT OR UPDATE OF "tipo", "ambitos", "filtros" ON "GeneracionDocumento"
FOR EACH ROW EXECUTE FUNCTION "proteger_ubicacion_documental"();
CREATE TRIGGER "lai_ubicacion_documental"
BEFORE INSERT OR UPDATE OF "instantanea" ON "GeneracionLai"
FOR EACH ROW EXECUTE FUNCTION "proteger_ubicacion_documental"();
