import { BadRequestException, ConflictException, Injectable, OnModuleInit } from '@nestjs/common';
import { Prisma, type RegistroImportacion } from '@prisma/client';
import { isISO8601 } from 'class-validator';
import { isDeepStrictEqual } from 'node:util';
import { PrismaService } from '../../../prisma/prisma.service';
import { AdaptadoresImportacionService } from '../../../platform/importaciones/adaptadores-importacion.service';
import type { AdaptadorImportacion, ContextoImportacion, FilaFuente, ValidacionFila } from '../../../platform/importaciones/importaciones.contract';
import { extraerMapeada, filaNoMapeada, hojasMapeadas, prepararMapeadas } from '../../../platform/importaciones/mapeo-xlsx';
import { bloquearElemento } from '../domain/bloquear-elemento';
import { datosDeIdentidad, filtroTecnico, seleccionDatosTecnicos, serieDistinguePlaca } from '../domain/identidad-tecnica-elemento';
import { normalizarPlaca } from '../domain/normalizar-placa';
import { parsearCreateVerificacionDto } from '../verificaciones/dto/create-verificacion.dto';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const fechaConZona = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/;
const diaISO = /^\d{4}-\d{2}-\d{2}$/;
const horaLocal = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?$/;
const fechaBogota = new Intl.DateTimeFormat('en', {
  timeZone: 'America/Bogota', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
});

function fechaLocalBogota(texto: string) {
  const base = new Date(texto + 'Z');
  if (!Number.isFinite(base.getTime())) return null;
  const partes = Object.fromEntries(fechaBogota.formatToParts(base).map(p => [p.type, p.value]));
  const local = `${partes.year}-${partes.month}-${partes.day}T${partes.hour}:${partes.minute}:${partes.second}`;
  const sinMilisegundos = Math.floor(base.getTime() / 1000) * 1000;
  const fecha = new Date(base.getTime() - (Date.parse(local + 'Z') - sinMilisegundos));
  const verificado = Object.fromEntries(fechaBogota.formatToParts(fecha).map(p => [p.type, p.value]));
  const esperado = `${verificado.year}-${verificado.month}-${verificado.day}T${verificado.hour}:${verificado.minute}:${verificado.second}`;
  return esperado === texto.slice(0, 19) ? fecha : null;
}

function interpretarFecha(texto: string) {
  if (!isISO8601(texto, { strict: true, strictSeparator: true })) return null;
  if (fechaConZona.test(texto)) return { fecha: new Date(texto), dia: null, hasta: null };
  if (horaLocal.test(texto)) {
    const fecha = fechaLocalBogota(texto.length === 16 ? texto + ':00' : texto);
    return fecha ? { fecha, dia: null, hasta: null } : null;
  }
  if (!diaISO.test(texto)) return null;
  const fecha = fechaLocalBogota(texto + 'T00:00:00');
  const siguiente = new Date(Date.parse(texto) + 86_400_000).toISOString().slice(0, 10);
  const hasta = fechaLocalBogota(siguiente + 'T00:00:00');
  return fecha && hasta ? { fecha, dia: texto, hasta } : null;
}

function diaEnBogota(fecha: Date): string {
  const partes = Object.fromEntries(fechaBogota.formatToParts(fecha).map(p => [p.type, p.value]));
  return `${partes.year}-${partes.month}-${partes.day}`;
}
const obligatorios = [
  'ubicacionObservadaId', 'fechaAntecedente', 'revisorHistorico', 'estadoAdministrativo',
  'estadoOperativo', 'estadoObsolescencia', 'estadoUbicacion', 'estadoResponsabilidad',
];
const camposIdentidad = ['nombre', 'descripcion', 'marca', 'serie', 'codigoInterno'] as const;
const campos = ['elementoId', 'placa', 'observacion', ...camposIdentidad, ...obligatorios];
const seleccionElemento = {
  id: true, nombre: true, placa: true, placaNormalizada: true, ubicacionActualId: true,
  vigenteDesde: true, vigenteHasta: true, ...seleccionDatosTecnicos,
} satisfies Prisma.ElementoSelect;

export interface VinculoVerificacionHistorica {
  elementoId: string;
  placaAlRevisar: string | null;
  serieConfirmada: string | null;
  justificacion: string;
  revisadoPor: string;
}

@Injectable()
export class ImportacionVerificacionesHistoricasService implements AdaptadorImportacion, OnModuleInit {
  readonly fuente = 'VERIFICACION_HISTORICA';
  readonly version = '1';

