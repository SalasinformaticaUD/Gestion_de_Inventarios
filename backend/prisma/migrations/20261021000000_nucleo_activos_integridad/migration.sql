-- CreateEnum
CREATE TYPE "EstadoAdministrativo" AS ENUM ('VIGENTE', 'DADO_DE_BAJA');

-- CreateEnum
CREATE TYPE "EstadoOperativo" AS ENUM ('FUNCIONANDO', 'FUNCIONANDO_CON_NOVEDAD', 'DANADO', 'EN_MANTENIMIENTO', 'NO_VERIFICADO', 'NO_REPARABLE');

-- CreateEnum
CREATE TYPE "EstadoObsolescencia" AS ENUM ('NO_DETERMINADA', 'NO_OBSOLETO', 'OBSOLETO_FUNCIONAL', 'OBSOLETO_TECNOLOGICO', 'OBSOLETO_FUNCIONAL_Y_TECNOLOGICO');

-- CreateEnum
CREATE TYPE "EstadoUbicacion" AS ENUM ('EN_UBICACION', 'EN_TRANSITO', 'CON_NOVEDAD_DE_TRASLADO');

-- CreateEnum
CREATE TYPE "EstadoResponsabilidad" AS ENUM ('CONFIRMADO', 'PENDIENTE', 'INCONSISTENCIA', 'SIN_FUNCIONARIO');

-- CreateEnum
CREATE TYPE "TipoUbicacion" AS ENUM ('AULA', 'LABORATORIO', 'BODEGA', 'OTRO');

