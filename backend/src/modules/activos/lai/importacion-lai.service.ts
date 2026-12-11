import { BadRequestException, ConflictException, Injectable, OnModuleInit } from '@nestjs/common';
import type { Prisma, RegistroImportacion } from '@prisma/client';
import { createHash, randomUUID } from 'node:crypto';
import { PrismaService } from '../../../prisma/prisma.service';
import { AdaptadoresImportacionService } from '../../../platform/importaciones/adaptadores-importacion.service';
import type { AdaptadorImportacion, ContextoImportacion, FilaFuente, ValidacionFila } from '../../../platform/importaciones/importaciones.contract';
import { hojasMapeadas } from '../../../platform/importaciones/mapeo-xlsx';
import { StorageService } from '../../../platform/storage/storage.service';
import { AuditService } from '../../../platform/audit/audit.service';
import { bloquearElemento } from '../domain/bloquear-elemento';
import { datosDeIdentidad, seleccionDatosTecnicos, serieDistinguePlaca } from '../domain/identidad-tecnica-elemento';
import { normalizarPlaca } from '../domain/normalizar-placa';
import { UbicacionHistoricaService } from './ubicacion-historica.service';
import { COLUMNAS_LAI, esFilaLai, HOJA_LAI, inspeccionarLai, VERSION_LAI_HISTORICO } from './inspeccionar-lai-historico';
import { interpretarFechaLai } from './fecha-lai-historico';

const uuid = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const json = (v: unknown) => JSON.parse(JSON.stringify(v)) as Prisma.InputJsonObject;
type MetadataLai = Awaited<ReturnType<typeof inspeccionarLai>>['metadata'];
export interface RevisionLai {
  elementoId?: string; placaAlRevisar?: string | null; confirmarLevantamiento: true; fechaEfectiva: string; justificacion: string; actorId: string; revisadoEn: string;
  correccionFecha?: { fecha: string; justificacion: string; archivoRespaldoId: string };
}
export interface FilaLaiNormalizada {
  ubicacionId: string; placaOriginal: string; placaNormalizada: string | null; hoja: string; fila: number;
  huellaFuente: string; metadata: MetadataLai; literales: Record<string, string>; revision?: RevisionLai; fuenteDiscordante?: boolean;
  elementoId?: string; candidatos?: unknown; diagnostico?: unknown; duplicadaEnArchivo?: boolean;
}
function diaBogota(fecha: Date) {
  const partes = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(fecha);
  return ['year', 'month', 'day'].map((tipo) => partes.find((p) => p.type === tipo)!.value).join('-');
}

@Injectable()
export class ImportacionLaiService implements AdaptadorImportacion, OnModuleInit {
  readonly fuente = 'LAI_HISTORICO'; readonly version = '1';
  constructor(private readonly prisma: PrismaService, private readonly adaptadores: AdaptadoresImportacionService,
    private readonly storage: StorageService, private readonly historica: UbicacionHistoricaService, private readonly audit: AuditService) {}
  onModuleInit() { this.adaptadores.registrar(this); }

