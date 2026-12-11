CREATE TABLE "GeneracionDocumento" (
 "id" UUID NOT NULL, "trabajoId" UUID NOT NULL, "tipo" TEXT NOT NULL,
 "plantillaId" UUID, "instantanea" JSONB NOT NULL, "filtros" JSONB NOT NULL,
 "elementosIncluidos" JSONB NOT NULL, "ambitos" JSONB NOT NULL,
 "generadoEn" TIMESTAMPTZ(6), "creadoEn" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "GeneracionDocumento_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "GeneracionDocumento_trabajoId_fkey" FOREIGN KEY ("trabajoId") REFERENCES "Trabajo"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT "GeneracionDocumento_plantillaId_fkey" FOREIGN KEY ("plantillaId") REFERENCES "PlantillaDocumento"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "GeneracionDocumento_trabajoId_key" ON "GeneracionDocumento"("trabajoId");
CREATE INDEX "GeneracionDocumento_tipo_creadoEn_idx" ON "GeneracionDocumento"("tipo","creadoEn");

CREATE FUNCTION "protegerInstantaneaDocumental"() RETURNS TRIGGER AS $$
BEGIN
 IF NEW."trabajoId" IS DISTINCT FROM OLD."trabajoId" OR NEW."tipo" IS DISTINCT FROM OLD."tipo"
 OR NEW."plantillaId" IS DISTINCT FROM OLD."plantillaId" OR NEW."instantanea" IS DISTINCT FROM OLD."instantanea"
 OR NEW."filtros" IS DISTINCT FROM OLD."filtros" OR NEW."elementosIncluidos" IS DISTINCT FROM OLD."elementosIncluidos"
 OR NEW."ambitos" IS DISTINCT FROM OLD."ambitos" OR NEW."creadoEn" IS DISTINCT FROM OLD."creadoEn" THEN
  RAISE EXCEPTION 'La instantánea documental es inmutable';
 END IF;
 RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER "GeneracionDocumento_inmutable" BEFORE UPDATE ON "GeneracionDocumento" FOR EACH ROW EXECUTE FUNCTION "protegerInstantaneaDocumental"();
CREATE FUNCTION "protegerVersionPlantilla"() RETURNS TRIGGER AS $$
BEGIN
 IF NEW."tipo" IS DISTINCT FROM OLD."tipo" OR NEW."codigoInstitucional" IS DISTINCT FROM OLD."codigoInstitucional"
 OR NEW."version" IS DISTINCT FROM OLD."version" OR NEW."formato" IS DISTINCT FROM OLD."formato"
 OR NEW."archivoId" IS DISTINCT FROM OLD."archivoId" OR NEW."vigenteDesde" IS DISTINCT FROM OLD."vigenteDesde"
 OR NEW."creadoPor" IS DISTINCT FROM OLD."creadoPor" OR NEW."creadoEn" IS DISTINCT FROM OLD."creadoEn" THEN
  RAISE EXCEPTION 'La versión de plantilla es inmutable';
 END IF;
 RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER "PlantillaDocumento_version_inmutable" BEFORE UPDATE ON "PlantillaDocumento" FOR EACH ROW EXECUTE FUNCTION "protegerVersionPlantilla"();
