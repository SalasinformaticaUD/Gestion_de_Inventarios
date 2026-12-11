import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { isDeepStrictEqual } from 'node:util';
import { PrismaService } from '../../../prisma/prisma.service';
import { AuditService } from '../../../platform/audit/audit.service';
import { bloquearElemento } from '../domain/bloquear-elemento';
import { datosDeIdentidad, seleccionDatosTecnicos } from '../domain/identidad-tecnica-elemento';
import { ImportacionTecnicosHistoricosService } from '../hojas-vida/importacion-tecnicos-historicos.service';
import { ImportacionMantenimientosService } from '../mantenimientos/importacion-mantenimientos.service';
import { proponerIdentidadHistorica, type PistasIdentidadHistorica } from './identidad-importacion-historica';

const uuid = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

function leerSeleccion(entrada: unknown) {
  if (!entrada || typeof entrada !== 'object' || Array.isArray(entrada) ||
      Object.keys(entrada).some(k => !['elementoId', 'justificacion', 'serie'].includes(k))) {
    throw new BadRequestException({ codigo: 'VINCULO_HISTORICO_INVALIDO' });
  }
  const { elementoId, justificacion, serie } = entrada as Record<string, unknown>;
  if (typeof elementoId !== 'string' || !uuid.test(elementoId) || typeof justificacion !== 'string' ||
      justificacion.trim().length < 10 || justificacion.length > 2000 ||
      (serie !== undefined && (typeof serie !== 'string' || !serie.trim() || serie.length > 200))) {
    throw new BadRequestException({ codigo: 'VINCULO_HISTORICO_INVALIDO' });
  }
  return { elementoId: elementoId.toLowerCase(), justificacion: justificacion.trim(), serie: typeof serie === 'string' ? serie.trim() : null };
}

@Injectable()
export class RevisionIdentidadHistoricaService {
  constructor(
    private readonly db: PrismaService,
    private readonly audit: AuditService,
    private readonly mantenimientos: ImportacionMantenimientosService,
    private readonly tecnicos: ImportacionTecnicosHistoricosService,
  ) {}

  private async cargar(tx: Prisma.TransactionClient, id: string, registroId: string, actorId: string) {
    const importacion = await tx.importacion.findFirst({ where: {
      id, autorId: actorId, fuente: { in: [this.mantenimientos.fuente, this.tecnicos.fuente] },
    } });
    if (!importacion) throw new NotFoundException({ codigo: 'IMPORTACION_NO_ENCONTRADA' });
    const adaptador = importacion.fuente === this.mantenimientos.fuente ? this.mantenimientos : this.tecnicos;
    if (importacion.estado !== 'PREPROCESADA' || importacion.versionAdaptador !== adaptador.version) {
      throw new ConflictException({ codigo: 'IMPORTACION_NO_PREPROCESADA' });
    }
    const registro = await tx.registroImportacion.findFirst({ where: { id: registroId, importacionId: id } });
    if (!registro) throw new NotFoundException({ codigo: 'REGISTRO_NO_ENCONTRADO' });
    if (registro.consolidadoEn) throw new ConflictException({ codigo: 'REGISTRO_YA_CONSOLIDADO' });
    const contexto = { importacionId: id, archivoId: importacion.archivoId, actorId, opciones: importacion.opciones };
    const fila = { hoja: registro.hoja, fila: registro.fila, valores: registro.valoresOriginales as Prisma.InputJsonObject };
    let pistas: PistasIdentidadHistorica | null;
    try {
      pistas = adaptador.pistas(fila, contexto);
    } catch (error) {
      if (!(error instanceof BadRequestException)) throw error;
      throw new ConflictException({ codigo: 'FILA_HISTORICA_NO_APTA_PARA_VINCULO' });
    }
    if (!pistas) throw new ConflictException({ codigo: 'FILA_HISTORICA_NO_APTA_PARA_VINCULO' });
    return { adaptador, registro, fila, contexto, pistas };
  }

  propuestas(id: string, registroId: string, actorId: string) {
    return this.db.$transaction(async tx => {
      const { pistas } = await this.cargar(tx, id, registroId, actorId);
      return { registroId, confirmacionHumanaRequerida: true, candidatos: await proponerIdentidadHistorica(tx, pistas) };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
  }

  async vincular(id: string, registroId: string, entrada: unknown, actorId: string) {
    const seleccion = leerSeleccion(entrada);
    return this.db.$transaction(async tx => {
      const propias = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM "Importacion" WHERE id = ${id}::uuid AND "autorId" = ${actorId}
          AND fuente IN (${this.mantenimientos.fuente}, ${this.tecnicos.fuente}) FOR UPDATE`;
      if (!propias.length) throw new NotFoundException({ codigo: 'IMPORTACION_NO_ENCONTRADA' });
      await tx.$queryRaw`SELECT id FROM "RegistroImportacion" WHERE id = ${registroId}::uuid AND "importacionId" = ${id}::uuid FOR UPDATE`;
      const { adaptador, registro, fila, contexto, pistas } = await this.cargar(tx, id, registroId, actorId);
      if (pistas.serie && seleccion.serie && pistas.serie !== seleccion.serie) {
        throw new ConflictException({ codigo: 'SERIE_CONTRADICE_ORIGINAL' });
      }
      if (!await bloquearElemento(tx, seleccion.elementoId)) throw new NotFoundException({ codigo: 'ELEMENTO_NO_ENCONTRADO' });
      const elemento = await tx.elemento.findUniqueOrThrow({
        where: { id: seleccion.elementoId }, select: { placaNormalizada: true, ...seleccionDatosTecnicos },
      });
      const serieActual = datosDeIdentidad(elemento).serie;
      const vinculo = {
        elementoId: seleccion.elementoId, placaAlRevisar: elemento.placaNormalizada,
        serie: seleccion.serie || (pistas.serie && pistas.serie === serieActual ? pistas.serie : null),
        justificacion: seleccion.justificacion, revisadoPor: actorId,
      };
      const resultado = await adaptador.evaluarFila(fila, contexto, tx, vinculo);
      if (resultado.clasificacion !== 'LISTA') {
        throw new ConflictException({ codigo: 'VINCULO_HISTORICO_NO_VALIDO', motivos: resultado.motivos,
          detalle: resultado.valoresNormalizados.discrepancias ?? null });
      }
      if (registro.clasificacion === 'LISTA' && isDeepStrictEqual(registro.valoresNormalizados, resultado.valoresNormalizados)) return registro;
      if (adaptador === this.tecnicos && await tx.registroImportacion.findFirst({
        where: {
          id: { not: registroId }, importacionId: id, decision: { not: 'OMITIR' }, clasificacion: 'LISTA',
          valoresNormalizados: { path: ['elementoId'], equals: vinculo.elementoId },
        }, select: { id: true },
      })) throw new ConflictException({ codigo: 'ELEMENTO_REPETIDO_EN_IMPORTACION' });
      const actual = await tx.registroImportacion.update({
        where: { id: registroId }, data: { ...resultado, decision: 'PENDIENTE', decididoPor: null, decididoEn: null, errorCodigo: null },
      });
      await this.audit.registrar({
        actorId, accion: 'UPDATE', entidad: 'RegistroImportacion', entidadId: registroId, fuente: 'REVISION_IDENTIDAD_HISTORICA',
        valoresAntes: registro.valoresNormalizados, valoresDespues: resultado.valoresNormalizados,
      }, tx);
      return actual;
    });
  }
}
