CREATE TABLE "AuditoriaEvento" (
    "id" UUID NOT NULL,
    "actorId" TEXT NOT NULL,
    "accion" TEXT NOT NULL,
    "entidad" TEXT NOT NULL,
    "entidadId" TEXT NOT NULL,
    "valoresAntes" JSONB,
    "valoresDespues" JSONB,
    "fuente" TEXT NOT NULL,
    "correlationId" TEXT NOT NULL,
    "creadoEn" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AuditoriaEvento_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "AuditoriaEvento_entidad_entidadId_creadoEn_idx" ON "AuditoriaEvento"("entidad", "entidadId", "creadoEn");
CREATE INDEX "AuditoriaEvento_actorId_creadoEn_idx" ON "AuditoriaEvento"("actorId", "creadoEn");
CREATE INDEX "AuditoriaEvento_correlationId_idx" ON "AuditoriaEvento"("correlationId");

CREATE FUNCTION "auditoria_impedir_modificacion"()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'La auditoría es inmutable' USING ERRCODE = '55000';
END;
$$;

CREATE TRIGGER "AuditoriaEvento_inmutable"
BEFORE UPDATE OR DELETE ON "AuditoriaEvento"
FOR EACH ROW EXECUTE FUNCTION "auditoria_impedir_modificacion"();
