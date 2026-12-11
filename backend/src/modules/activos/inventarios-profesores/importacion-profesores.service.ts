import { BadRequestException, ConflictException, Injectable, NotFoundException, OnModuleInit } from '@nestjs/common';
import { Prisma, type RegistroImportacion, type Trabajo } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { AdaptadoresImportacionService } from '../../../platform/importaciones/adaptadores-importacion.service';
import type { AdaptadorImportacion, ContextoImportacion, FilaFuente, ValidacionFila } from '../../../platform/importaciones/importaciones.contract';
import { ImportacionesService } from '../../../platform/importaciones/importaciones.service';
import { JobsService } from '../../../platform/jobs/jobs.service';
import { JobsWorker } from '../../../platform/jobs/jobs.worker';
import { normalizarPlaca } from '../domain/normalizar-placa';
import { InventariosProfesoresService } from './inventarios-profesores.service';

interface HojaProfesor { nombre: string; filaEncabezado: number; columnas: { placa: string; descripcion: string } }
interface OpcionesProfesor { profesorResponsableId: string; fechaFuente: string; hojas: HojaProfesor[] }

@Injectable()
export class ImportacionProfesoresService implements AdaptadorImportacion, OnModuleInit {
  readonly fuente = 'INVENTARIO_PROFESOR';
  readonly version = '1';
  constructor(private readonly prisma: PrismaService, private readonly registro: AdaptadoresImportacionService,
    private readonly importaciones: ImportacionesService, private readonly inventarios: InventariosProfesoresService,
    private readonly jobs: JobsService, private readonly worker: JobsWorker) {}

  onModuleInit(): void {
    this.registro.registrar(this);
    this.worker.registrar('IMPORTACION_PROFESOR_PUBLICAR', (trabajo) => this.publicarTrabajo(trabajo));
  }

  private opciones(valor: Prisma.JsonValue): OpcionesProfesor {
    if (!valor || typeof valor !== 'object' || Array.isArray(valor)) throw new BadRequestException({ codigo: 'OPCIONES_PROFESOR_INVALIDAS' });
    const opciones = valor as unknown as OpcionesProfesor;
    if (typeof opciones.profesorResponsableId !== 'string' || !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(opciones.profesorResponsableId) ||
      typeof opciones.fechaFuente !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(opciones.fechaFuente) ||
      !Number.isFinite(new Date(opciones.fechaFuente).getTime()) || new Date(opciones.fechaFuente).toISOString().slice(0, 10) !== opciones.fechaFuente ||
      !Array.isArray(opciones.hojas) || opciones.hojas.length < 1 || opciones.hojas.length > 20) {
      throw new BadRequestException({ codigo: 'OPCIONES_PROFESOR_INVALIDAS' });
    }
    for (const hoja of opciones.hojas) {
      if (!hoja || typeof hoja.nombre !== 'string' || !hoja.nombre.trim() || !Number.isSafeInteger(hoja.filaEncabezado) || hoja.filaEncabezado < 1 ||
        !hoja.columnas || !/^[A-Z]{1,2}$/.test(hoja.columnas.placa) || !/^[A-Z]{1,2}$/.test(hoja.columnas.descripcion) || hoja.columnas.placa === hoja.columnas.descripcion) {
        throw new BadRequestException({ codigo: 'MAPEO_HOJA_INVALIDO' });
      }
    }
    if (new Set(opciones.hojas.map((hoja) => hoja.nombre)).size !== opciones.hojas.length) throw new BadRequestException({ codigo: 'MAPEO_HOJA_DUPLICADO' });
    return opciones;
  }

  async validarOpciones(valor: Prisma.JsonValue): Promise<void> {
    const opciones = this.opciones(valor);
    const profesor = await this.prisma.profesorResponsable.findUnique({ where: { id: opciones.profesorResponsableId }, select: { id: true } });
    if (!profesor) throw new NotFoundException({ codigo: 'PROFESOR_NO_ENCONTRADO' });
  }

  async validar(fila: FilaFuente, contexto: ContextoImportacion): Promise<ValidacionFila> {
    const opciones = this.opciones(contexto.opciones);
    const hoja = opciones.hojas.find((item) => item.nombre === fila.hoja);
    if (!hoja || fila.fila <= hoja.filaEncabezado) return { clasificacion: 'NO_RECONOCIDA', motivos: [hoja ? 'ENCABEZADO_O_FILA_PREVIA' : 'HOJA_SIN_MAPEO'], valoresNormalizados: {} };
    const valorPlaca = fila.valores[hoja.columnas.placa];
    const valorDescripcion = fila.valores[hoja.columnas.descripcion];
    const placa = typeof valorPlaca === 'string' ? valorPlaca : '';
    const descripcionLiteral = typeof valorDescripcion === 'string' ? valorDescripcion : '';
    const placaNormalizada = normalizarPlaca(placa);
    const motivos: string[] = [];
    if (!placaNormalizada) motivos.push('PLACA_PENDIENTE_IDENTIDAD_NO_CONFIRMADA');
    if (!descripcionLiteral.trim()) motivos.push('DESCRIPCION_PENDIENTE');
    if (placa.startsWith('=') || descripcionLiteral.startsWith('=')) motivos.push('FORMULA_REQUIERE_REVISION');
    return { clasificacion: motivos.length ? 'INCOMPLETA' : 'LISTA', motivos,
      valoresNormalizados: { placa, placaNormalizada, descripcionLiteral, reglaPrecedencia: 'BORRADOR_SIN_CAMBIO_DE_RESPONSABILIDAD' } };
  }

