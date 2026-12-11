CREATE TYPE "EstadoMovimientoInterno" AS ENUM ('ABIERTO', 'CERRADO', 'CANCELADO');
CREATE TYPE "EstadoDetalleMovimiento" AS ENUM ('EN_TRANSITO', 'CONFIRMADO', 'CON_NOVEDAD', 'RESUELTO');
CREATE TYPE "TipoMovimientoBodega" AS ENUM ('INVENTARIO_INICIAL', 'APERTURA', 'REABASTECIMIENTO', 'AJUSTE', 'ENTREGA');

CREATE TABLE "MovimientoInterno" (
  "id" UUID NOT NULL, "destinoId" UUID NOT NULL, "observacion" TEXT, "actorId" TEXT NOT NULL,
  "estado" "EstadoMovimientoInterno" NOT NULL DEFAULT 'ABIERTO', "creadoEn" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "cerradoEn" TIMESTAMPTZ(6), CONSTRAINT "MovimientoInterno_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "MovimientoInternoDetalle" (
  "id" UUID NOT NULL, "movimientoId" UUID NOT NULL, "elementoId" UUID NOT NULL, "origenId" UUID NOT NULL,
  "estado" "EstadoDetalleMovimiento" NOT NULL DEFAULT 'EN_TRANSITO', "observacion" TEXT, "confirmadoPorId" TEXT,
  "confirmadoEn" TIMESTAMPTZ(6), "novedad" TEXT, "resueltoPorId" TEXT, "resueltoEn" TIMESTAMPTZ(6), "ubicacionFinalId" UUID,
  CONSTRAINT "MovimientoInternoDetalle_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "MovimientoInternoDetalle_movimientoId_elementoId_key" UNIQUE ("movimientoId", "elementoId")
);
CREATE TABLE "CategoriaBodega" ("id" UUID NOT NULL, "nombre" TEXT NOT NULL, "creadaEn" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "CategoriaBodega_pkey" PRIMARY KEY ("id"), CONSTRAINT "CategoriaBodega_nombre_key" UNIQUE ("nombre"));
CREATE TABLE "InsumoBodega" (
  "id" UUID NOT NULL, "categoriaId" UUID NOT NULL, "nombre" TEXT NOT NULL, "marca" TEXT, "presentacion" TEXT NOT NULL, "factorUnidades" INTEGER NOT NULL,
  "existenciasCerradas" INTEGER NOT NULL DEFAULT 0, "unidadesSueltas" INTEGER NOT NULL DEFAULT 0, "saldoNormalizado" INTEGER NOT NULL DEFAULT 0, "inventarioInicialNormalizado" INTEGER NOT NULL DEFAULT 0,
  "creadoEn" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP, "actualizadoEn" TIMESTAMPTZ(6) NOT NULL, CONSTRAINT "InsumoBodega_pkey" PRIMARY KEY ("id"), CONSTRAINT "InsumoBodega_categoriaId_nombre_marca_presentacion_key" UNIQUE ("categoriaId", "nombre", "marca", "presentacion")
);
CREATE TABLE "MovimientoBodega" ("id" UUID NOT NULL, "insumoId" UUID NOT NULL, "tipo" "TipoMovimientoBodega" NOT NULL, "cerradasDelta" INTEGER NOT NULL DEFAULT 0, "unidadesDelta" INTEGER NOT NULL DEFAULT 0, "saldoNormalizado" INTEGER NOT NULL, "actorId" TEXT NOT NULL, "motivo" TEXT, "creadoEn" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "MovimientoBodega_pkey" PRIMARY KEY ("id"));
ALTER TABLE "MovimientoInterno" ADD CONSTRAINT "MovimientoInterno_destinoId_fkey" FOREIGN KEY ("destinoId") REFERENCES "Ubicacion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "MovimientoInternoDetalle" ADD CONSTRAINT "MovimientoInternoDetalle_movimientoId_fkey" FOREIGN KEY ("movimientoId") REFERENCES "MovimientoInterno"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "MovimientoInternoDetalle" ADD CONSTRAINT "MovimientoInternoDetalle_elementoId_fkey" FOREIGN KEY ("elementoId") REFERENCES "Elemento"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "MovimientoInternoDetalle" ADD CONSTRAINT "MovimientoInternoDetalle_origenId_fkey" FOREIGN KEY ("origenId") REFERENCES "Ubicacion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "MovimientoInternoDetalle" ADD CONSTRAINT "MovimientoInternoDetalle_ubicacionFinalId_fkey" FOREIGN KEY ("ubicacionFinalId") REFERENCES "Ubicacion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "InsumoBodega" ADD CONSTRAINT "InsumoBodega_categoriaId_fkey" FOREIGN KEY ("categoriaId") REFERENCES "CategoriaBodega"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "MovimientoBodega" ADD CONSTRAINT "MovimientoBodega_insumoId_fkey" FOREIGN KEY ("insumoId") REFERENCES "InsumoBodega"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX "MovimientoInterno_estado_creadoEn_idx" ON "MovimientoInterno"("estado", "creadoEn");
CREATE INDEX "MovimientoInterno_destinoId_estado_idx" ON "MovimientoInterno"("destinoId", "estado");
CREATE INDEX "MovimientoInternoDetalle_elementoId_estado_idx" ON "MovimientoInternoDetalle"("elementoId", "estado");
CREATE INDEX "InsumoBodega_categoriaId_nombre_idx" ON "InsumoBodega"("categoriaId", "nombre");
CREATE INDEX "MovimientoBodega_insumoId_creadoEn_idx" ON "MovimientoBodega"("insumoId", "creadoEn");
