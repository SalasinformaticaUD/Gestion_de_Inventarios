import { Prisma } from '@prisma/client';
/** HojaVida conserva origen importado; Elemento contiene las modificaciones explícitas vigentes. */
export function datosTecnicosVigentes(base: unknown, actuales: unknown): Prisma.InputJsonObject {
 const objeto = (v: unknown): Prisma.InputJsonObject => v && typeof v === 'object' && !Array.isArray(v) ? v as Prisma.InputJsonObject : {};
 return { ...objeto(base), ...objeto(actuales) };
}
