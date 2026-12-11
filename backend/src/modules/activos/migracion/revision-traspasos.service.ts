import { conflictosAplicacionHistorica, consultarHechosTemporales, diagnosticarFechaSolicitud } from './diagnostico-temporal-solicitud';
import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, TipoArchivo } from '@prisma/client';
import { isISO8601 } from 'class-validator';
import type { UsuarioCosmos } from '../../../platform/auth/auth.contract';
import { StorageService } from '../../../platform/storage/storage.service';
import { PrismaService } from '../../../prisma/prisma.service';
import { AuditService } from '../../../platform/audit/audit.service';
import { bloquearElemento } from '../domain/bloquear-elemento';
import { correspondenciaSolicitudVigente, datosDeIdentidad, seleccionDatosTecnicos, serieDistinguePlaca } from '../domain/identidad-tecnica-elemento';

const uuid = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v);
function cuerpo(v: unknown, campos: string[]): Record<string, unknown> {
  if (!v || typeof v !== 'object' || Array.isArray(v) || Object.keys(v).some(k => !campos.includes(k))) throw new BadRequestException({ codigo: 'REVISION_SOLICITUD_INVALIDA' });
  const r = v as Record<string, unknown>;
  if (typeof r.justificacion !== 'string' || r.justificacion.trim().length < 10 || r.justificacion.length > 2000) throw new BadRequestException({ codigo: 'JUSTIFICACION_REQUERIDA' });
  return r;
}
const metadatosSoporte = {
  id: true, tipo: true, nombreOriginal: true, sha256: true, mime: true,
} satisfies Prisma.ArchivoAlmacenadoSelect;
const incluirArchivos = {
  soporte: { select: metadatosSoporte },
  conceptoTecnico: { select: metadatosSoporte },
} satisfies Prisma.RevisionSoporteSolicitudHistoricaInclude;

@Injectable()
export class RevisionTraspasosService {
  protected readonly fuente: string = 'SOLICITUD_TRASPASO_HISTORICA';
  protected readonly tipoSoporte: TipoArchivo = TipoArchivo.TRASPASO;

  constructor(
    private readonly db: PrismaService,
    private readonly audit: AuditService,
    private readonly storage: StorageService,
  ) {}

