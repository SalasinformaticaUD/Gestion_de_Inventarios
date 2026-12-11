CREATE TABLE "GeneracionLai" (
  "trabajoId" UUID NOT NULL,
  "instantanea" JSONB NOT NULL,
  "plantillaTipo" TEXT NOT NULL,
  "plantillaVersion" TEXT NOT NULL,
  "plantillaSha256" VARCHAR(64) NOT NULL,
  "creadoEn" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "generadoEn" TIMESTAMPTZ(6),
  CONSTRAINT "GeneracionLai_pkey" PRIMARY KEY ("trabajoId"),
  CONSTRAINT "GeneracionLai_trabajoId_fkey" FOREIGN KEY ("trabajoId") REFERENCES "Trabajo"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
