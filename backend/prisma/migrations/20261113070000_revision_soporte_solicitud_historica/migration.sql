CREATE TABLE "RevisionSoporteSolicitudHistorica" (
  "importacionId" UUID NOT NULL,
  "soporteId" UUID NOT NULL,
  "conceptoTecnicoId" UUID,
  "fechaEfectiva" TIMESTAMPTZ(6) NOT NULL,
  "justificacion" TEXT NOT NULL,
  "confirmadoPor" TEXT NOT NULL,
  "confirmadoEn" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "RevisionSoporteSolicitudHistorica_pkey" PRIMARY KEY ("importacionId"),
  CONSTRAINT "RevisionSoporteSolicitudHistorica_importacionId_fkey" FOREIGN KEY ("importacionId") REFERENCES "Importacion"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "RevisionSoporteSolicitudHistorica_soporteId_fkey" FOREIGN KEY ("soporteId") REFERENCES "ArchivoAlmacenado"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "RevisionSoporteSolicitudHistorica_conceptoTecnicoId_fkey" FOREIGN KEY ("conceptoTecnicoId") REFERENCES "ArchivoAlmacenado"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "RevisionSoporteSolicitudHistorica_soporteId_idx" ON "RevisionSoporteSolicitudHistorica"("soporteId");
CREATE INDEX "RevisionSoporteSolicitudHistorica_conceptoTecnicoId_idx" ON "RevisionSoporteSolicitudHistorica"("conceptoTecnicoId");