  constructor(private readonly db: PrismaService, private readonly adaptadores: AdaptadoresImportacionService) {}

  onModuleInit(): void { this.adaptadores.registrar(this); }

  private hojas(opciones: Prisma.JsonValue) {
    const hojas = hojasMapeadas(opciones, campos, obligatorios);
    if (hojas.some(h => !h.columnas.elementoId && !h.columnas.placa && !camposIdentidad.some(c => h.columnas[c]))) {
      throw new BadRequestException({ codigo: 'MAPEO_SIN_IDENTIDAD_DE_ELEMENTO' });
    }
    return hojas;
  }

  async validarOpciones(opciones: Prisma.JsonValue) { this.hojas(opciones); }

  async validar(fila: FilaFuente, contexto: ContextoImportacion): Promise<ValidacionFila> {
    return this.evaluar(fila, contexto, this.db);
  }

  preparar(filas: readonly FilaFuente[], contexto: ContextoImportacion) {
    return prepararMapeadas(filas, fila => this.validar(fila, contexto), resultado => {
      const v = resultado.valoresNormalizados;
      if (resultado.clasificacion !== 'LISTA') return null;
      return v.precisionFecha === 'DIA'
        ? JSON.stringify(['DIA', v.elementoId, v.diaEfectivo, v.ubicacionObservadaId, v.revisorHistorico,
          v.estadoAdministrativo, v.estadoOperativo, v.estadoObsolescencia, v.estadoUbicacion,
          v.estadoResponsabilidad, v.observacion])
        : JSON.stringify([v.elementoId, v.fechaAntecedente]);
    });
  }

  leerFila(fila: FilaFuente, contexto: ContextoImportacion) {
    return extraerMapeada(fila, this.hojas(contexto.opciones));
  }

  async proponer(fila: FilaFuente, contexto: ContextoImportacion, db: Prisma.TransactionClient) {
    const v = this.leerFila(fila, contexto);
    if (!v || v.elementoId) throw new ConflictException({ codigo: 'FILA_VERIFICACION_NO_APTA_PARA_PROPUESTAS' });
    const placa = normalizarPlaca(v.placa);
    const tokens = [...new Set(`${v.nombre ?? ''} ${v.descripcion ?? ''}`.toLowerCase().match(/[\p{L}\d]{3,}/gu) ?? [])].slice(0, 8);
    const tecnicos = (['serie', 'codigoInterno', 'marca'] as const).filter(campo => v[campo]);
    const filtros = [
      ...tokens.map(t => ({ nombre: { contains: t, mode: 'insensitive' as const } })),
      ...tecnicos.map(campo => filtroTecnico(campo, v[campo])),
    ];
    const ubicacion = uuid.test(v.ubicacionObservadaId) ? v.ubicacionObservadaId.toLowerCase() : undefined;
    const fecha = interpretarFecha(v.fechaAntecedente)?.fecha;
    const enUbicacion = ubicacion && fecha ? { ubicacionId: ubicacion, vigenteDesde: { lte: fecha },
      OR: [{ vigenteHasta: null }, { vigenteHasta: { gt: fecha } }] } : undefined;
    if (!placa && !filtros.length && !enUbicacion) return [];
    const criterioSerie = v.serie ? filtroTecnico('serie', v.serie) : undefined;
    const destacados = criterioSerie ? await db.elemento.findMany({
      where: placa ? { placaNormalizada: placa, AND: criterioSerie } : criterioSerie,
      select: seleccionElemento, orderBy: { id: 'asc' }, take: 10,
    }) : [];
    const candidatos = await db.elemento.findMany({
      where: placa ? { placaNormalizada: placa } : {
        OR: filtros.length ? filtros : [{ asignacionesUbicacion: { some: enUbicacion } }],
      },
      select: seleccionElemento, orderBy: [{ nombre: 'asc' }, { id: 'asc' }], take: 50,
    });
    const posibles = [...new Map([...destacados, ...candidatos].map(e => [e.id, e])).values()];
    const ubicados = enUbicacion && posibles.length ? await db.asignacionUbicacion.findMany({
      where: { ...enUbicacion, elementoId: { in: posibles.map(e => e.id) } },
      select: { elementoId: true }, distinct: ['elementoId'],
    }) : [];
    const ubicadosEnFecha = new Set(ubicados.map(e => e.elementoId));
    return posibles.map(e => {
      const datos = datosDeIdentidad(e);
      const coincidencias = [
        ...tecnicos.filter(campo => datos[campo] === v[campo]),
        ...(tokens.some(t => e.nombre.toLowerCase().includes(t)) ? ['nombre'] : []),
        ...(ubicadosEnFecha.has(e.id) ? ['ubicacionHistorica'] : []),
      ];
      return { id: e.id, nombre: e.nombre, placa: e.placa, serie: typeof datos.serie === 'string' ? datos.serie : null,
        ubicacionActualId: e.ubicacionActualId, vigenteDesde: e.vigenteDesde, vigenteHasta: e.vigenteHasta, coincidencias };
    }).filter(e => placa || e.coincidencias.length)
      .sort((a, b) => Number(b.coincidencias.includes('serie')) - Number(a.coincidencias.includes('serie')) ||
        b.coincidencias.length - a.coincidencias.length || a.id.localeCompare(b.id)).slice(0, 10);
  }

