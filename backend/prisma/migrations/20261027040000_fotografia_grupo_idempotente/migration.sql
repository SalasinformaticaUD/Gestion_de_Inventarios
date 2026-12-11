ALTER TABLE "Fotografia" ADD COLUMN "archivoAlmacenadoId" UUID;

CREATE UNIQUE INDEX "Fotografia_grupoElementosSimilaresId_archivoAlmacenadoId_key"
ON "Fotografia"("grupoElementosSimilaresId", "archivoAlmacenadoId");

ALTER TABLE "Fotografia" ADD CONSTRAINT "Fotografia_archivoAlmacenadoId_fkey"
FOREIGN KEY ("archivoAlmacenadoId") REFERENCES "ArchivoAlmacenado"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;