  async revisarSoporte(id: string, entrada: unknown, usuario: UsuarioCosmos) {
    if (!usuario.administrador) throw new ForbiddenException({ codigo: 'ADMINISTRACION_GLOBAL_REQUERIDA' });
    const v = cuerpo(entrada, ['soporteId', 'conceptoTecnicoId', 'fechaEfectiva', 'justificacion', 'confirmarRevisionDocumental']);
    if (v.confirmarRevisionDocumental !== true || !uuid(v.soporteId) ||
        (v.conceptoTecnicoId !== undefined && (this.tipoSoporte !== TipoArchivo.BAJA || !uuid(v.conceptoTecnicoId)))) {
      throw new BadRequestException({ codigo: 'REVISION_SOPORTE_INVALIDA' });
    }
    const fecha = v.fechaEfectiva;
    if (typeof fecha !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(fecha) ||
        !isISO8601(fecha, { strict: true, strictSeparator: true })) {
      throw new BadRequestException({ codigo: 'FECHA_EFECTIVA_INVALIDA' });
    }
    const fechaEfectiva = new Date(fecha);
    if (!Number.isFinite(fechaEfectiva.getTime()) || fechaEfectiva.getTime() > Date.now()) {
      throw new BadRequestException({ codigo: 'FECHA_EFECTIVA_INVALIDA' });
    }
    const soporteId = v.soporteId.toLowerCase();
    const conceptoTecnicoId = typeof v.conceptoTecnicoId === 'string' ? v.conceptoTecnicoId.toLowerCase() : null;
    const justificacion = (v.justificacion as string).trim();
    const solicitud = await this.propia(this.db, id, usuario.id);
    if (solicitud.estado !== 'PREPROCESADA') throw new ConflictException({ codigo: 'SOLICITUD_NO_REVISABLE' });

    // Storage comprueba acceso e integridad de los bytes antes de bloquear la solicitud.
    const soporte = await this.leerSoporte(soporteId, this.tipoSoporte, usuario);
    const concepto = conceptoTecnicoId ? await this.leerSoporte(conceptoTecnicoId, TipoArchivo.EVIDENCIA, usuario) : null;

    return this.db.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM "Importacion" WHERE id = ${id}::uuid FOR UPDATE`;
      const actual = await this.propia(tx, id, usuario.id);
      if (actual.estado !== 'PREPROCESADA') throw new ConflictException({ codigo: 'SOLICITUD_NO_REVISABLE' });
      const original = await tx.archivoAlmacenado.findUnique({ where: { id: actual.archivoId }, select: { sha256: true } });
      if (!original || soporte.sha256 === original.sha256 || concepto?.sha256 === original.sha256 ||
          concepto?.sha256 === soporte.sha256) throw new ConflictException({ codigo: 'SOPORTES_DOCUMENTALES_NO_DISTINTOS' });

      for (const archivo of concepto ? [soporte, concepto] : [soporte]) {
        const presente = await tx.$queryRaw<{ id: string }[]>`
          SELECT id FROM "ArchivoAlmacenado"
          WHERE id = ${archivo.id}::uuid AND "autorId" = ${usuario.id}
            AND tipo = ${archivo.tipo}::"TipoArchivo" AND sha256 = ${archivo.sha256}
          FOR SHARE`;
        if (presente.length !== 1) throw new ConflictException({ codigo: 'SOPORTE_CAMBIO_DESDE_LECTURA' });
      }

      const anterior = await tx.revisionSoporteSolicitudHistorica.findUnique({ where: { importacionId: id }, include: incluirArchivos });
      if (anterior?.soporteId === soporteId && anterior.conceptoTecnicoId === conceptoTecnicoId &&
          anterior.fechaEfectiva.getTime() === fechaEfectiva.getTime() && anterior.justificacion === justificacion &&
          anterior.confirmadoPor === usuario.id) return anterior;

      const datos = { soporteId, conceptoTecnicoId, fechaEfectiva, justificacion, confirmadoPor: usuario.id, confirmadoEn: new Date() };
      const revision = await tx.revisionSoporteSolicitudHistorica.upsert({
        where: { importacionId: id }, create: { importacionId: id, ...datos }, update: datos, include: incluirArchivos,
      });
      await this.audit.registrar({
        actorId: usuario.id, accion: 'CONFIRM', entidad: 'Importacion', entidadId: id, fuente: this.fuente,
        valoresAntes: anterior ?? undefined, valoresDespues: revision,
      }, tx);
      return revision;
    });
  }

  private async leerSoporte(id: string, tipo: TipoArchivo, usuario: UsuarioCosmos) {
    const { archivo } = await this.storage.leer(id, usuario.id, usuario);
    if (archivo.autorId !== usuario.id || archivo.tipo !== tipo) {
      throw new BadRequestException({ codigo: 'ARCHIVO_SOPORTE_INVALIDO' });
    }
    return archivo;
  }
  private async propia(tx: Prisma.TransactionClient, id: string, actor: string) {
    const i = await tx.importacion.findFirst({
      where: { id, autorId: actor, fuente: this.fuente },
      include: { revisionSoporte: { include: incluirArchivos } },
    });
    if (!i) throw new NotFoundException({ codigo: 'SOLICITUD_NO_ENCONTRADA' });
    return i;
  }
  async propuestas(id: string, registroId: string, actorId: string) {
    return this.db.$transaction(async tx => {
      await this.propia(tx,id,actorId);
      const fila=await tx.registroImportacion.findFirst({where:{id:registroId,importacionId:id}});
      if(!fila)throw new NotFoundException({codigo:'REGISTRO_NO_ENCONTRADO'});
      const v=fila.valoresNormalizados as Prisma.JsonObject;
      if (typeof v.placaNormalizada === 'string') {
        const candidatos = await tx.elemento.findMany({
          where: { placaNormalizada: v.placaNormalizada },
          select: { id: true, nombre: true, placa: true, estadoAdministrativo: true, ...seleccionDatosTecnicos },
          orderBy: [{ nombre: 'asc' }, { id: 'asc' }], take: 50,
        });
        if (candidatos.length < 2) throw new ConflictException({ codigo: 'USAR_CORRESPONDENCIA_EXACTA_POR_PLACA' });
        return { registroId, confirmacionHumanaRequerida: true, limiteExploracion: 50, criterios: { placa: v.placaNormalizada },
          candidatos: candidatos.map(e => ({ id: e.id, nombre: e.nombre, placa: e.placa, estadoAdministrativo: e.estadoAdministrativo,
            serie: datosDeIdentidad(e).serie ?? null })) };
      }
      const original=fila.valoresOriginales as Prisma.JsonObject;
      const texto=typeof original.descripcion==='string'?original.descripcion:typeof original.nombre==='string'?original.nombre:'';
      const tokens=[...new Set(texto.toLocaleLowerCase('es').match(/[\p{L}\d]{3,}/gu)??[])].slice(0,5);
      const candidatos=tokens.length?await tx.elemento.findMany({where:{OR:tokens.map(t=>({nombre:{contains:t,mode:'insensitive' as const}}))},select:{id:true,nombre:true,placa:true,ubicacionActualId:true,estadoAdministrativo:true},orderBy:[{nombre:'asc'},{id:'asc'}],take:50}):[];
      return {registroId,confirmacionHumanaRequerida:true,limiteExploracion:50,criterios:{descripcionOriginal:texto,tokens},candidatos:candidatos.map(e=>({...e,coincidenciasTexto:tokens.filter(t=>e.nombre.toLocaleLowerCase('es').includes(t)).length})).sort((a,b)=>b.coincidenciasTexto-a.coincidenciasTexto||a.id.localeCompare(b.id)).slice(0,10)};
    },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead});
  }
  async revisarBien(id: string, registroId: string, entrada: unknown, actorId: string) {
    const v = cuerpo(entrada, ['elementoId', 'justificacion', 'serie']);
    if (!uuid(v.elementoId)) throw new BadRequestException({ codigo: 'ELEMENTO_ID_INVALIDO' });
    if (v.serie !== undefined && (typeof v.serie !== 'string' || !v.serie.trim() || v.serie.length > 200)) {
      throw new BadRequestException({ codigo: 'SERIE_INVALIDA' });
    }
    const serie = typeof v.serie === 'string' ? v.serie.trim() : null;
    const elementoId = v.elementoId.toLowerCase();
    return this.db.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM "Importacion" WHERE id = ${id}::uuid FOR UPDATE`;
      const i = await this.propia(tx, id, actorId);
      if (i.estado !== 'PREPROCESADA') throw new ConflictException({ codigo: 'SOLICITUD_NO_REVISABLE' });
      await tx.$queryRaw`SELECT id FROM "RegistroImportacion" WHERE id = ${registroId}::uuid FOR UPDATE`;
      const r = await tx.registroImportacion.findFirst({ where: { id: registroId, importacionId: id } });
      if (!r) throw new NotFoundException({ codigo: 'REGISTRO_NO_ENCONTRADO' });
      if (r.consolidadoEn) throw new ConflictException({ codigo: 'REGISTRO_YA_CONSOLIDADO' });
      await bloquearElemento(tx, elementoId);
      const e = await tx.elemento.findUnique({ where: { id: elementoId }, select: { id: true, placaNormalizada: true, ...seleccionDatosTecnicos } });
      const anteriores = r.valoresNormalizados as Prisma.JsonObject;
      if (anteriores.cantidad !== undefined && anteriores.cantidad !== 1) {
        throw new ConflictException({ codigo: 'CANTIDAD_REQUIERE_REVISION' });
      }
      if (!e || (anteriores.placaNormalizada && e.placaNormalizada !== anteriores.placaNormalizada)) throw new ConflictException({ codigo: 'CORRESPONDENCIA_DISCORDANTE' });
      if (serie && datosDeIdentidad(e).serie !== serie) throw new ConflictException({ codigo: 'SERIE_DISCORDANTE' });
      if (e.placaNormalizada && anteriores.placaNormalizada &&
          (serie ? !await serieDistinguePlaca(tx, e.id, e.placaNormalizada, serie) :
            (await tx.elemento.findMany({ where: { placaNormalizada: e.placaNormalizada }, select: { id: true }, take: 2 })).length > 1)) {
        throw new ConflictException({ codigo: 'SERIE_REQUERIDA_PARA_DESAMBIGUAR_PLACA' });
      }
      if (await tx.registroImportacion.findFirst({ where: { importacionId: id, id: { not: registroId }, valoresNormalizados: { path: ['elementoId'], equals: elementoId } }, select: { id: true } })) throw new ConflictException({ codigo: 'ELEMENTO_REPETIDO_EN_SOLICITUD' });
      const revision = { elementoId, placaAlRevisar: e.placaNormalizada, ...(serie ? { serie } : {}), justificacion: (v.justificacion as string).trim(), actorId };
      const anteriorRevision = anteriores.revisionVinculo as Prisma.JsonObject | undefined;
      if (anteriorRevision && anteriorRevision.elementoId === elementoId && anteriorRevision.justificacion === revision.justificacion && anteriorRevision.actorId === actorId && anteriorRevision.placaAlRevisar === e.placaNormalizada && anteriorRevision.serie === revision.serie) return r;
      const actual = await tx.registroImportacion.update({ where: { id: registroId }, data: { valoresNormalizados: { ...anteriores, elementoId, revisionVinculo: { ...revision, revisadoEn: new Date().toISOString() } }, clasificacion: 'LISTA', motivos: ['IDENTIDAD_REVISADA_NO_APLICACION'], decision: 'PENDIENTE', decididoPor: null, decididoEn: null, errorCodigo: null } });
      await this.audit.registrar({ actorId, accion: 'CONFIRM', entidad: 'RegistroImportacion', entidadId: registroId, fuente: this.fuente, valoresAntes: { elementoId: anteriores.elementoId }, valoresDespues: revision }, tx);
      return actual;
    });
  }
  async revisarResponsables(id: string, entrada: unknown, actorId: string) {
    const v = cuerpo(entrada, ['profesorEntregaId', 'profesorRecibeId', 'justificacion']);
    if (!uuid(v.profesorEntregaId) || !uuid(v.profesorRecibeId) || v.profesorEntregaId.toLowerCase() === v.profesorRecibeId.toLowerCase()) throw new BadRequestException({ codigo: 'RESPONSABLES_INVALIDOS' });
    const entrega = v.profesorEntregaId.toLowerCase(); const recibe = v.profesorRecibeId.toLowerCase();
    return this.db.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM "Importacion" WHERE id = ${id}::uuid FOR UPDATE`;
      const i = await this.propia(tx, id, actorId);
      if (i.estado !== 'PREPROCESADA' || await tx.registroImportacion.count({ where: { importacionId: id, consolidadoEn: { not: null } } })) throw new ConflictException({ codigo: 'SOLICITUD_NO_REVISABLE' });
      const profesores = await tx.profesorResponsable.findMany({ where: { id: { in: [entrega, recibe] } }, select: { id: true, nombre: true } });
      if (profesores.length !== 2) throw new NotFoundException({ codigo: 'PROFESOR_NO_ENCONTRADO' });
      const opciones = i.opciones as Prisma.JsonObject;
      const revision = { profesorEntregaId: entrega, profesorRecibeId: recibe, justificacion: (v.justificacion as string).trim(), actorId };
      const anterior = opciones.revisionResponsables as Prisma.JsonObject | undefined;
      if (anterior && Object.entries(revision).every(([k,val]) => anterior[k] === val)) return i;
      const actual = await tx.importacion.update({ where: { id }, data: { opciones: { ...opciones, revisionResponsables: { ...revision, revisadoEn: new Date().toISOString() } } } });
      await tx.registroImportacion.updateMany({ where: { importacionId: id, consolidadoEn: null }, data: { decision: 'PENDIENTE', decididoPor: null, decididoEn: null } });
      await this.audit.registrar({ actorId, accion: 'CONFIRM', entidad: 'Importacion', entidadId: id, fuente: this.fuente, valoresAntes: { revisionResponsables: anterior }, valoresDespues: { ...revision, profesores } }, tx);
      return actual;
    });
  }
  async preparacion(id: string, actorId: string) {
    return this.db.$transaction(async tx => {
      const i = await this.propia(tx, id, actorId);
      const filas = await tx.registroImportacion.findMany({ where: { importacionId: id }, orderBy: [{ hoja: 'asc' }, { fila: 'asc' }], select: { id: true, valoresNormalizados: true, clasificacion: true, decision: true, consolidadoEn: true, errorCodigo: true } });
      const ids = filas.flatMap(f => { const v = f.valoresNormalizados as Prisma.JsonObject; return typeof v.elementoId === 'string' ? [v.elementoId] : []; });
      const placas = filas.flatMap(f => { const v = f.valoresNormalizados as Prisma.JsonObject; return typeof v.placaNormalizada === 'string' ? [v.placaNormalizada] : []; });
      const elementos = await tx.elemento.findMany({ where: { OR: [{ id: { in: ids } }, { placaNormalizada: { in: placas } }] }, select: { id: true, placaNormalizada: true, estadoAdministrativo: true, ubicacionActualId: true, ...seleccionDatosTecnicos } });
      const opciones = i.opciones as Prisma.JsonObject; const revision = opciones.revisionResponsables as Prisma.JsonObject | undefined;
      const profesores = revision ? await tx.profesorResponsable.findMany({ where: { id: { in: [revision.profesorEntregaId as string, revision.profesorRecibeId as string] } }, select: { id: true, nombre: true } }) : [];
      const bienes = filas.map(f => {
        const v = f.valoresNormalizados as Prisma.JsonObject; const e = elementos.find(e => e.id === v.elementoId);
        const revisada = v.revisionVinculo as Prisma.JsonObject | undefined;
        return { ...f, estadoAdministrativoActual: e?.estadoAdministrativo ?? null, correspondenciaVigente: !!e &&
          correspondenciaSolicitudVigente(e, v.placaNormalizada, revisada, elementos) };
      });
      const fecha = i.revisionSoporte?.fechaEfectiva;
      const vinculados = [...new Set(bienes.flatMap(bien => {
        const elementoId = (bien.valoresNormalizados as Prisma.JsonObject).elementoId;
        return bien.correspondenciaVigente && typeof elementoId === 'string' ? [elementoId] : [];
      }))];
      const hechos = fecha && vinculados.length ? await consultarHechosTemporales(tx, vinculados, fecha) : null;
      const profesorEntregaId = typeof revision?.profesorEntregaId === 'string' ? revision.profesorEntregaId : undefined;
      const diagnosticos = bienes.map(bien => {
        const elementoId = (bien.valoresNormalizados as Prisma.JsonObject).elementoId;
        const historial = bien.correspondenciaVigente && typeof elementoId === 'string' ? hechos?.get(elementoId) : undefined;
        return {
          ...bien,
          diagnosticoTemporal: fecha && historial ? diagnosticarFechaSolicitud(historial, fecha, this.tipoSoporte, profesorEntregaId) : null,
          conflictosAplicacion: fecha && historial ? conflictosAplicacionHistorica(historial, fecha, this.tipoSoporte, profesorEntregaId) : [],
        };
      });
      const operacionAplicada = i.estado === 'PUBLICADA' && opciones.operacionAplicada === true;
      const bienesListos = bienes.length > 0 && bienes.every(f =>
        f.correspondenciaVigente && f.clasificacion === 'LISTA' && f.decision === 'CONFIRMAR' && f.consolidadoEn && !f.errorCodigo,
      ) && new Set(ids).size === ids.length;
      const faltantesOrigen = Array.isArray(opciones.faltantes) ? opciones.faltantes : [];
      const faltantes = operacionAplicada ? [] : [
        ...(faltantesOrigen.includes('TABLA_REQUIERE_REVISION') || faltantesOrigen.includes('TABLA_BIENES_NO_RECONOCIDA') ? ['TABLA_ORIGINAL_REQUIERE_REVISION'] : []),
        ...(i.revisionSoporte ? [] : [this.tipoSoporte === TipoArchivo.BAJA ? 'EVIDENCIA_ENTREGA_Y_VISTO_BUENO' : 'EVIDENCIA_FIRMADA_VERIFICADA', 'FECHA_EFECTIVA_CONFIRMADA']),
        ...(this.tipoSoporte === TipoArchivo.TRASPASO && profesores.length !== 2 ? ['RESPONSABLES_VERIFICADOS'] : []),
        ...(this.tipoSoporte === TipoArchivo.BAJA && !i.revisionSoporte?.conceptoTecnicoId ? ['CONCEPTO_TECNICO_ADJUNTO'] : []),
        ...(bienesListos ? [] : ['BIENES_POR_RESOLVER']),
      ];
      const requiereRevision = !operacionAplicada && diagnosticos.some(bien => bien.conflictosAplicacion.length > 0);
      return {
        solicitudId: id, fechaSolicitudOriginal: opciones.fechaSolicitudOriginal ?? null,
        personasLiterales: opciones.personasLiterales, revisionResponsables: revision ?? null,
        revisionSoporte: i.revisionSoporte ?? null, profesores, bienes: diagnosticos, faltantes, requiereRevision,
        operacionAplicada, operacionId: operacionAplicada ? id : null,
        aplicacionPermitida: i.estado === 'PREPROCESADA' && !faltantes.length && !requiereRevision,
      };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
  }
}