  async evaluar(fila: FilaFuente, contexto: ContextoImportacion, db: Prisma.TransactionClient,
    vinculo?: VinculoVerificacionHistorica): Promise<ValidacionFila> {
    let v: Record<string, string> | null;
    try {
      v = this.leerFila(fila, contexto);
    } catch (error) {
      if (!(error instanceof BadRequestException)) throw error;
      return { clasificacion: 'INCOMPLETA', motivos: ['CELDA_INVALIDA_O_FORMULA'], valoresNormalizados: {} };
    }
    if (!v) return filaNoMapeada();
    const placa = normalizarPlaca(v.placa);
    if ((!v.elementoId && !placa && !vinculo) || (v.elementoId && !uuid.test(v.elementoId))) {
      return { clasificacion: 'INCOMPLETA', motivos: ['IDENTIDAD_EXACTA_REQUERIDA'], valoresNormalizados: v };
    }
    const interpretada = interpretarFecha(v.fechaAntecedente);
    if (!interpretada || !Number.isFinite(interpretada.fecha.getTime()) || interpretada.fecha.getTime() > Date.now() ||
        !uuid.test(v.ubicacionObservadaId) || !v.revisorHistorico || v.revisorHistorico.length > 200 ||
        (v.observacion?.length ?? 0) > 2000) {
      return { clasificacion: 'INCOMPLETA', motivos: ['FECHA_UBICACION_REVISOR_O_OBSERVACION_INVALIDOS'], valoresNormalizados: v };
    }
    const { fecha, dia, hasta } = interpretada;
    const { fechaAntecedente, revisorHistorico, ...observaciones } = v;
    let dto;
    try {
      dto = parsearCreateVerificacionDto({ ...observaciones, actorId: contexto.actorId });
    } catch (error) {
      if (!(error instanceof BadRequestException)) throw error;
      return { clasificacion: 'INCOMPLETA', motivos: ['ESTADOS_DE_VERIFICACION_INVALIDOS'], valoresNormalizados: v };
    }

    const elementoId = v.elementoId?.toLowerCase();
    const candidatos = await db.elemento.findMany({
      where: vinculo ? { id: vinculo.elementoId } : placa ? { placaNormalizada: placa } : { id: elementoId },
      select: seleccionElemento, take: 2,
    });
    const [elemento] = candidatos;
    if (candidatos.length !== 1 || (elementoId && elemento.id !== elementoId)) {
      return { clasificacion: 'EN_CONFLICTO', motivos: ['IDENTIDAD_AUSENTE_AMBIGUA_O_DISCORDANTE'], valoresNormalizados: v };
    }
    const serie = datosDeIdentidad(elemento).serie;
    if ((v.serie && serie !== v.serie) || (vinculo && ((placa && (placa !== elemento.placaNormalizada || !vinculo.serieConfirmada)) ||
        vinculo.placaAlRevisar !== elemento.placaNormalizada ||
        (vinculo.serieConfirmada && serie !== vinculo.serieConfirmada)))) {
      return { clasificacion: 'EN_CONFLICTO', motivos: ['VINCULO_INCOMPATIBLE_CON_PLACA_O_SERIE'], valoresNormalizados: v };
    }
    if (vinculo?.serieConfirmada && placa && !await serieDistinguePlaca(db, elemento.id, placa, vinculo.serieConfirmada)) {
      return { clasificacion: 'EN_CONFLICTO', motivos: ['SERIE_NO_DISTINGUE_PLACA_REPETIDA'], valoresNormalizados: v };
    }
    const ubicacion = await db.ubicacion.findUnique({
      where: { id: dto.ubicacionObservadaId.toLowerCase() }, select: { id: true, vigenteDesde: true, vigenteHasta: true },
    });
    if (!ubicacion) return { clasificacion: 'EN_CONFLICTO', motivos: ['UBICACION_OBSERVADA_NO_ENCONTRADA'], valoresNormalizados: v };
    const fueraDeVigencia = (periodo: { vigenteDesde: Date; vigenteHasta: Date | null }) =>
      fecha < periodo.vigenteDesde ||
      (periodo.vigenteHasta !== null && (hasta ? hasta > periodo.vigenteHasta : fecha >= periodo.vigenteHasta));
    if (fueraDeVigencia(elemento) || fueraDeVigencia(ubicacion)) {
      return {
        clasificacion: 'EN_CONFLICTO', motivos: ['FECHA_FUERA_DE_VIGENCIA_REGISTRADA'],
        valoresNormalizados: {
          ...v,
          vigenciaElemento: { id: elemento.id, desde: elemento.vigenteDesde.toISOString(), hasta: elemento.vigenteHasta?.toISOString() ?? null },
          vigenciaUbicacion: { id: ubicacion.id, desde: ubicacion.vigenteDesde.toISOString(), hasta: ubicacion.vigenteHasta?.toISOString() ?? null },
        },
      };
    }
    return {
      clasificacion: 'LISTA', motivos: [],
      valoresNormalizados: {
        elementoId: elemento.id, placaNormalizada: placa, ubicacionObservadaId: ubicacion.id,
        fechaAntecedente: fecha.toISOString(), fechaOriginal: fechaAntecedente, revisorHistorico,
        ...(dia ? { precisionFecha: 'DIA', diaEfectivo: dia } : {}),
        estadoAdministrativo: dto.estadoAdministrativo, estadoOperativo: dto.estadoOperativo,
        estadoObsolescencia: dto.estadoObsolescencia, estadoUbicacion: dto.estadoUbicacion,
        estadoResponsabilidad: dto.estadoResponsabilidad, observacion: dto.observacion ?? null,
        ...(vinculo ? { revisionVinculo: { ...vinculo } } : {}),
      },
    };
  }

