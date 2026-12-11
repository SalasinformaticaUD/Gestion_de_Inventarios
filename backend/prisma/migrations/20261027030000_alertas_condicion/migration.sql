CREATE TABLE "AlertaCondicion" (
    "id" UUID NOT NULL,
    "clave" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "severidad" TEXT NOT NULL,
    "recursoTipo" TEXT NOT NULL,
    "recursoId" TEXT NOT NULL,
    "ambito" TEXT NOT NULL,
    "estado" TEXT NOT NULL DEFAULT 'ABIERTA',
    "detalle" JSONB,
    "creadaEn" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadaEn" TIMESTAMPTZ(6) NOT NULL,
    "resueltaEn" TIMESTAMPTZ(6),
    "resueltaPor" TEXT,
    CONSTRAINT "AlertaCondicion_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "AlertaCondicion_estado_check" CHECK ("estado" IN ('ABIERTA', 'RESUELTA'))
);

CREATE UNIQUE INDEX "AlertaCondicion_clave_key" ON "AlertaCondicion"("clave");
CREATE INDEX "AlertaCondicion_estado_tipo_ambito_idx" ON "AlertaCondicion"("estado", "tipo", "ambito");
CREATE INDEX "AlertaCondicion_recursoTipo_recursoId_idx" ON "AlertaCondicion"("recursoTipo", "recursoId");
