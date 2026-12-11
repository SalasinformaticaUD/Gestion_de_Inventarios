import { Prisma } from '@prisma/client';
import { ambitoFilaOficial, coberturaOriginalOficial } from '../auth/ambito-fila-oficial';
import { Injectable } from '@nestjs/common';
import type { ArchivoMeta, PoliticaAccesoArchivo, TipoRecursoArchivo } from './storage.contract';
import type { UsuarioCosmos } from '../auth/auth.contract';
import { PrismaService } from '../../prisma/prisma.service';

const PERMISOS_LECTURA: Readonly<Record<TipoRecursoArchivo, readonly string[]>> = {
  IMPORTACION: ['INVENTARIO_PROFESOR_GESTIONAR', 'BODEGA_INGRESAR'],
  EVIDENCIA: ['INVENTARIO_CONSULTAR', 'ELEMENTO_EDITAR'],
  FOTOGRAFIA: ['INVENTARIO_CONSULTAR', 'ELEMENTO_EDITAR'],
  TRASPASO: ['TRASPASO_APLICAR'],
  BAJA: ['BAJA_APLICAR'],
  DOCUMENTO: ['DOCUMENTO_LAI_GENERAR', 'DOCUMENTO_HOJA_VIDA_GENERAR', 'DOCUMENTO_TRASPASO_GENERAR', 'DOCUMENTO_BAJA_GENERAR'],
  PAQUETE: ['DOCUMENTO_LAI_GENERAR', 'DOCUMENTO_HOJA_VIDA_GENERAR', 'DOCUMENTO_TRASPASO_GENERAR', 'DOCUMENTO_BAJA_GENERAR'],
};

