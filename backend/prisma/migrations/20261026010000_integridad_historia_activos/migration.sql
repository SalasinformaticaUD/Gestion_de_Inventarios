-- Los periodos temporales usan intervalos [desde, hasta): el cierre debe ser posterior al inicio.
ALTER TABLE "Elemento"
ADD CONSTRAINT "Elemento_vigencia_valida"
CHECK ("vigenteHasta" IS NULL OR "vigenteHasta" > "vigenteDesde");

ALTER TABLE "Ubicacion"
ADD CONSTRAINT "Ubicacion_vigencia_valida"
CHECK ("vigenteHasta" IS NULL OR "vigenteHasta" > "vigenteDesde");

ALTER TABLE "AsignacionUbicacion"
ADD CONSTRAINT "AsignacionUbicacion_vigencia_valida"
CHECK ("vigenteHasta" IS NULL OR "vigenteHasta" > "vigenteDesde");

ALTER TABLE "AsignacionResponsable"
ADD CONSTRAINT "AsignacionResponsable_vigencia_valida"
CHECK ("vigenteHasta" IS NULL OR "vigenteHasta" > "vigenteDesde");

ALTER TABLE "InventarioProfesor"
ADD CONSTRAINT "InventarioProfesor_vigencia_valida"
CHECK ("vigenteHasta" IS NULL OR "vigenteHasta" > "fechaCarga");

-- La historia puede ampliarse o cerrarse mediante los servicios, pero nunca desaparecer.
CREATE FUNCTION "activos_impedir_borrado_historico"()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'Los registros históricos de activos no se pueden eliminar'
    USING ERRCODE = '55000';
END;
$$;

CREATE TRIGGER "AsignacionUbicacion_no_eliminar"
BEFORE DELETE ON "AsignacionUbicacion"
FOR EACH ROW EXECUTE FUNCTION "activos_impedir_borrado_historico"();

CREATE TRIGGER "AsignacionResponsable_no_eliminar"
BEFORE DELETE ON "AsignacionResponsable"
FOR EACH ROW EXECUTE FUNCTION "activos_impedir_borrado_historico"();

CREATE TRIGGER "InventarioProfesor_no_eliminar"
BEFORE DELETE ON "InventarioProfesor"
FOR EACH ROW EXECUTE FUNCTION "activos_impedir_borrado_historico"();

CREATE TRIGGER "FilaInventarioProfesor_no_eliminar"
BEFORE DELETE ON "FilaInventarioProfesor"
FOR EACH ROW EXECUTE FUNCTION "activos_impedir_borrado_historico"();

CREATE TRIGGER "EstadoHistoricoElemento_no_eliminar"
BEFORE DELETE ON "EstadoHistoricoElemento"
FOR EACH ROW EXECUTE FUNCTION "activos_impedir_borrado_historico"();

CREATE TRIGGER "Observacion_no_eliminar"
BEFORE DELETE ON "Observacion"
FOR EACH ROW EXECUTE FUNCTION "activos_impedir_borrado_historico"();

CREATE TRIGGER "Evidencia_no_eliminar"
BEFORE DELETE ON "Evidencia"
FOR EACH ROW EXECUTE FUNCTION "activos_impedir_borrado_historico"();

CREATE TRIGGER "Verificacion_no_eliminar"
BEFORE DELETE ON "Verificacion"
FOR EACH ROW EXECUTE FUNCTION "activos_impedir_borrado_historico"();

CREATE TRIGGER "Fotografia_no_eliminar"
BEFORE DELETE ON "Fotografia"
FOR EACH ROW EXECUTE FUNCTION "activos_impedir_borrado_historico"();

CREATE TRIGGER "Mantenimiento_no_eliminar"
BEFORE DELETE ON "Mantenimiento"
FOR EACH ROW EXECUTE FUNCTION "activos_impedir_borrado_historico"();

-- Las filas oficiales son instantáneas de la fuente y tampoco admiten correcciones en sitio.
CREATE FUNCTION "activos_impedir_mutacion_fila_oficial"()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'Las filas de inventarios oficiales son inmutables'
    USING ERRCODE = '55000';
END;
$$;

CREATE TRIGGER "FilaInventarioProfesor_no_actualizar"
BEFORE UPDATE ON "FilaInventarioProfesor"
FOR EACH ROW EXECUTE FUNCTION "activos_impedir_mutacion_fila_oficial"();
