import { Prisma } from '@prisma/client';
import type { UsuarioCosmos } from './auth.contract';
/** Alias SQL f=FilaInventarioProfesor. No vincula por similitud ni ignora placas reutilizadas. */
export function ambitoFilaOficial(usuario: UsuarioCosmos): Prisma.Sql {
  if (usuario.administrador || usuario.aulas.has('*')) return Prisma.sql`TRUE`;
  if (!usuario.aulas.size) return Prisma.sql`FALSE`;
  return Prisma.sql`f."placaNormalizada" IS NOT NULL AND
    (SELECT COUNT(*) FROM "Elemento" u WHERE u."placaNormalizada" = f."placaNormalizada") = 1 AND
    EXISTS (SELECT 1 FROM "Elemento" e WHERE e."placaNormalizada" = f."placaNormalizada"
      AND e."ubicacionActualId"::text IN (${Prisma.join([...usuario.aulas])}))`;
}

/** Prueba conservadora: el staging completo de una publicación está representado en sus filas. */
export function coberturaOriginalOficial(archivoId: Prisma.Sql): Prisma.Sql {
  return Prisma.sql`EXISTS (SELECT 1 FROM "InventarioProfesor" i
    JOIN "BorradorInventarioProfesor" b ON b."inventarioPublicadoId" = i.id
    JOIN "Importacion" m ON m.id = b."importacionId"
    WHERE i."archivoOriginalId" = ${archivoId} AND m."archivoId" = i."archivoOriginalId"
    AND b."publicadoEn" IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM "RegistroImportacion" r WHERE r."importacionId" = m.id
      AND NOT EXISTS (SELECT 1 FROM "FilaInventarioProfesor" x
        WHERE x."inventarioProfesorId" = i.id AND x."datosFuente"->>'registroId' = r.id::text)))`;
}
