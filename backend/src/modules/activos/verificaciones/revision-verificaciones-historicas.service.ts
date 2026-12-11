import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { isDeepStrictEqual } from 'node:util';
import { PrismaService } from '../../../prisma/prisma.service';
import { AuditService } from '../../../platform/audit/audit.service';
import { bloquearElemento } from '../domain/bloquear-elemento';
import { normalizarPlaca } from '../domain/normalizar-placa';
import { ImportacionVerificacionesHistoricasService } from './importacion-verificaciones-historicas.service';

const uuid = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

function leerRevision(entrada: unknown) {
  if (!entrada || typeof entrada !== 'object' || Array.isArray(entrada) ||
      Object.keys(entrada).some(k => !['elementoId', 'justificacion', 'serie'].includes(k))) {
    throw new BadRequestException({ codigo: 'REVISION_VERIFICACION_INVALIDA' });
  }
  const { elementoId, justificacion, serie } = entrada as Record<string, unknown>;
  if (typeof elementoId !== 'string' || !uuid.test(elementoId) ||
      typeof justificacion !== 'string' || justificacion.trim().length < 10 || justificacion.length > 2000 ||
      (serie !== undefined && (typeof serie !== 'string' || !serie.trim() || serie.length > 200))) {
    throw new BadRequestException({ codigo: 'REVISION_VERIFICACION_INVALIDA' });
  }
  return { elementoId: elementoId.toLowerCase(), justificacion: justificacion.trim(), serie: typeof serie === 'string' ? serie.trim() : null };
}

@Injectable()
export class RevisionVerificacionesHistoricasService {
  constructor(
    private readonly db: PrismaService,
    private readonly audit: AuditService,
    private readonly adaptador: ImportacionVerificacionesHistoricasService,
  ) {}

  private async cargar(tx: Prisma.TransactionClient, id: string, registroId: string, actorId: string) {
    const importacion = await tx.importacion.findFirst({ where: { id, autorId: actorId, fuente: this.adaptador.fuente } });
    if (!importacion) throw new NotFoundException({ codigo: 'IMPORTACION_NO_ENCONTRADA' });
    if (importacion.estado !== 'PREPROCESADA' || importacion.versionAdaptador !== this.adaptador.version) {
      throw new ConflictException({ codigo: 'IMPORTACION_NO_PREPROCESADA' });
    }
    const registro = await tx.registroImportacion.findFirst({ where: { id: registroId, importacionId: id } });
    if (!registro) throw new NotFoundException({ codigo: 'REGISTRO_NO_ENCONTRADO' });
    if (registro.consolidadoEn) throw new ConflictException({ codigo: 'REGISTRO_YA_CONSOLIDADO' });
    return {
      registro,
      fila: { hoja: registro.hoja, fila: registro.fila, valores: registro.valoresOriginales as Prisma.InputJsonObject },
      contexto: { importacionId: id, archivoId: importacion.archivoId, actorId, opciones: importacion.opciones },
    };
  }

  propuestas(id: string, registroId: string, actorId: string) {
    return this.db.$transaction(async tx => {
      const { fila, contexto } = await this.cargar(tx, id, registroId, actorId);
      return { registroId, confirmacionHumanaRequerida: true, candidatos: await this.adaptador.proponer(fila, contexto, tx) };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
  }

  async revisar(id: string, registroId: string, entrada: unknown, actorId: string) {
    const propuesta = leerRevision(entrada);
    return this.db.$transaction(async tx => {
      const propia = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM "Importacion" WHERE id = ${id}::uuid AND "autorId" = ${actorId}
          AND fuente = ${this.adaptador.fuente} FOR UPDATE`;
      if (!propia.length) throw new NotFoundException({ codigo: 'IMPORTACION_NO_ENCONTRADA' });
      await tx.$queryRaw`SELECT id FROM "RegistroImportacion" WHERE id = ${registroId}::uuid AND "importacionId" = ${id}::uuid FOR UPDATE`;
      const { registro, fila, contexto } = await this.cargar(tx, id, registroId, actorId);
      const original = this.adaptador.leerFila(fila, contexto);
      if (!original || original.elementoId) throw new ConflictException({ codigo: 'FILA_VERIFICACION_NO_APTA_PARA_VINCULO' });
      if (original.serie && propuesta.serie && original.serie !== propuesta.serie) {
        throw new ConflictException({ codigo: 'SERIE_CONTRADICE_ORIGINAL' });
      }
      const serieConfirmada = original.serie || propuesta.serie;
      if (normalizarPlaca(original.placa) && !serieConfirmada) {
        throw new ConflictException({ codigo: 'SERIE_REQUERIDA_PARA_DESAMBIGUAR_PLACA' });
      }
      if (!await bloquearElemento(tx, propuesta.elementoId)) throw new NotFoundException({ codigo: 'ELEMENTO_NO_ENCONTRADO' });
      const elemento = await tx.elemento.findUniqueOrThrow({ where: { id: propuesta.elementoId }, select: { placaNormalizada: true } });
      const anterior = registro.valoresNormalizados as Prisma.JsonObject;
      const evaluada = await this.adaptador.evaluar(fila, contexto, tx, {
        elementoId: propuesta.elementoId, placaAlRevisar: elemento.placaNormalizada,
        serieConfirmada, justificacion: propuesta.justificacion, revisadoPor: actorId,
      });
      if (evaluada.clasificacion !== 'LISTA') {
        throw new ConflictException({ codigo: 'VINCULO_VERIFICACION_NO_VALIDO', motivos: evaluada.motivos });
      }
      if (registro.clasificacion === 'LISTA' && isDeepStrictEqual(anterior, evaluada.valoresNormalizados)) return registro;
      const valores = evaluada.valoresNormalizados;
      const camposDia = ['diaEfectivo', 'ubicacionObservadaId', 'revisorHistorico', 'estadoAdministrativo', 'estadoOperativo',
        'estadoObsolescencia', 'estadoUbicacion', 'estadoResponsabilidad', 'observacion'];
      const camposDuplicado = valores.precisionFecha === 'DIA' ? camposDia : ['fechaAntecedente'];
      if (await tx.registroImportacion.findFirst({
        where: {
          id: { not: registroId }, importacionId: id, decision: { not: 'OMITIR' },
          AND: [
            { valoresNormalizados: { path: ['elementoId'], equals: propuesta.elementoId } },
            ...camposDuplicado.map(campo => ({
              valoresNormalizados: { path: [campo], equals: valores[campo] === null ? Prisma.JsonNull : valores[campo] },
            })),
          ],
        }, select: { id: true },
      })) throw new ConflictException({ codigo: 'VERIFICACION_REPETIDA_EN_IMPORTACION' });
      const actualizado = await tx.registroImportacion.update({
        where: { id: registroId },
        data: { ...evaluada, decision: 'PENDIENTE', decididoPor: null, decididoEn: null, errorCodigo: null },
      });
      await this.audit.registrar({
        actorId, accion: 'UPDATE', entidad: 'RegistroImportacion', entidadId: registroId, fuente: 'REVISION_VERIFICACION_HISTORICA',
        valoresAntes: anterior, valoresDespues: evaluada.valoresNormalizados,
      }, tx);
      return actualizado;
    });
  }
}
