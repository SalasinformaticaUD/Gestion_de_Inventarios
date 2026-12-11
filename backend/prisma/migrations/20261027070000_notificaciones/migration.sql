CREATE TABLE "Notificacion" (
    "id" UUID NOT NULL,
    "clave" VARCHAR(64) NOT NULL,
    "tipo" TEXT NOT NULL,
    "destinatarioId" TEXT,
    "audiencia" TEXT,
    "enlace" TEXT NOT NULL,
    "creadoEn" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Notificacion_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Notificacion_destino_exclusivo" CHECK (
      ("destinatarioId" IS NOT NULL AND "audiencia" IS NULL) OR
      ("destinatarioId" IS NULL AND "audiencia" IS NOT NULL)
    )
);

CREATE TABLE "NotificacionLectura" (
    "notificacionId" UUID NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "leidaEn" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "NotificacionLectura_pkey" PRIMARY KEY ("notificacionId", "usuarioId")
);

CREATE UNIQUE INDEX "Notificacion_clave_key" ON "Notificacion"("clave");
CREATE INDEX "Notificacion_destinatarioId_creadoEn_idx" ON "Notificacion"("destinatarioId", "creadoEn");
CREATE INDEX "Notificacion_audiencia_creadoEn_idx" ON "Notificacion"("audiencia", "creadoEn");
CREATE INDEX "NotificacionLectura_usuarioId_leidaEn_idx" ON "NotificacionLectura"("usuarioId", "leidaEn");
ALTER TABLE "NotificacionLectura" ADD CONSTRAINT "NotificacionLectura_notificacionId_fkey"
FOREIGN KEY ("notificacionId") REFERENCES "Notificacion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
