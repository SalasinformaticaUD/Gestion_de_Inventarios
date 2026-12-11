CREATE TABLE "AntecedenteLai" (
  "id" UUID NOT NULL,
  "registroId" UUID NOT NULL,
  "archivoId" UUID NOT NULL,
  "respaldoId" UUID,
  "elementoId" UUID NOT NULL,
  "ubicacionId" UUID NOT NULL,
  "asignacionId" UUID,
  "huellaFuente" VARCHAR(64) NOT NULL,
  "hoja" TEXT NOT NULL,
  "fila" INTEGER NOT NULL,
  "versionAdaptador" TEXT NOT NULL,
  "fechaFuente" TIMESTAMPTZ(6) NOT NULL,
  "fechaEfectiva" TIMESTAMPTZ(6) NOT NULL,
  "procedencia" JSONB NOT NULL,
  "revision" JSONB NOT NULL,
  "creadoPor" TEXT NOT NULL,
  "creadoEn" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AntecedenteLai_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "AntecedenteLai_registroId_fkey" FOREIGN KEY ("registroId") REFERENCES "RegistroImportacion"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "AntecedenteLai_archivoId_fkey" FOREIGN KEY ("archivoId") REFERENCES "ArchivoAlmacenado"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "AntecedenteLai_respaldoId_fkey" FOREIGN KEY ("respaldoId") REFERENCES "ArchivoAlmacenado"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "AntecedenteLai_elementoId_fkey" FOREIGN KEY ("elementoId") REFERENCES "Elemento"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "AntecedenteLai_ubicacionId_fkey" FOREIGN KEY ("ubicacionId") REFERENCES "Ubicacion"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "AntecedenteLai_asignacionId_fkey" FOREIGN KEY ("asignacionId") REFERENCES "AsignacionUbicacion"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "AntecedenteLai_registroId_key" ON "AntecedenteLai"("registroId");
CREATE UNIQUE INDEX "AntecedenteLai_huellaFuente_hoja_fila_key" ON "AntecedenteLai"("huellaFuente", "hoja", "fila");
CREATE INDEX "AntecedenteLai_elementoId_fechaEfectiva_idx" ON "AntecedenteLai"("elementoId", "fechaEfectiva");
CREATE INDEX "AntecedenteLai_ubicacionId_idx" ON "AntecedenteLai"("ubicacionId");
CREATE TRIGGER "AntecedenteLai_inmutable" BEFORE UPDATE OR DELETE ON "AntecedenteLai"
FOR EACH ROW EXECUTE FUNCTION "activos_impedir_borrado_historico"();
