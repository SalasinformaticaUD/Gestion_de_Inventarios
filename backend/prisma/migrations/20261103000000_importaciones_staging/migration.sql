CREATE TABLE "Importacion" (
  "id" UUID NOT NULL, "archivoId" UUID NOT NULL, "fuente" TEXT NOT NULL,
  "versionAdaptador" TEXT, "autorId" TEXT NOT NULL, "estado" TEXT NOT NULL DEFAULT 'RECIBIDA',
  "trabajoId" UUID, "opciones" JSONB NOT NULL, "resumen" JSONB,
  "creadoEn" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "actualizadoEn" TIMESTAMPTZ(6) NOT NULL,
  CONSTRAINT "Importacion_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Importacion_archivoId_fkey" FOREIGN KEY ("archivoId") REFERENCES "ArchivoAlmacenado"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "Importacion_archivoId_fuente_autorId_key" ON "Importacion"("archivoId", "fuente", "autorId");
CREATE INDEX "Importacion_autorId_creadoEn_idx" ON "Importacion"("autorId", "creadoEn");
CREATE INDEX "Importacion_estado_creadoEn_idx" ON "Importacion"("estado", "creadoEn");
CREATE TABLE "RegistroImportacion" (
  "id" UUID NOT NULL, "importacionId" UUID NOT NULL, "hoja" TEXT NOT NULL, "fila" INTEGER NOT NULL,
  "valoresOriginales" JSONB NOT NULL, "valoresNormalizados" JSONB NOT NULL,
  "clasificacion" TEXT NOT NULL, "motivos" JSONB NOT NULL, "decision" TEXT NOT NULL DEFAULT 'PENDIENTE',
  "decididoPor" TEXT, "decididoEn" TIMESTAMPTZ(6), "consolidadoEn" TIMESTAMPTZ(6), "resultado" JSONB, "errorCodigo" TEXT,
  CONSTRAINT "RegistroImportacion_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "RegistroImportacion_importacionId_fkey" FOREIGN KEY ("importacionId") REFERENCES "Importacion"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "RegistroImportacion_clasificacion_check" CHECK ("clasificacion" IN ('LISTA', 'INCOMPLETA', 'DUPLICADA', 'EN_CONFLICTO', 'NO_RECONOCIDA')),
  CONSTRAINT "RegistroImportacion_decision_check" CHECK ("decision" IN ('PENDIENTE', 'CONFIRMAR', 'OMITIR')),
  CONSTRAINT "RegistroImportacion_fila_check" CHECK ("fila" > 0)
);
CREATE UNIQUE INDEX "RegistroImportacion_importacionId_hoja_fila_key" ON "RegistroImportacion"("importacionId", "hoja", "fila");
CREATE INDEX "RegistroImportacion_importacionId_clasificacion_decision_idx" ON "RegistroImportacion"("importacionId", "clasificacion", "decision");
