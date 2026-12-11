import type { Prisma } from '@prisma/client';
import type { UsuarioCosmos } from '../../../platform/auth/auth.contract';

/** Misma regla de ámbito completo usada por las operaciones existentes del grupo. */
export function grupoVisible(usuario: UsuarioCosmos): Prisma.GrupoElementosSimilaresWhereInput {
  if (usuario.administrador || usuario.aulas.has('*')) return {};
  return { elementos: { some: {}, none: { OR: [
    { ubicacionActualId: null }, { ubicacionActualId: { notIn: [...usuario.aulas] } },
  ] } } };
}

/** Incluye autoría y TODOS los grupos del archivo: coincide con la política de Storage. */
export function fotografiaVisible(usuario: UsuarioCosmos): Prisma.FotografiaWhereInput {
  return { archivoAlmacenado: { is: { tipo: 'FOTOGRAFIA', ...(usuario.administrador ? {} : {
    autorId: usuario.id,
    fotografiasGrupo: { none: { grupoElementosSimilares: { is: { OR: [
      { elementos: { none: {} } },
      ...(!usuario.aulas.has('*') ? [{ elementos: { some: { OR: [
        { ubicacionActualId: null }, { ubicacionActualId: { notIn: [...usuario.aulas] } },
      ] } } }] : []),
    ] } } } },
  }) } } };
}
