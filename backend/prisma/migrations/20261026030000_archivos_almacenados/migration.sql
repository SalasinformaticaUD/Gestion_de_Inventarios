CREATE TYPE "TipoArchivo" AS ENUM ('IMPORTACION', 'EVIDENCIA', 'FOTOGRAFIA', 'TRASPASO', 'BAJA', 'DOCUMENTO', 'PAQUETE');

CREATE TABLE "ArchivoAlmacenado" (
    "id" UUID NOT NULL,
    "tipo" "TipoArchivo" NOT NULL,
    "nombreOriginal" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "extension" TEXT NOT NULL,
    "tamanoBytes" INTEGER NOT NULL,
    "sha256" VARCHAR(64) NOT NULL,
    "rutaLogica" TEXT NOT NULL,
    "autorId" TEXT NOT NULL,
    "creadoEn" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ArchivoAlmacenado_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ArchivoAlmacenado_tamano_positivo" CHECK ("tamanoBytes" > 0)
);

CREATE UNIQUE INDEX "ArchivoAlmacenado_rutaLogica_key" ON "ArchivoAlmacenado"("rutaLogica");
CREATE INDEX "ArchivoAlmacenado_tipo_creadoEn_idx" ON "ArchivoAlmacenado"("tipo", "creadoEn");
CREATE INDEX "ArchivoAlmacenado_sha256_idx" ON "ArchivoAlmacenado"("sha256");
CREATE INDEX "ArchivoAlmacenado_autorId_creadoEn_idx" ON "ArchivoAlmacenado"("autorId", "creadoEn");
