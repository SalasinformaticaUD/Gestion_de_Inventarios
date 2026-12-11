import { bloquearElemento } from '../domain/bloquear-elemento';
import { datosDeIdentidad, filtroTecnico, seleccionDatosTecnicos } from '../domain/identidad-tecnica-elemento';
import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { ImportacionesService } from '../../../platform/importaciones/importaciones.service';
import { StorageService } from '../../../platform/storage/storage.service';
import { AuditService } from '../../../platform/audit/audit.service';
import { ImportacionLaiService, type FilaLaiNormalizada, type RevisionLai } from './importacion-lai.service';
import { inspeccionarLai } from './inspeccionar-lai-historico';
import type { UsuarioCosmos } from '../../../platform/auth/auth.contract';

function revision(entrada: unknown, actorId: string): RevisionLai {
  const e = entrada as RevisionLai;
  if (!e || typeof e !== 'object' || Array.isArray(e) || Object.keys(e).some((k) => !['confirmarLevantamiento', 'fechaEfectiva', 'justificacion', 'correccionFecha', 'elementoId'].includes(k)) ||
    e.confirmarLevantamiento !== true || typeof e.fechaEfectiva !== 'string' || typeof e.justificacion !== 'string' || e.justificacion.trim().length < 10 || e.justificacion.length > 2000) {
    throw new BadRequestException({ codigo: 'REVISION_LAI_INVALIDA' });
  }
  if (e.elementoId !== undefined && (typeof e.elementoId !== 'string' || !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(e.elementoId))) throw new BadRequestException({ codigo: 'ELEMENTO_ID_INVALIDO' });
  const c = e.correccionFecha;
  if (c && (typeof c !== 'object' || Array.isArray(c) || Object.keys(c).some((k) => !['fecha', 'justificacion', 'archivoRespaldoId'].includes(k)) ||
    typeof c.fecha !== 'string' || typeof c.archivoRespaldoId !== 'string' || typeof c.justificacion !== 'string' || c.justificacion.trim().length < 10 || c.justificacion.length > 2000)) throw new BadRequestException({ codigo: 'CORRECCION_FECHA_LAI_INVALIDA' });
  return { ...(e.elementoId ? { elementoId: e.elementoId.toLowerCase() } : {}), confirmarLevantamiento: true, fechaEfectiva: e.fechaEfectiva, justificacion: e.justificacion.trim(), actorId, revisadoEn: new Date().toISOString(), ...(c ? { correccionFecha: { ...c, justificacion: c.justificacion.trim() } } : {}) };
}
@Injectable()
export class RevisionLaiService {
  constructor(private readonly prisma: PrismaService, private readonly importaciones: ImportacionesService,
    private readonly adaptador: ImportacionLaiService, private readonly storage: StorageService, private readonly audit: AuditService) {}
  private async propia(id: string, actorId: string) {
    const i = await this.importaciones.propia(id, actorId);
    if (i.fuente !== this.adaptador.fuente || (i.versionAdaptador && i.versionAdaptador !== this.adaptador.version)) throw new ConflictException({ codigo: 'IMPORTACION_NO_ES_LAI_HISTORICO' });
    return i;
  }
  async normalizarArchivo(id: string, usuario: UsuarioCosmos) {
    const { archivo, contenido } = await this.storage.leer(id, usuario.id, usuario);
    if (archivo.tipo !== 'IMPORTACION' || archivo.autorId !== usuario.id || archivo.extension !== '.xlsx') throw new NotFoundException({ codigo: 'ORIGINAL_LAI_NO_DISPONIBLE' });
    return inspeccionarLai(contenido);
  }
  async previsualizar(id: string, usuario: UsuarioCosmos, pagina: number, tamano: number) {
    const actorId = usuario.id;
    const i = await this.propia(id, actorId);
    const { archivo, contenido } = await this.storage.leer(this.adaptador.opciones(i.opciones).archivoOriginalId, actorId, usuario);
    if (archivo.tipo !== 'IMPORTACION' || archivo.autorId !== actorId) throw new NotFoundException({ codigo: 'ORIGINAL_LAI_NO_DISPONIBLE' });
    const { metadata } = await inspeccionarLai(contenido, this.adaptador.opciones(i.opciones).formatoFechaTexto);
    return this.prisma.$transaction(async (tx) => {
      const where = { importacionId: id };
      const registros = await tx.registroImportacion.findMany({ where, skip: (pagina - 1) * tamano, take: tamano, orderBy: [{ hoja: 'asc' }, { fila: 'asc' }] });
      const total = await tx.registroImportacion.count({ where });
      const consolidados = await tx.registroImportacion.count({ where: { ...where, consolidadoEn: { not: null } } });
      const errores = await tx.registroImportacion.count({ where: { ...where, errorCodigo: { not: null } } });
      const contexto = { importacionId: id, archivoId: i.archivoId, actorId, opciones: i.opciones };
      const items = [];
      for (const r of registros) {
        const v = r.valoresNormalizados as unknown as FilaLaiNormalizada;
        items.push({ ...r, diagnosticoActual: !r.consolidadoEn && v.metadata ? await this.adaptador.evaluar(v, contexto, tx) : null });
      }
      return { importacionId: id, estado: i.estado, ubicacionSeleccionadaId: this.adaptador.opciones(i.opciones).ubicacionId,
        fuente: metadata, items, total, pagina, tamano, filasConsolidadas: consolidados, filasConError: errores,
        advertencia: 'El progreso del trabajo no acredita éxito de todas las filas; consulte consolidadoEn, resultado y errorCodigo.' };
    }, { isolationLevel: 'RepeatableRead' });
  }
  async propuestas(id: string, registroId: string, actorId: string) {
    await this.propia(id, actorId);
    return this.prisma.$transaction(async tx => {
      const r = await tx.registroImportacion.findFirst({ where: { id: registroId, importacionId: id } });
      if (!r) throw new NotFoundException({ codigo: 'REGISTRO_NO_ENCONTRADO' });
      const v = r.valoresNormalizados as unknown as FilaLaiNormalizada;
      if (!v.metadata || v.placaOriginal.trim().startsWith('=')) throw new ConflictException({ codigo: 'FILA_LAI_NO_APTA_PARA_PROPUESTAS' });
      if (v.placaNormalizada) {
        const serie = v.literales.serie?.trim();
        if (!serie || serie.startsWith('=')) throw new ConflictException({ codigo: 'FILA_LAI_NO_APTA_PARA_PROPUESTAS' });
        const candidatos = await tx.elemento.findMany({
          where: { placaNormalizada: v.placaNormalizada },
          select: { id: true, nombre: true, placa: true, ubicacionActualId: true, estadoAdministrativo: true, ...seleccionDatosTecnicos },
          orderBy: [{ nombre: 'asc' }, { id: 'asc' }], take: 50,
        });
        if (candidatos.length < 2) {
          throw new ConflictException({ codigo: 'FILA_LAI_NO_APTA_PARA_PROPUESTAS' });
        }
        return { registroId, confirmacionHumanaRequerida: true, limiteExploracion: 50, aulaFuente: v.ubicacionId,
          criterios: [{ campo: 'serie', valor: serie }],
          candidatos: candidatos.map(({ datosTecnicos, hojaVida, ...e }) => ({
            ...e, serie: datosDeIdentidad({ datosTecnicos, hojaVida }).serie ?? null,
          })) };
      }
      // Solo literales: nunca evaluar fórmulas de la plantilla para inventar atributos.
      const criterios = ['nombre', 'descripcion', 'marcaModelo', 'serie'].flatMap(k => {
        const t = v.literales[k]; return t && !t.trim().startsWith('=') ? [{ campo: k, valor: t }] : [];
      });
      const tokens = [...new Set(criterios.flatMap(c => c.valor.toLocaleLowerCase('es').match(/[\p{L}\d]{3,}/gu) ?? []))].slice(0, 8);
      const serie = criterios.find(c => c.campo === 'serie')?.valor.trim();
      const marcaModelo = criterios.find(c => c.campo === 'marcaModelo')?.valor.trim();
      const select = { id: true, nombre: true, placa: true, ubicacionActualId: true, estadoAdministrativo: true, ...seleccionDatosTecnicos } as const;
      const porSerie = serie ? await tx.elemento.findMany({
        where: filtroTecnico('serie', serie), select, orderBy: { id: 'asc' }, take: 50,
      }) : [];
      const filtros = [
        ...tokens.map(t => ({ nombre: { contains: t, mode: 'insensitive' as const } })),
        ...(marcaModelo ? [filtroTecnico('marca', marcaModelo), filtroTecnico('modelo', marcaModelo)] : []),
      ];
      const porAula = filtros.length ? await tx.elemento.findMany({
        where: { ubicacionActualId: v.ubicacionId, OR: filtros }, select, orderBy: [{ nombre: 'asc' }, { id: 'asc' }], take: 50,
      }) : [];
      const candidatos = [...new Map([...porSerie, ...porAula].map(e => [e.id, e])).values()]
        .map(({ datosTecnicos, hojaVida, ...e }) => {
          const datos = datosDeIdentidad({ datosTecnicos, hojaVida });
          return { ...e, coincideSerie: Boolean(serie && datos.serie === serie),
            coincideMarcaModelo: Boolean(marcaModelo && (datos.marca === marcaModelo || datos.modelo === marcaModelo)),
            coincidenciasTexto: tokens.filter(t => e.nombre.toLocaleLowerCase('es').includes(t)).length };
        }).filter(e => e.coincideSerie || e.coincideMarcaModelo || e.coincidenciasTexto)
        .sort((a, b) => Number(b.coincideSerie) - Number(a.coincideSerie) ||
          Number(b.coincideMarcaModelo) - Number(a.coincideMarcaModelo) ||
          b.coincidenciasTexto - a.coincidenciasTexto || a.id.localeCompare(b.id)).slice(0, 10);
      return { registroId, confirmacionHumanaRequerida: true, limiteExploracion: 50, criterios, aulaFuente: v.ubicacionId, candidatos };
    }, { isolationLevel: 'RepeatableRead' });
  }
  async revisar(id: string, registroId: string, entrada: unknown, actorId: string) {
    await this.propia(id, actorId); const propuesta = revision(entrada, actorId);
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Importacion" WHERE id = ${id}::uuid FOR UPDATE`;
      const i = await tx.importacion.findFirst({ where: { id, autorId: actorId, fuente: this.adaptador.fuente, versionAdaptador: this.adaptador.version } });
      if (!i || i.estado !== 'PREPROCESADA') throw new ConflictException({ codigo: 'IMPORTACION_LAI_NO_PREPROCESADA' });
      await tx.$queryRaw`SELECT id FROM "RegistroImportacion" WHERE id = ${registroId}::uuid AND "importacionId" = ${id}::uuid FOR UPDATE`;
      const r = await tx.registroImportacion.findFirst({ where: { id: registroId, importacionId: id } });
      if (!r) throw new NotFoundException({ codigo: 'REGISTRO_NO_ENCONTRADO' });
      if (r.consolidadoEn) throw new ConflictException({ codigo: 'REGISTRO_YA_CONSOLIDADO' });
      const v = r.valoresNormalizados as unknown as FilaLaiNormalizada;
      if (!v.metadata) throw new ConflictException({ codigo: 'FILA_LAI_NO_RECONOCIDA' });
      if (propuesta.elementoId) {
        if (v.placaOriginal.trim().startsWith('=')) throw new ConflictException({ codigo: 'USAR_IDENTIDAD_EXACTA_LAI' });
        await bloquearElemento(tx, propuesta.elementoId);
        const e = await tx.elemento.findUnique({ where: { id: propuesta.elementoId }, select: { id: true, placaNormalizada: true } });
        if (!e) throw new NotFoundException({ codigo: 'ELEMENTO_NO_ENCONTRADO' });
        if (v.placaNormalizada && e.placaNormalizada !== v.placaNormalizada) {
          throw new ConflictException({ codigo: 'USAR_IDENTIDAD_EXACTA_LAI' });
        }
        if (await tx.registroImportacion.findFirst({ where: { importacionId: id, id: { not: registroId }, valoresNormalizados: { path: ['elementoId'], equals: e.id } }, select: { id: true } })) throw new ConflictException({ codigo: 'ELEMENTO_REPETIDO_EN_IMPORTACION' });
        propuesta.placaAlRevisar = e.placaNormalizada;
      }
      const evaluada = await this.adaptador.evaluar({ ...v, revision: propuesta }, { importacionId: id, archivoId: i.archivoId, actorId, opciones: i.opciones }, tx);
      const actual = await tx.registroImportacion.update({ where: { id: r.id }, data: { ...evaluada, motivos: evaluada.motivos,
        decision: 'PENDIENTE', decididoPor: null, decididoEn: null, errorCodigo: null } });
      await this.audit.registrar({ actorId, accion: 'UPDATE', entidad: 'RegistroImportacion', entidadId: r.id, fuente: 'REVISION_LAI_HISTORICO',
        valoresAntes: r.valoresNormalizados, valoresDespues: evaluada.valoresNormalizados }, tx);
      return actual;
    });
  }
}
