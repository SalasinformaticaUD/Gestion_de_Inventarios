ALTER TABLE "InventarioProfesor" ADD COLUMN "archivoOriginalId" UUID;

CREATE INDEX "InventarioProfesor_archivoOriginalId_idx" ON "InventarioProfesor"("archivoOriginalId");

ALTER TABLE "InventarioProfesor" ADD CONSTRAINT "InventarioProfesor_archivoOriginalId_fkey"
FOREIGN KEY ("archivoOriginalId") REFERENCES "ArchivoAlmacenado"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;