  opciones(valor: Prisma.JsonValue) {
    const o = valor as { ubicacionId?: string; archivoOriginalId?: string; versionPlantilla?: string; formatoFechaTexto?: 'DD/MM/YYYY' };
    if (!o || typeof o !== 'object' || Array.isArray(o) || !uuid.test(o.ubicacionId ?? '') || !uuid.test(o.archivoOriginalId ?? '') || o.versionPlantilla !== VERSION_LAI_HISTORICO ||
      Object.keys(o).some((k) => !['ubicacionId', 'archivoOriginalId', 'versionPlantilla', 'hojas', 'formatoFechaTexto'].includes(k)) ||
      (o.formatoFechaTexto !== undefined && o.formatoFechaTexto !== 'DD/MM/YYYY')) throw new BadRequestException({ codigo: 'MAPEO_LAI_HISTORICO_INVALIDO' });
    const hojas = hojasMapeadas(valor, Object.keys(COLUMNAS_LAI), Object.keys(COLUMNAS_LAI));
    if (hojas.length !== 1 || hojas[0].nombre !== HOJA_LAI || hojas[0].filaEncabezado !== 16 ||
      Object.entries(COLUMNAS_LAI).some(([k, v]) => hojas[0].columnas[k] !== v)) throw new BadRequestException({ codigo: 'MAPEO_LAI_HISTORICO_INVALIDO' });
    return { ubicacionId: o.ubicacionId!.toLowerCase(), archivoOriginalId: o.archivoOriginalId!.toLowerCase(), formatoFechaTexto: o.formatoFechaTexto };
  }
  async validarOpciones(valor: Prisma.JsonValue) {
    const o = this.opciones(valor);
    if (!await this.prisma.ubicacion.findFirst({ where: { id: o.ubicacionId, tipo: 'AULA', vigenteHasta: null }, select: { id: true } })) throw new BadRequestException({ codigo: 'AULA_LAI_NO_ENCONTRADA' });
  }
  private async inspeccionar(contexto: ContextoImportacion) {
    const o = this.opciones(contexto.opciones);
    const { archivo, contenido } = await this.storage.leerOriginalImportacion(o.archivoOriginalId, contexto.actorId);
    if (createHash('sha256').update(contenido).digest('hex') !== archivo.sha256) throw new ConflictException({ codigo: 'HUELLA_ORIGINAL_LAI_DISCORDANTE' });
    const { metadata, filas } = await inspeccionarLai(contenido, o.formatoFechaTexto);
    const cuentas = new Map<string, number>();
    for (const f of filas) if (f.hoja === HOJA_LAI && esFilaLai(f.fila)) {
      const p = typeof f.valores.A === 'string' ? normalizarPlaca(f.valores.A) : null;
      if (p) cuentas.set(p, (cuentas.get(p) ?? 0) + 1);
    }
    return { metadata, huellaFuente: archivo.sha256, duplicadosOriginal: new Set([...cuentas].filter(([, n]) => n > 1).map(([p]) => p)),
      filasOriginales: new Map(filas.map((f) => [JSON.stringify([f.hoja, f.fila]), f])) };
  }
  private normalizar(fila: FilaFuente, contexto: ContextoImportacion, fuente: Awaited<ReturnType<ImportacionLaiService['inspeccionar']>>): FilaLaiNormalizada | null {
    if (fila.hoja !== HOJA_LAI || !esFilaLai(fila.fila)) return null;
    const literales = Object.fromEntries(Object.entries(COLUMNAS_LAI).map(([k, col]) => [k, typeof fila.valores[col] === 'string' ? fila.valores[col] as string : '']));
    if (!Object.values(literales).some((v) => v.trim())) return null;
    const esperada = fuente.filasOriginales.get(JSON.stringify([fila.hoja, fila.fila]));
    const fuenteDiscordante = !esperada || Object.values(COLUMNAS_LAI).some((col) => (esperada.valores[col] ?? '') !== (fila.valores[col] ?? ''));
    return { metadata: fuente.metadata, huellaFuente: fuente.huellaFuente, fuenteDiscordante, duplicadaEnArchivo: fuente.duplicadosOriginal.has(normalizarPlaca(literales.placa) ?? ''), ubicacionId: this.opciones(contexto.opciones).ubicacionId,
      hoja: fila.hoja, fila: fila.fila, placaOriginal: literales.placa, placaNormalizada: normalizarPlaca(literales.placa), literales };
  }
  async evaluar(v: FilaLaiNormalizada, contexto: ContextoImportacion, db: Prisma.TransactionClient = this.prisma): Promise<ValidacionFila> {
    const motivos: string[] = [];
    if (v.fuenteDiscordante) motivos.push('DERIVADO_NO_CORRESPONDE_ORIGINAL');
    if ((!v.placaNormalizada && !v.revision?.elementoId) || v.placaOriginal.trim().startsWith('=')) motivos.push('PLACA_O_CELDA_LAI_REQUIERE_REVISION');
    if (v.duplicadaEnArchivo) motivos.push('PLACA_REPETIDA_EN_ARCHIVO');
    const fechaFuente = v.revision?.correccionFecha?.fecha ?? v.metadata.fechaFuente.fecha;
    if (!fechaFuente) motivos.push(v.metadata.fechaFuente.problema ?? 'FECHA_FUENTE_REQUERIDA');
    if (fechaFuente && fechaFuente > new Date().toISOString().slice(0, 10)) motivos.push('FECHA_FUENTE_FUTURA');
    if (!v.revision?.confirmarLevantamiento) motivos.push('CONFIRMAR_SIGNIFICADO_FECHA_Y_PRESENCIA_FISICA');
    if (v.revision && v.revision.actorId !== contexto.actorId) motivos.push('REVISION_NO_CORRESPONDE_AUTOR');
    if (!await db.ubicacion.findFirst({ where: { id: v.ubicacionId, tipo: 'AULA', vigenteHasta: null }, select: { id: true } })) motivos.push('AULA_LAI_NO_ENCONTRADA');
    const previo = await db.antecedenteLai.findUnique({ where: { huellaFuente_hoja_fila: { huellaFuente: v.huellaFuente, hoja: v.hoja, fila: v.fila } }, select: { id: true } });
    if (previo) return { clasificacion: 'DUPLICADA', motivos: ['ANTECEDENTE_LAI_YA_INCORPORADO'], valoresNormalizados: json({ ...v, antecedenteExistenteId: previo.id }) };
    const seleccion = v.revision?.elementoId;
    const encontrados = v.placaNormalizada || seleccion ? await db.elemento.findMany({
      where: seleccion ? { id: seleccion } : { placaNormalizada: v.placaNormalizada },
      take: 2, select: { id: true, nombre: true, placa: true, placaNormalizada: true, vigenteHasta: true, ...seleccionDatosTecnicos },
    }) : [];
    const candidatos = encontrados.map(({ datosTecnicos: _datosTecnicos, hojaVida: _hojaVida, ...e }) => e);
    if (seleccion && (!uuid.test(seleccion) || candidatos[0]?.placaNormalizada !== v.revision?.placaAlRevisar)) motivos.push('VINCULO_MANUAL_LAI_CAMBIO');
    if (seleccion && v.placaNormalizada) {
      const serie = v.literales.serie?.trim();
      const elemento = encontrados[0];
      if (!elemento || elemento.placaNormalizada !== v.placaNormalizada || !serie || serie.startsWith('=') ||
          datosDeIdentidad(elemento).serie !== serie || !await serieDistinguePlaca(db, elemento.id, v.placaNormalizada, serie)) {
        motivos.push('SERIE_NO_DISTINGUE_PLACA_LAI');
      }
    }
    if (candidatos.length !== 1) motivos.push(candidatos.length ? 'IDENTIDAD_HISTORICA_AMBIGUA' : 'ELEMENTO_SIN_CORRESPONDENCIA');
    let diagnostico: unknown = null;
    const fecha = v.revision ? new Date(v.revision.fechaEfectiva) : null;
    if (fecha && (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(v.revision!.fechaEfectiva) || Number.isNaN(fecha.getTime()) || !interpretarFechaLai(v.revision!.fechaEfectiva.slice(0, 10)).fecha || diaBogota(fecha) !== fechaFuente)) motivos.push('FECHA_EFECTIVA_NO_CORRESPONDE_ACTUALIZACION');
    if (v.revision?.correccionFecha) {
      const c = v.revision.correccionFecha;
      if (!interpretarFechaLai(c.fecha).fecha || !uuid.test(c.archivoRespaldoId) || !c.justificacion.trim() ||
        !await db.archivoAlmacenado.findFirst({ where: { id: c.archivoRespaldoId, tipo: { in: ['IMPORTACION', 'EVIDENCIA'] }, autorId: contexto.actorId }, select: { id: true } })) motivos.push('CORRECCION_FECHA_SIN_RESPALDO_VALIDO');
    }
    if (candidatos.length === 1 && fecha && !motivos.length) {
      diagnostico = await this.historica.evaluar(db, candidatos[0].id, v.ubicacionId, fecha);
      const d = diagnostico as Awaited<ReturnType<UbicacionHistoricaService['evaluar']>>;
      if (!d.plan.permitido) motivos.push(d.plan.motivo);
    }
    return { clasificacion: v.duplicadaEnArchivo ? 'DUPLICADA' : motivos.length ? (candidatos.length !== 1 || (diagnostico && !(diagnostico as { plan: { permitido: boolean } }).plan.permitido) ? 'EN_CONFLICTO' : 'INCOMPLETA') : 'LISTA',
      motivos, valoresNormalizados: json({ ...v, elementoId: candidatos.length === 1 ? candidatos[0].id : null, candidatos, diagnostico, advertencias: Object.entries(v.literales).filter(([k, t]) => k !== 'placa' && t.trim().startsWith('=')).map(([k]) => `FORMULA_DESCRIPTIVA_CONSERVADA:${k}`) }) };
  }
  async validar(fila: FilaFuente, contexto: ContextoImportacion) {
    const v = this.normalizar(fila, contexto, await this.inspeccionar(contexto));
    return v ? this.evaluar(v, contexto) : { clasificacion: 'NO_RECONOCIDA' as const, motivos: ['FUERA_DE_SECCIONES_LAI'], valoresNormalizados: {} };
  }
  async preparar(filas: readonly FilaFuente[], contexto: ContextoImportacion) {
    const fuente = await this.inspeccionar(contexto);
    const normalizadas = filas.map((fila) => ({ fila, valor: this.normalizar(fila, contexto, fuente) }));
    const cantidades = new Map<string, number>();
    for (const { valor } of normalizadas) if (valor?.placaNormalizada) cantidades.set(valor.placaNormalizada, (cantidades.get(valor.placaNormalizada) ?? 0) + 1);
    const r = new Map<string, ValidacionFila>();
    for (const { fila, valor } of normalizadas) {
      if (valor) valor.duplicadaEnArchivo = valor.duplicadaEnArchivo || (cantidades.get(valor.placaNormalizada ?? '') ?? 0) > 1;
      r.set(JSON.stringify([fila.hoja, fila.fila]), valor ? await this.evaluar(valor, contexto) : { clasificacion: 'NO_RECONOCIDA', motivos: ['FUERA_DE_SECCIONES_LAI'], valoresNormalizados: {} });
    }
    return r;
  }
  async consolidar(registro: RegistroImportacion, contexto: ContextoImportacion, tx: Prisma.TransactionClient): Promise<Prisma.InputJsonObject> {
    if (registro.importacionId !== contexto.importacionId || registro.clasificacion !== 'LISTA' || registro.decision !== 'CONFIRMAR' || registro.decididoPor !== contexto.actorId) throw new ConflictException({ codigo: 'REGISTRO_NO_CONFIRMADO_POR_ACTOR' });
    if (registro.consolidadoEn) return registro.resultado as Prisma.InputJsonObject;
    const v = registro.valoresNormalizados as unknown as FilaLaiNormalizada;
    if (!v.elementoId || !uuid.test(v.elementoId) || v.hoja !== registro.hoja || v.fila !== registro.fila || v.ubicacionId !== this.opciones(contexto.opciones).ubicacionId) throw new ConflictException({ codigo: 'IDENTIDAD_LAI_INVALIDA' });
    await bloquearElemento(tx, v.elementoId);
    await tx.$queryRaw`SELECT id FROM "Ubicacion" WHERE id = ${v.ubicacionId}::uuid FOR KEY SHARE`;
    const archivo = await tx.archivoAlmacenado.findFirst({ where: { id: this.opciones(contexto.opciones).archivoOriginalId, tipo: 'IMPORTACION', autorId: contexto.actorId, sha256: v.huellaFuente }, select: { id: true } });
    if (!archivo) throw new ConflictException({ codigo: 'ORIGINAL_LAI_NO_DISPONIBLE' });
    const actual = await this.evaluar(v, contexto, tx);
    if (actual.clasificacion !== 'LISTA' || actual.valoresNormalizados.elementoId !== v.elementoId) throw new ConflictException({ codigo: 'LAI_CAMBIO_DESDE_REVISION', motivos: actual.motivos });
    const id = randomUUID(); const fecha = new Date(v.revision!.fechaEfectiva);
    const resultado = await this.historica.incorporar(tx, v.elementoId, v.ubicacionId, fecha, id, contexto.actorId);
    const antecedente = await tx.antecedenteLai.create({ data: { id, registroId: registro.id, archivoId: archivo.id, elementoId: v.elementoId,
      ubicacionId: v.ubicacionId, asignacionId: resultado.asignacionId, huellaFuente: v.huellaFuente, hoja: registro.hoja, fila: registro.fila,
      versionAdaptador: this.version, fechaFuente: new Date(`${v.revision!.correccionFecha?.fecha ?? v.metadata.fechaFuente.fecha}T00:00:00.000Z`),
      fechaEfectiva: fecha, procedencia: json({ metadata: v.metadata, literales: v.literales, placaOriginal: v.placaOriginal, resultado }),
      revision: json(v.revision), respaldoId: v.revision!.correccionFecha?.archivoRespaldoId, creadoPor: contexto.actorId }, select: { id: true } });
    await this.audit.registrar({ actorId: contexto.actorId, accion: 'CONSOLIDATE', entidad: 'AntecedenteLai', entidadId: antecedente.id,
      fuente: this.fuente, valoresAntes: actual.valoresNormalizados.diagnostico, valoresDespues: { elementoId: v.elementoId, ubicacionId: v.ubicacionId, fechaEfectiva: fecha.toISOString(), ...json(resultado) } }, tx);
    return json({ antecedenteId: antecedente.id, elementoId: v.elementoId, archivoId: archivo.id, hoja: registro.hoja, fila: registro.fila, ...resultado });
  }
}