  async consolidar(registro: RegistroImportacion, contexto: ContextoImportacion, tx: Prisma.TransactionClient): Promise<Prisma.InputJsonObject> {
    if (registro.importacionId !== contexto.importacionId || registro.clasificacion !== 'LISTA' ||
        registro.decision !== 'CONFIRMAR' || registro.decididoPor !== contexto.actorId) {
      throw new ConflictException({ codigo: 'REGISTRO_NO_CONFIRMADO_POR_ACTOR' });
    }
    if (registro.consolidadoEn) return registro.resultado as Prisma.InputJsonObject;

    const previo = registro.valoresNormalizados as Prisma.JsonObject;
    if (typeof previo.elementoId !== 'string' || !uuid.test(previo.elementoId) ||
        typeof previo.ubicacionObservadaId !== 'string' || !uuid.test(previo.ubicacionObservadaId)) {
      throw new ConflictException({ codigo: 'IDENTIDAD_HISTORICA_INVALIDA' });
    }
    if (!await bloquearElemento(tx, previo.elementoId)) {
      throw new ConflictException({ codigo: 'ELEMENTO_HISTORICO_NO_ENCONTRADO' });
    }
    const ubicaciones = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM "Ubicacion" WHERE id = ${previo.ubicacionObservadaId}::uuid FOR SHARE`;
    if (!ubicaciones.length) throw new ConflictException({ codigo: 'UBICACION_OBSERVADA_NO_ENCONTRADA' });
    const actual = await this.evaluar({
      hoja: registro.hoja, fila: registro.fila, valores: registro.valoresOriginales as Prisma.InputJsonObject,
    }, contexto, tx, previo.revisionVinculo as unknown as VinculoVerificacionHistorica | undefined);
    if (actual.clasificacion !== 'LISTA' || !isDeepStrictEqual(actual.valoresNormalizados, previo)) {
      throw new ConflictException({ codigo: 'VERIFICACION_HISTORICA_CAMBIO_DESDE_REVISION' });
    }
    const v = actual.valoresNormalizados;
    const fecha = new Date(v.fechaAntecedente as string);
    const { estadoOperativo, estadoObsolescencia, estadoAdministrativo, estadoUbicacion, estadoResponsabilidad, observacion } =
      parsearCreateVerificacionDto({
        ubicacionObservadaId: v.ubicacionObservadaId, estadoAdministrativo: v.estadoAdministrativo,
        estadoOperativo: v.estadoOperativo, estadoObsolescencia: v.estadoObsolescencia,
        estadoUbicacion: v.estadoUbicacion, estadoResponsabilidad: v.estadoResponsabilidad,
        actorId: contexto.actorId, observacion: v.observacion ?? undefined,
      });
    const elemento = await tx.elemento.findUniqueOrThrow({ where: { id: previo.elementoId } });
    const posterior = await tx.verificacion.findFirst({
      where: { elementoId: elemento.id, verificadaEn: { gte: fecha } },
      orderBy: [{ verificadaEn: 'desc' }, { id: 'asc' }], select: { id: true, verificadaEn: true },
    });
    // Un antecedente con precisión de día se guarda al inicio del día local como referencia técnica.
    const diaLocal = diaEnBogota(fecha);
    const inicioDia = fechaLocalBogota(diaLocal + 'T00:00:00');
    const verificacionesAlInicio = inicioDia && inicioDia < fecha ? await tx.verificacion.findMany({
      where: { elementoId: elemento.id, verificadaEn: inicioDia }, select: { id: true },
    }) : [];
    const antecedenteMismoDia = verificacionesAlInicio.length ? await tx.registroImportacion.findFirst({
      where: {
        id: { in: verificacionesAlInicio.map(e => e.id) }, consolidadoEn: { not: null },
        resultado: { path: ['diaEfectivo'], equals: diaLocal },
      },
      orderBy: [{ consolidadoEn: 'asc' }, { id: 'asc' }], select: { id: true },
    }) : null;
    const estadoPosterior = await tx.estadoHistoricoElemento.findFirst({
      where: { elementoId: elemento.id, registradoEn: { gte: fecha }, fuente: { in: ['EDICION_MANUAL', 'MANTENIMIENTO', 'VERIFICACION'] } },
      orderBy: [{ registradoEn: 'desc' }, { id: 'asc' }], select: { id: true, fuente: true, fuenteId: true, registradoEn: true },
    });
    const mantenimientoPosterior = await tx.mantenimiento.findFirst({
      where: { elementoId: elemento.id, realizadoEn: { gte: fecha }, estadoOperativoResultante: { not: null } },
      orderBy: [{ realizadoEn: 'desc' }, { id: 'asc' }], select: { id: true, realizadoEn: true },
    });
    const aplicaEstado = !posterior && !antecedenteMismoDia && !estadoPosterior && !mantenimientoPosterior && !elemento.vigenteHasta &&
      elemento.estadoAdministrativo === 'VIGENTE' && estadoAdministrativo === elemento.estadoAdministrativo;
    const verificacion = await tx.verificacion.create({
      data: {
        id: registro.id, elementoId: elemento.id, ubicacionObservadaId: previo.ubicacionObservadaId,
        verificadaEn: fecha, actorId: contexto.actorId, observacion,
        estadoOperativo, estadoObsolescencia, estadoAdministrativo, estadoUbicacion, estadoResponsabilidad,
      },
      select: { id: true },
    });
    if (aplicaEstado) {
      await tx.elemento.update({
        where: { id: elemento.id }, data: {
          estadoOperativo, estadoObsolescencia,
          estadosHistoricos: { create: {
            estadoAdministrativo: elemento.estadoAdministrativo, estadoUbicacion: elemento.estadoUbicacion,
            estadoResponsabilidad: elemento.estadoResponsabilidad, estadoOperativo, estadoObsolescencia,
            fuente: this.fuente, fuenteId: verificacion.id, actorId: contexto.actorId,
          } },
        },
      });
    }
    return {
      ...v, tipo: 'VERIFICACION_HISTORICA', estado: 'INCORPORADA_AL_HISTORIAL', verificacionId: verificacion.id,
      operacionAplicada: true, afectaEstadoVigente: aplicaEstado, importacionId: contexto.importacionId,
      registroId: registro.id, archivoId: contexto.archivoId, hoja: registro.hoja, fila: registro.fila,
      versionAdaptador: this.version, importadoPor: contexto.actorId,
      precedente: posterior ? { fuente: 'VERIFICACION', id: posterior.id, fecha: posterior.verificadaEn.toISOString() } : null,
      antecedenteMismoDiaId: antecedenteMismoDia?.id ?? null,
      estadoPosterior: estadoPosterior ? { ...estadoPosterior, registradoEn: estadoPosterior.registradoEn.toISOString() } : null,
      mantenimientoPosterior: mantenimientoPosterior ? { id: mantenimientoPosterior.id, fecha: mantenimientoPosterior.realizadoEn.toISOString() } : null,
      estadoAntes: { administrativo: elemento.estadoAdministrativo, operativo: elemento.estadoOperativo, obsolescencia: elemento.estadoObsolescencia },
    };
  }
}
