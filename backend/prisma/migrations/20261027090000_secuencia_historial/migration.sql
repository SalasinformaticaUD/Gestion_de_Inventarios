BEGIN;
-- Evita escrituras durante el relleno de los eventos históricos.
LOCK TABLE "Elemento", "EstadoHistoricoElemento", "AsignacionUbicacion", "AsignacionResponsable", "Observacion", "Evidencia", "Verificacion", "Mantenimiento" IN ACCESS EXCLUSIVE MODE;
ALTER TABLE "Elemento" ADD COLUMN "secuenciaHistorial" INTEGER NOT NULL DEFAULT 0;
CREATE TABLE "RegistroHistorialElemento" (
  "elementoId" UUID NOT NULL,
  "secuencia" INTEGER NOT NULL,
  "tipo" TEXT NOT NULL,
  "eventoId" UUID NOT NULL,
  "fechaRegistro" TIMESTAMPTZ(6) NOT NULL,
  CONSTRAINT "RegistroHistorialElemento_pkey" PRIMARY KEY ("elementoId", "secuencia"),
  CONSTRAINT "RegistroHistorialElemento_elementoId_fkey" FOREIGN KEY ("elementoId") REFERENCES "Elemento"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "RegistroHistorialElemento_tipo_eventoId_key" ON "RegistroHistorialElemento"("tipo", "eventoId");
CREATE TRIGGER "RegistroHistorialElemento_inmutable" BEFORE UPDATE OR DELETE ON "RegistroHistorialElemento"
FOR EACH ROW EXECUTE FUNCTION "activos_impedir_borrado_historico"();

WITH eventos AS (
  SELECT "elementoId", 'ESTADO' AS tipo, id, "registradoEn" AS fecha FROM "EstadoHistoricoElemento"
  UNION ALL SELECT "elementoId", 'UBICACION', id, "vigenteDesde" FROM "AsignacionUbicacion"
  UNION ALL SELECT "elementoId", 'RESPONSABILIDAD', id, "vigenteDesde" FROM "AsignacionResponsable"
  UNION ALL SELECT "elementoId", 'OBSERVACION', id, "creadoEn" FROM "Observacion"
  UNION ALL SELECT "elementoId", 'EVIDENCIA', id, "creadoEn" FROM "Evidencia"
  UNION ALL SELECT "elementoId", 'VERIFICACION', id, "verificadaEn" FROM "Verificacion"
  UNION ALL SELECT "elementoId", 'MANTENIMIENTO', id, "realizadoEn" FROM "Mantenimiento"
)
INSERT INTO "RegistroHistorialElemento" ("elementoId", "secuencia", "tipo", "eventoId", "fechaRegistro")
SELECT "elementoId", row_number() OVER (PARTITION BY "elementoId" ORDER BY fecha, id, tipo)::INTEGER, tipo, id, fecha FROM eventos;

UPDATE "Elemento" AS e SET "secuenciaHistorial" = r.total
FROM (SELECT "elementoId", MAX("secuencia") AS total FROM "RegistroHistorialElemento" GROUP BY "elementoId") r
WHERE e.id = r."elementoId";

CREATE FUNCTION "registrar_evento_historial_elemento"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE siguiente INTEGER;
BEGIN
  UPDATE "Elemento" SET "secuenciaHistorial" = "secuenciaHistorial" + 1 WHERE id = NEW."elementoId"
    RETURNING "secuenciaHistorial" INTO siguiente;
  INSERT INTO "RegistroHistorialElemento" ("elementoId", "secuencia", "tipo", "eventoId", "fechaRegistro")
    VALUES (NEW."elementoId", siguiente, TG_ARGV[0], NEW.id, clock_timestamp());
  RETURN NEW;
END;
$$;
CREATE TRIGGER "historial_estado" AFTER INSERT ON "EstadoHistoricoElemento" FOR EACH ROW EXECUTE FUNCTION "registrar_evento_historial_elemento"('ESTADO');
CREATE TRIGGER "historial_ubicacion" AFTER INSERT ON "AsignacionUbicacion" FOR EACH ROW EXECUTE FUNCTION "registrar_evento_historial_elemento"('UBICACION');
CREATE TRIGGER "historial_responsabilidad" AFTER INSERT ON "AsignacionResponsable" FOR EACH ROW EXECUTE FUNCTION "registrar_evento_historial_elemento"('RESPONSABILIDAD');
CREATE TRIGGER "historial_observacion" AFTER INSERT ON "Observacion" FOR EACH ROW EXECUTE FUNCTION "registrar_evento_historial_elemento"('OBSERVACION');
CREATE TRIGGER "historial_evidencia" AFTER INSERT ON "Evidencia" FOR EACH ROW EXECUTE FUNCTION "registrar_evento_historial_elemento"('EVIDENCIA');
CREATE TRIGGER "historial_verificacion" AFTER INSERT ON "Verificacion" FOR EACH ROW EXECUTE FUNCTION "registrar_evento_historial_elemento"('VERIFICACION');
CREATE TRIGGER "historial_mantenimiento" AFTER INSERT ON "Mantenimiento" FOR EACH ROW EXECUTE FUNCTION "registrar_evento_historial_elemento"('MANTENIMIENTO');
COMMIT;
