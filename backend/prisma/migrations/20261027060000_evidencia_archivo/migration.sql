ALTER TABLE "Evidencia" ADD COLUMN "archivoAlmacenadoId" UUID;

-- Las referencias históricas sin archivo de tipo correcto se conservan sin vincular.
UPDATE "Evidencia" AS e SET "archivoAlmacenadoId" = a."id"
FROM "ArchivoAlmacenado" AS a
WHERE lower(e."referenciaAlmacenamiento") = a."id"::text AND a."tipo" = 'EVIDENCIA';

CREATE INDEX "Evidencia_archivoAlmacenadoId_idx" ON "Evidencia"("archivoAlmacenadoId");
ALTER TABLE "Evidencia" ADD CONSTRAINT "Evidencia_archivoAlmacenadoId_fkey"
FOREIGN KEY ("archivoAlmacenadoId") REFERENCES "ArchivoAlmacenado"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
