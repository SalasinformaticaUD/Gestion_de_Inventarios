CREATE TABLE "BorradorInventarioProfesor" (
  "id" UUID NOT NULL, "importacionId" UUID NOT NULL, "inventarioPublicadoId" UUID,
  "creadoEn" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP, "publicadoEn" TIMESTAMPTZ(6),
  CONSTRAINT "BorradorInventarioProfesor_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "BorradorInventarioProfesor_importacionId_fkey" FOREIGN KEY ("importacionId") REFERENCES "Importacion"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "BorradorInventarioProfesor_inventarioPublicadoId_fkey" FOREIGN KEY ("inventarioPublicadoId") REFERENCES "InventarioProfesor"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "BorradorInventarioProfesor_importacionId_key" ON "BorradorInventarioProfesor"("importacionId");
CREATE UNIQUE INDEX "BorradorInventarioProfesor_inventarioPublicadoId_key" ON "BorradorInventarioProfesor"("inventarioPublicadoId");