@Injectable()
export class PoliticaArchivoCosmosService implements PoliticaAccesoArchivo {
  constructor(private readonly prisma: PrismaService) {}
  async puedeLeer(actorId: string, archivo: ArchivoMeta, usuario?: UsuarioCosmos): Promise<boolean> {
    if (!usuario || usuario.id !== actorId) return false;
    if (usuario.administrador) return true;
    if (archivo.tipo === 'IMPORTACION') {
      const oficiales = await this.prisma.inventarioProfesor.count({ where: { archivoOriginalId: archivo.id } });
      if (oficiales) {
        if (!usuario.permisos.has('INVENTARIO_CONSULTAR')) return false;
        const [filas] = await this.prisma.$queryRaw<Array<{ total: bigint; ocultas: bigint; cobertura: boolean }>>(Prisma.sql`
          SELECT COUNT(*) AS total, COUNT(*) FILTER (WHERE NOT (${ambitoFilaOficial(usuario)})) AS ocultas, ${usuario.aulas.has('*') ? Prisma.sql`TRUE` : coberturaOriginalOficial(Prisma.sql`${archivo.id}::uuid`)} AS cobertura
          FROM "FilaInventarioProfesor" f JOIN "InventarioProfesor" i ON i.id = f."inventarioProfesorId"
          WHERE i."archivoOriginalId" = ${archivo.id}::uuid`);
        return filas.cobertura === true && Number(filas.ocultas) === 0 && (Number(filas.total) > 0 || usuario.aulas.has('*'));
      }
    }
    if (archivo.tipo === 'DOCUMENTO' || archivo.tipo === 'PAQUETE') {
      const resultado = await this.prisma.trabajo.findFirst({ where: { resultadoArchivoId: archivo.id, tipo: { in: ['DOCUMENTO_GENERAR', 'DOCUMENTOS_EMPAQUETAR', 'HOJA_VIDA_GENERAR'] } }, include: { generacionDocumento: true } });
      if (resultado && ['DOCUMENTO_GENERAR', 'DOCUMENTOS_EMPAQUETAR', 'HOJA_VIDA_GENERAR'].includes(resultado.tipo)) {
        if (resultado.estado !== 'COMPLETADO' || resultado.autorId !== actorId || archivo.autorId !== actorId || !resultado.generacionDocumento) return false;
        if (resultado.tipo === 'HOJA_VIDA_GENERAR') {
          const id = (resultado.parametros as { elementoId?: string }).elementoId;
          const elemento = id ? await this.prisma.elemento.findUnique({ where: { id }, select: { ubicacionActualId: true } }) : null;
          if (!elemento || (!usuario.aulas.has('*') && (!elemento.ubicacionActualId || !usuario.aulas.has(elemento.ubicacionActualId)))) return false;
        }
        const registros = resultado.tipo === 'DOCUMENTOS_EMPAQUETAR'
          ? await this.prisma.generacionDocumento.findMany({ where: { trabajoId: { in: (resultado.parametros as { generacionIds: string[] }).generacionIds } }, include: { trabajo: true } })
          : [{ ...resultado.generacionDocumento, trabajo: resultado }];
        const ids = resultado.tipo === 'DOCUMENTOS_EMPAQUETAR' ? (resultado.parametros as { generacionIds: string[] }).generacionIds : [];
        const faltantes = ids.filter(id => !registros.some(r => r.trabajoId === id));
        for (const id of faltantes) {
          const lai = await this.prisma.trabajo.findFirst({ where: { id, autorId: actorId, estado: 'COMPLETADO', tipo: 'LAI_GENERAR' } });
          const aula = (lai?.parametros as { solicitud?: { aulaId?: string } } | undefined)?.solicitud?.aulaId;
          if (!aula || !usuario.permisos.has('DOCUMENTO_LAI_GENERAR') || (!usuario.aulas.has('*') && !usuario.aulas.has(aula))) return false;
        }
        return registros.every(r => {
          const ambitos = r.ambitos as unknown as { aulas: string[]; global: boolean };
          return r.trabajo.autorId === actorId && r.trabajo.estado === 'COMPLETADO' && usuario.permisos.has(`DOCUMENTO_${r.tipo}_GENERAR`) && !ambitos.global && (usuario.aulas.has('*') || ambitos.aulas.every(a => usuario.aulas.has(a)));
        });
      }
    }
    if (archivo.tipo === 'DOCUMENTO') {
      const lai = await this.prisma.trabajo.findFirst({ where: { resultadoArchivoId: archivo.id, tipo: 'LAI_GENERAR' }, select: { estado: true, parametros: true } });
      if (lai) {
        const parametros = lai.parametros as { solicitud?: { aulaId?: string } };
        const aulaId = parametros.solicitud?.aulaId;
        return lai.estado === 'COMPLETADO' && archivo.autorId === actorId && usuario.permisos.has('DOCUMENTO_LAI_GENERAR') &&
          typeof aulaId === 'string' && (usuario.aulas.has('*') || usuario.aulas.has(aulaId));
      }
    }
    if (archivo.tipo === 'EVIDENCIA') {
      const evidencias = await this.prisma.evidencia.findMany({ where: { archivoAlmacenadoId: archivo.id },
        select: { elemento: { select: { ubicacionActualId: true } } } });
      if (evidencias.length === 0 || evidencias.some(({ elemento }) =>
        !usuario.aulas.has('*') && (elemento.ubicacionActualId === null || !usuario.aulas.has(elemento.ubicacionActualId)))) return false;
    }
    if (archivo.tipo === 'FOTOGRAFIA') {
      const fotos = await this.prisma.fotografia.findMany({ where: { archivoAlmacenadoId: archivo.id },
        select: { grupoElementosSimilares: { select: { elementos: { select: { ubicacionActualId: true } } } } } });
      if (fotos.length === 0 || fotos.some(({ grupoElementosSimilares: grupo }) => grupo.elementos.length === 0 ||
        grupo.elementos.some((elemento) => !usuario.aulas.has('*') &&
          (elemento.ubicacionActualId === null || !usuario.aulas.has(elemento.ubicacionActualId))))) return false;
    }
    return archivo.autorId === actorId && PERMISOS_LECTURA[archivo.tipo].some((permiso) => usuario.permisos.has(permiso));
  }
}


