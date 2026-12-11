CREATE TYPE "EstadoTrabajo" AS ENUM ('PENDIENTE', 'PROCESANDO', 'COMPLETADO', 'FALLIDO', 'CANCELADO');

CREATE TABLE "Trabajo" (
    "id" UUID NOT NULL,
    "tipo" TEXT NOT NULL,
    "parametros" JSONB NOT NULL,
    "estado" "EstadoTrabajo" NOT NULL DEFAULT 'PENDIENTE',
    "progreso" INTEGER NOT NULL DEFAULT 0,
    "intentos" INTEGER NOT NULL DEFAULT 0,
    "maxIntentos" INTEGER NOT NULL DEFAULT 3,
    "errorCodigo" TEXT,
    "resultadoArchivoId" UUID,
    "autorId" TEXT NOT NULL,
    "correlationId" TEXT NOT NULL,
    "claveIdempotencia" TEXT NOT NULL,
    "leaseToken" UUID,
    "leaseHasta" TIMESTAMPTZ(6),
    "creadoEn" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMPTZ(6) NOT NULL,
    "iniciadoEn" TIMESTAMPTZ(6),
    "terminadoEn" TIMESTAMPTZ(6),
    CONSTRAINT "Trabajo_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Trabajo_progreso_valido" CHECK ("progreso" BETWEEN 0 AND 100),
    CONSTRAINT "Trabajo_intentos_validos" CHECK ("intentos" >= 0 AND "maxIntentos" BETWEEN 1 AND 10)
);

CREATE UNIQUE INDEX "Trabajo_claveIdempotencia_key" ON "Trabajo"("claveIdempotencia");
CREATE INDEX "Trabajo_estado_creadoEn_idx" ON "Trabajo"("estado", "creadoEn");
CREATE INDEX "Trabajo_autorId_creadoEn_idx" ON "Trabajo"("autorId", "creadoEn");
CREATE INDEX "Trabajo_leaseHasta_idx" ON "Trabajo"("leaseHasta");
CREATE INDEX "Trabajo_resultadoArchivoId_idx" ON "Trabajo"("resultadoArchivoId");
ALTER TABLE "Trabajo" ADD CONSTRAINT "Trabajo_resultadoArchivoId_fkey"
FOREIGN KEY ("resultadoArchivoId") REFERENCES "ArchivoAlmacenado"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
