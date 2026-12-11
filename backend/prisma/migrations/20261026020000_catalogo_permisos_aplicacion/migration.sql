-- Catálogo local de acciones, sin usuarios ni asignaciones de permisos.
CREATE TABLE "PermisoAplicacion" (
    "codigo" TEXT NOT NULL,
    "descripcion" TEXT NOT NULL,
    "creadoEn" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PermisoAplicacion_pkey" PRIMARY KEY ("codigo")
);
