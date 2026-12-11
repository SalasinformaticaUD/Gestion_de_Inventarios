CREATE TABLE "PlantillaDocumento" (
 "id" UUID NOT NULL,
 "tipo" TEXT NOT NULL,
 "codigoInstitucional" TEXT NOT NULL,
 "version" TEXT NOT NULL,
 "formato" TEXT NOT NULL,
 "archivoId" UUID NOT NULL,
 "vigenteDesde" TIMESTAMPTZ(6) NOT NULL,
 "vigenteHasta" TIMESTAMPTZ(6),
 "aprobacionInstitucional" BOOLEAN NOT NULL DEFAULT false,
 "creadoPor" TEXT NOT NULL,
 "creadoEn" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "PlantillaDocumento_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "PlantillaDocumento_archivoId_fkey" FOREIGN KEY ("archivoId") REFERENCES "ArchivoAlmacenado"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT "PlantillaDocumento_formato_check" CHECK ("formato" IN ('XLSX','DOCX')),
 CONSTRAINT "PlantillaDocumento_vigencia_check" CHECK ("vigenteHasta" IS NULL OR "vigenteHasta" > "vigenteDesde")
);
CREATE UNIQUE INDEX "PlantillaDocumento_tipo_version_key" ON "PlantillaDocumento"("tipo","version");
CREATE INDEX "PlantillaDocumento_tipo_vigenteDesde_idx" ON "PlantillaDocumento"("tipo","vigenteDesde");