-- CreateTable
CREATE TABLE "Elemento" (
    "id" UUID NOT NULL,
    "nombre" TEXT NOT NULL,
    "placa" TEXT,
    "placaNormalizada" TEXT,
    "estadoAdministrativo" "EstadoAdministrativo" NOT NULL,
    "estadoOperativo" "EstadoOperativo" NOT NULL,
    "estadoObsolescencia" "EstadoObsolescencia" NOT NULL,
    "estadoUbicacion" "EstadoUbicacion" NOT NULL,
    "estadoResponsabilidad" "EstadoResponsabilidad" NOT NULL,
    "ubicacionActualId" UUID,
    "grupoElementosSimilaresId" UUID,
    "vigenteDesde" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "vigenteHasta" TIMESTAMPTZ(6),
    "creadoEn" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "Elemento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Ubicacion" (
    "id" UUID NOT NULL,
    "nombre" TEXT NOT NULL,
    "tipo" "TipoUbicacion" NOT NULL,
    "vigenteDesde" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "vigenteHasta" TIMESTAMPTZ(6),
    "creadoEn" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "Ubicacion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AsignacionUbicacion" (
    "id" UUID NOT NULL,
    "elementoId" UUID NOT NULL,
    "ubicacionId" UUID NOT NULL,
    "fuente" TEXT NOT NULL,
    "fuenteId" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "vigenteDesde" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "vigenteHasta" TIMESTAMPTZ(6),

    CONSTRAINT "AsignacionUbicacion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProfesorResponsable" (
    "id" UUID NOT NULL,
    "nombre" TEXT NOT NULL,
    "creadoEn" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "ProfesorResponsable_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AsignacionResponsable" (
    "id" UUID NOT NULL,
    "elementoId" UUID NOT NULL,
    "profesorResponsableId" UUID,
    "estado" "EstadoResponsabilidad" NOT NULL,
    "fuente" TEXT NOT NULL,
    "fuenteId" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "vigenteDesde" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "vigenteHasta" TIMESTAMPTZ(6),

    CONSTRAINT "AsignacionResponsable_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InventarioProfesor" (
    "id" UUID NOT NULL,
    "profesorResponsableId" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "referenciaArchivo" TEXT NOT NULL,
    "fechaFuente" TIMESTAMPTZ(6) NOT NULL,
    "fechaCarga" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "autorId" TEXT NOT NULL,
    "vigenteHasta" TIMESTAMPTZ(6),

    CONSTRAINT "InventarioProfesor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FilaInventarioProfesor" (
    "id" UUID NOT NULL,
    "inventarioProfesorId" UUID NOT NULL,
    "numeroFila" INTEGER NOT NULL,
    "placa" TEXT,
    "placaNormalizada" TEXT,
    "descripcionLiteral" TEXT NOT NULL,
    "datosFuente" JSONB,

    CONSTRAINT "FilaInventarioProfesor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EstadoHistoricoElemento" (
    "id" UUID NOT NULL,
    "elementoId" UUID NOT NULL,
    "estadoAdministrativo" "EstadoAdministrativo" NOT NULL,
    "estadoOperativo" "EstadoOperativo" NOT NULL,
    "estadoObsolescencia" "EstadoObsolescencia" NOT NULL,
    "estadoUbicacion" "EstadoUbicacion" NOT NULL,
    "estadoResponsabilidad" "EstadoResponsabilidad" NOT NULL,
    "fuente" TEXT NOT NULL,
    "fuenteId" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "registradoEn" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EstadoHistoricoElemento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Observacion" (
    "id" UUID NOT NULL,
    "elementoId" UUID NOT NULL,
    "texto" TEXT NOT NULL,
    "procesoOrigenId" TEXT,
    "actorId" TEXT NOT NULL,
    "creadoEn" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Observacion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Evidencia" (
    "id" UUID NOT NULL,
    "elementoId" UUID NOT NULL,
    "verificacionId" UUID,
    "mantenimientoId" UUID,
    "procesoOrigenId" TEXT,
    "referenciaAlmacenamiento" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "creadoEn" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Evidencia_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Verificacion" (
    "id" UUID NOT NULL,
    "elementoId" UUID NOT NULL,
    "ubicacionObservadaId" UUID NOT NULL,
    "estadoAdministrativo" "EstadoAdministrativo" NOT NULL,
    "estadoOperativo" "EstadoOperativo" NOT NULL,
    "estadoObsolescencia" "EstadoObsolescencia" NOT NULL,
    "estadoUbicacion" "EstadoUbicacion" NOT NULL,
    "estadoResponsabilidad" "EstadoResponsabilidad" NOT NULL,
    "observacion" TEXT,
    "actorId" TEXT NOT NULL,
    "verificadaEn" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Verificacion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GrupoElementosSimilares" (
    "id" UUID NOT NULL,
    "nombre" TEXT NOT NULL,
    "creadoEn" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GrupoElementosSimilares_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Fotografia" (
    "id" UUID NOT NULL,
    "grupoElementosSimilaresId" UUID NOT NULL,
    "referenciaAlmacenamiento" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "creadaEn" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Fotografia_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HojaVida" (
    "id" UUID NOT NULL,
    "elementoId" UUID NOT NULL,
    "datosTecnicos" JSONB,
    "creadaEn" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "HojaVida_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Mantenimiento" (
    "id" UUID NOT NULL,
    "elementoId" UUID NOT NULL,
    "tipo" TEXT NOT NULL,
    "descripcion" TEXT NOT NULL,
    "responsable" TEXT NOT NULL,
    "resultado" TEXT,
    "estadoOperativoResultante" "EstadoOperativo",
    "realizadoEn" TIMESTAMPTZ(6) NOT NULL,
    "creadoEn" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Mantenimiento_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Elemento_placaNormalizada_idx" ON "Elemento"("placaNormalizada");

-- CreateIndex
CREATE INDEX "Elemento_estadoAdministrativo_estadoUbicacion_idx" ON "Elemento"("estadoAdministrativo", "estadoUbicacion");

-- CreateIndex
CREATE INDEX "Elemento_ubicacionActualId_idx" ON "Elemento"("ubicacionActualId");

-- CreateIndex
CREATE INDEX "Elemento_grupoElementosSimilaresId_idx" ON "Elemento"("grupoElementosSimilaresId");

-- CreateIndex
CREATE INDEX "Ubicacion_tipo_vigenteHasta_idx" ON "Ubicacion"("tipo", "vigenteHasta");

-- CreateIndex
CREATE INDEX "AsignacionUbicacion_elementoId_vigenteDesde_idx" ON "AsignacionUbicacion"("elementoId", "vigenteDesde");

-- CreateIndex
CREATE INDEX "AsignacionUbicacion_ubicacionId_vigenteHasta_idx" ON "AsignacionUbicacion"("ubicacionId", "vigenteHasta");

-- CreateIndex
CREATE INDEX "AsignacionResponsable_elementoId_vigenteDesde_idx" ON "AsignacionResponsable"("elementoId", "vigenteDesde");

-- CreateIndex
CREATE INDEX "AsignacionResponsable_profesorResponsableId_vigenteHasta_idx" ON "AsignacionResponsable"("profesorResponsableId", "vigenteHasta");

-- CreateIndex
CREATE INDEX "InventarioProfesor_profesorResponsableId_vigenteHasta_idx" ON "InventarioProfesor"("profesorResponsableId", "vigenteHasta");

-- CreateIndex
CREATE UNIQUE INDEX "InventarioProfesor_profesorResponsableId_version_key" ON "InventarioProfesor"("profesorResponsableId", "version");

-- CreateIndex
CREATE INDEX "FilaInventarioProfesor_placaNormalizada_idx" ON "FilaInventarioProfesor"("placaNormalizada");

-- CreateIndex
CREATE UNIQUE INDEX "FilaInventarioProfesor_inventarioProfesorId_numeroFila_key" ON "FilaInventarioProfesor"("inventarioProfesorId", "numeroFila");

-- CreateIndex
CREATE INDEX "EstadoHistoricoElemento_elementoId_registradoEn_idx" ON "EstadoHistoricoElemento"("elementoId", "registradoEn");

-- CreateIndex
CREATE INDEX "Observacion_elementoId_creadoEn_idx" ON "Observacion"("elementoId", "creadoEn");

-- CreateIndex
CREATE INDEX "Observacion_procesoOrigenId_idx" ON "Observacion"("procesoOrigenId");

-- CreateIndex
CREATE INDEX "Evidencia_elementoId_creadoEn_idx" ON "Evidencia"("elementoId", "creadoEn");

-- CreateIndex
CREATE INDEX "Evidencia_procesoOrigenId_idx" ON "Evidencia"("procesoOrigenId");

-- CreateIndex
CREATE INDEX "Verificacion_elementoId_verificadaEn_idx" ON "Verificacion"("elementoId", "verificadaEn");

-- CreateIndex
CREATE INDEX "Verificacion_ubicacionObservadaId_idx" ON "Verificacion"("ubicacionObservadaId");

-- CreateIndex
CREATE INDEX "Fotografia_grupoElementosSimilaresId_idx" ON "Fotografia"("grupoElementosSimilaresId");

-- CreateIndex
CREATE UNIQUE INDEX "HojaVida_elementoId_key" ON "HojaVida"("elementoId");

-- CreateIndex
CREATE INDEX "Mantenimiento_elementoId_realizadoEn_idx" ON "Mantenimiento"("elementoId", "realizadoEn");

-- AddForeignKey
ALTER TABLE "Elemento" ADD CONSTRAINT "Elemento_ubicacionActualId_fkey" FOREIGN KEY ("ubicacionActualId") REFERENCES "Ubicacion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Elemento" ADD CONSTRAINT "Elemento_grupoElementosSimilaresId_fkey" FOREIGN KEY ("grupoElementosSimilaresId") REFERENCES "GrupoElementosSimilares"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AsignacionUbicacion" ADD CONSTRAINT "AsignacionUbicacion_elementoId_fkey" FOREIGN KEY ("elementoId") REFERENCES "Elemento"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AsignacionUbicacion" ADD CONSTRAINT "AsignacionUbicacion_ubicacionId_fkey" FOREIGN KEY ("ubicacionId") REFERENCES "Ubicacion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AsignacionResponsable" ADD CONSTRAINT "AsignacionResponsable_elementoId_fkey" FOREIGN KEY ("elementoId") REFERENCES "Elemento"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AsignacionResponsable" ADD CONSTRAINT "AsignacionResponsable_profesorResponsableId_fkey" FOREIGN KEY ("profesorResponsableId") REFERENCES "ProfesorResponsable"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InventarioProfesor" ADD CONSTRAINT "InventarioProfesor_profesorResponsableId_fkey" FOREIGN KEY ("profesorResponsableId") REFERENCES "ProfesorResponsable"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FilaInventarioProfesor" ADD CONSTRAINT "FilaInventarioProfesor_inventarioProfesorId_fkey" FOREIGN KEY ("inventarioProfesorId") REFERENCES "InventarioProfesor"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EstadoHistoricoElemento" ADD CONSTRAINT "EstadoHistoricoElemento_elementoId_fkey" FOREIGN KEY ("elementoId") REFERENCES "Elemento"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Observacion" ADD CONSTRAINT "Observacion_elementoId_fkey" FOREIGN KEY ("elementoId") REFERENCES "Elemento"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Evidencia" ADD CONSTRAINT "Evidencia_elementoId_fkey" FOREIGN KEY ("elementoId") REFERENCES "Elemento"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Evidencia" ADD CONSTRAINT "Evidencia_verificacionId_fkey" FOREIGN KEY ("verificacionId") REFERENCES "Verificacion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Evidencia" ADD CONSTRAINT "Evidencia_mantenimientoId_fkey" FOREIGN KEY ("mantenimientoId") REFERENCES "Mantenimiento"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Verificacion" ADD CONSTRAINT "Verificacion_elementoId_fkey" FOREIGN KEY ("elementoId") REFERENCES "Elemento"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Verificacion" ADD CONSTRAINT "Verificacion_ubicacionObservadaId_fkey" FOREIGN KEY ("ubicacionObservadaId") REFERENCES "Ubicacion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Fotografia" ADD CONSTRAINT "Fotografia_grupoElementosSimilaresId_fkey" FOREIGN KEY ("grupoElementosSimilaresId") REFERENCES "GrupoElementosSimilares"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HojaVida" ADD CONSTRAINT "HojaVida_elementoId_fkey" FOREIGN KEY ("elementoId") REFERENCES "Elemento"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Mantenimiento" ADD CONSTRAINT "Mantenimiento_elementoId_fkey" FOREIGN KEY ("elementoId") REFERENCES "Elemento"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Restricciones temporales que no se pueden expresar en Prisma Schema Language.
CREATE UNIQUE INDEX "Elemento_placaNormalizada_vigente_key"
ON "Elemento" ("placaNormalizada")
WHERE "placaNormalizada" IS NOT NULL AND "vigenteHasta" IS NULL;

CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE "AsignacionUbicacion"
ADD CONSTRAINT "AsignacionUbicacion_elementoId_intervalo_sin_solapamiento"
EXCLUDE USING gist (
  "elementoId" WITH =,
  tstzrange("vigenteDesde", COALESCE("vigenteHasta", 'infinity'::timestamptz), '[)') WITH &&
);

ALTER TABLE "AsignacionResponsable"
ADD CONSTRAINT "AsignacionResponsable_elementoId_intervalo_sin_solapamiento"
EXCLUDE USING gist (
  "elementoId" WITH =,
  tstzrange("vigenteDesde", COALESCE("vigenteHasta", 'infinity'::timestamptz), '[)') WITH &&
);