  async preparar(filas: readonly FilaFuente[], contexto: ContextoImportacion): Promise<ReadonlyMap<string, ValidacionFila>> {
    await this.validarOpciones(contexto.opciones);
    const resultados = new Map<string, ValidacionFila>();
    const placas = new Map<string, ValidacionFila[]>();
    for (const fila of filas) {
      const validacion = await this.validar(fila, contexto);
      resultados.set(JSON.stringify([fila.hoja, fila.fila]), validacion);
      const placa = validacion.valoresNormalizados.placaNormalizada;
      if (typeof placa === 'string' && placa) placas.set(placa, [...(placas.get(placa) ?? []), validacion]);
    }
    for (const coincidencias of placas.values()) if (coincidencias.length > 1) for (const validacion of coincidencias) {
      validacion.clasificacion = 'DUPLICADA';
      validacion.motivos.push('PLACA_REPETIDA_EN_ARCHIVO');
    }
    return resultados;
  }

  async consolidar(_registro: RegistroImportacion, contexto: ContextoImportacion, tx: Prisma.TransactionClient): Promise<Prisma.InputJsonObject> {
    this.opciones(contexto.opciones);
    const borrador = await tx.borradorInventarioProfesor.upsert({ where: { importacionId: contexto.importacionId }, update: {}, create: { importacionId: contexto.importacionId } });
    if (borrador.publicadoEn) throw new ConflictException({ codigo: 'BORRADOR_YA_PUBLICADO' });
    return { borradorId: borrador.id, estado: 'BORRADOR', regla: 'PUBLICACION_COMPLETA_EXPLICITA' };
  }

  async detalle(id: string, actorId: string) {
    const importacion = await this.importaciones.propia(id, actorId);
    if (importacion.fuente !== this.fuente) throw new BadRequestException({ codigo: 'FUENTE_NO_ES_INVENTARIO_PROFESOR' });
    const borrador = await this.prisma.borradorInventarioProfesor.findUnique({ where: { importacionId: id } });
    return { importacionId: id, estado: borrador?.publicadoEn ? 'PUBLICADO' : 'BORRADOR',
      inventarioPublicadoId: borrador?.inventarioPublicadoId ?? null, publicadoEn: borrador?.publicadoEn ?? null };
  }

  async solicitarPublicacion(id: string, actorId: string) {
    const importacion = await this.importaciones.propia(id, actorId);
    if (importacion.fuente !== this.fuente) throw new BadRequestException({ codigo: 'FUENTE_NO_ES_INVENTARIO_PROFESOR' });
    await this.prisma.$transaction(async (tx) => {
      const borrador = await tx.borradorInventarioProfesor.findUnique({ where: { importacionId: id } });
      if (!borrador?.publicadoEn) await this.importaciones.loteParaPublicar(id, actorId, tx);
    });
    const trabajo = await this.jobs.encolar({ tipo: 'IMPORTACION_PROFESOR_PUBLICAR', autorId: actorId, claveIdempotencia: id, parametros: { importacionId: id } });
    return { id: trabajo.id, estado: trabajo.estado, progreso: trabajo.progreso, correlationId: trabajo.correlationId };
  }

  private async publicarTrabajo(trabajo: Trabajo): Promise<void> {
    const id = (trabajo.parametros as { importacionId: string }).importacionId;
    await this.jobs.conLease(trabajo, async (tx) => {
      const publicado = await tx.borradorInventarioProfesor.findUnique({ where: { importacionId: id } });
      if (publicado?.publicadoEn) return;
      const { importacion, registros } = await this.importaciones.loteParaPublicar(id, trabajo.autorId, tx);
      if (importacion.fuente !== this.fuente || importacion.versionAdaptador !== this.version) throw new ConflictException({ codigo: 'VERSION_ADAPTADOR_DISTINTA' });
      const opciones = this.opciones(importacion.opciones);
      const creado = await this.inventarios.registrarEnTransaccion({ profesorResponsableId: opciones.profesorResponsableId,
        referenciaArchivo: importacion.archivoId, fechaFuente: new Date(opciones.fechaFuente), actorId: trabajo.autorId,
        filas: registros.map((registro, indice) => {
          const valores = registro.valoresNormalizados as { placa: string; descripcionLiteral: string };
          return { numeroFila: indice + 1, placa: valores.placa, descripcionLiteral: valores.descripcionLiteral,
            datosFuente: { importacionId: id, registroId: registro.id, hoja: registro.hoja, fila: registro.fila, valoresOriginales: registro.valoresOriginales, versionAdaptador: this.version } };
        }),
      }, tx);
      await tx.borradorInventarioProfesor.update({ where: { importacionId: id }, data: { inventarioPublicadoId: creado.id, publicadoEn: new Date() } });
      await this.importaciones.marcarPublicada(id, tx);
    });
  }
}
