import { BadRequestException, ConflictException, Injectable, OnModuleInit } from '@nestjs/common';
import type { Prisma, RegistroImportacion } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { AdaptadoresImportacionService } from '../../../platform/importaciones/adaptadores-importacion.service';
import type { AdaptadorImportacion, ContextoImportacion, FilaFuente, ValidacionFila } from '../../../platform/importaciones/importaciones.contract';
import { bloquearElemento } from '../domain/bloquear-elemento';
import { normalizarPlaca } from '../domain/normalizar-placa';
import { validarVinculoHistorico, type PistasIdentidadHistorica, type VinculoImportacionHistorica } from '../migracion/identidad-importacion-historica';
import { parsearCrearMantenimiento } from './mantenimientos.dto';
import { MantenimientosService } from './mantenimientos.service';

type Campo = 'elementoId' | 'placa' | 'realizadoEn' | 'tipo' | 'descripcion' | 'responsable' | 'resultado' |
  'nombre' | 'marca' | 'modelo' | 'serie' | 'codigoInterno' | 'ubicacionId';
interface HojaMantenimiento { nombre: string; filaEncabezado: number; columnas: Partial<Record<Campo, string>> }
interface OpcionesMantenimiento { hojas: HojaMantenimiento[] }
const uuid = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const camposIdentidad = ['nombre', 'marca', 'modelo', 'serie', 'codigoInterno', 'ubicacionId'] as const;
const campos: Campo[] = ['elementoId', 'placa', 'realizadoEn', 'tipo', 'descripcion', 'responsable', 'resultado', ...camposIdentidad];

/** Fuente histórica: registra acontecimientos, nunca cambia el estado operativo actual. */
@Injectable()
export class ImportacionMantenimientosService implements AdaptadorImportacion, OnModuleInit {
  readonly fuente = 'MANTENIMIENTO';
  readonly version = '1';

  constructor(private readonly prisma: PrismaService, private readonly registro: AdaptadoresImportacionService,
    private readonly mantenimientos: MantenimientosService) {}

  onModuleInit(): void { this.registro.registrar(this); }

  private opciones(valor: Prisma.JsonValue): OpcionesMantenimiento {
    const invalido = () => new BadRequestException({ codigo: 'MAPEO_MANTENIMIENTOS_INVALIDO' });
    if (!valor || typeof valor !== 'object' || Array.isArray(valor)) throw invalido();
    const opciones = valor as unknown as OpcionesMantenimiento;
    if (!Array.isArray(opciones.hojas) || opciones.hojas.length < 1 || opciones.hojas.length > 20) throw invalido();
    for (const hoja of opciones.hojas) {
      if (!hoja || typeof hoja.nombre !== 'string' || !hoja.nombre.trim() ||
        !Number.isSafeInteger(hoja.filaEncabezado) || hoja.filaEncabezado < 1 ||
        !hoja.columnas || typeof hoja.columnas !== 'object' || Array.isArray(hoja.columnas)) throw invalido();
      const columnas = Object.values(hoja.columnas);
      if (!hoja.columnas.elementoId && !hoja.columnas.placa && !camposIdentidad.some(c => hoja.columnas[c])) throw invalido();
      if (['realizadoEn', 'tipo', 'descripcion', 'responsable'].some((campo) => !hoja.columnas[campo as Campo]) ||
        Object.keys(hoja.columnas).some((campo) => !campos.includes(campo as Campo)) ||
        columnas.some((columna) => typeof columna !== 'string' || !/^[A-Z]{1,2}$/.test(columna)) ||
        new Set(columnas).size !== columnas.length) throw invalido();
    }
    if (new Set(opciones.hojas.map((hoja) => hoja.nombre)).size !== opciones.hojas.length) throw invalido();
    return opciones;
  }

  async validarOpciones(valor: Prisma.JsonValue): Promise<void> { this.opciones(valor); }

  private leerFila(fila: FilaFuente, contexto: ContextoImportacion) {
    const hoja = this.opciones(contexto.opciones).hojas.find((item) => item.nombre === fila.hoja);
    if (!hoja || fila.fila <= hoja.filaEncabezado) return { valores: null,
      motivos: [hoja ? 'ENCABEZADO_O_FILA_PREVIA' : 'HOJA_SIN_MAPEO'] };
    const valores: Record<string, string> = {};
    const motivos: string[] = [];
    for (const campo of campos) {
      const columna = hoja.columnas[campo];
      if (!columna) continue;
      const valor = fila.valores[columna];
      if (valor !== undefined && typeof valor !== 'string') motivos.push(`TIPO_CELDA_INVALIDO:${campo}`);
      valores[campo] = typeof valor === 'string' ? valor.trim() : '';
      if (valores[campo].startsWith('=')) motivos.push(`FORMULA_REQUIERE_REVISION:${campo}`);
    }
    return { valores, motivos };
  }

  pistas(fila: FilaFuente, contexto: ContextoImportacion): PistasIdentidadHistorica | null {
    const { valores, motivos } = this.leerFila(fila, contexto);
    if (!valores || motivos.length || valores.elementoId || (valores.ubicacionId && !uuid.test(valores.ubicacionId))) return null;
    return { ...valores, placa: normalizarPlaca(valores.placa) };
  }

  validar(fila: FilaFuente, contexto: ContextoImportacion): Promise<ValidacionFila> {
    return this.evaluarFila(fila, contexto, this.prisma);
  }

  async evaluarFila(fila: FilaFuente, contexto: ContextoImportacion, tx: Prisma.TransactionClient,
    vinculo?: VinculoImportacionHistorica): Promise<ValidacionFila> {
    const { valores, motivos } = this.leerFila(fila, contexto);
    if (!valores) return { clasificacion: 'NO_RECONOCIDA', motivos, valoresNormalizados: {} };
    const placa = normalizarPlaca(valores.placa);
    if (!valores.elementoId && !placa && !vinculo) motivos.push('IDENTIDAD_EXACTA_REQUERIDA');
    if (valores.elementoId && !uuid.test(valores.elementoId)) motivos.push('ELEMENTO_ID_INVALIDO');
    if (valores.ubicacionId && !uuid.test(valores.ubicacionId)) motivos.push('UBICACION_ID_INVALIDA');
    let comando;
    try { comando = parsearCrearMantenimiento({ ...valores, actorId: contexto.actorId }); }
    catch { motivos.push('DATOS_MANTENIMIENTO_INVALIDOS'); }
    if (motivos.length || !comando) return { clasificacion: 'INCOMPLETA', motivos, valoresNormalizados: valores };
    // Si se proporcionan ambas identidades, deben señalar al mismo elemento vigente.
    const conflicto = vinculo ? await validarVinculoHistorico(tx, { ...valores, placa }, vinculo) : null;
    if (conflicto || (vinculo && valores.elementoId)) {
      return { clasificacion: 'EN_CONFLICTO', motivos: [conflicto ?? 'IDENTIDAD_EXACTA_REQUERIDA'], valoresNormalizados: valores };
    }
    const candidatos = vinculo ? [{ id: vinculo.elementoId, placaNormalizada: vinculo.placaAlRevisar }] : await tx.elemento.findMany({
      where: { vigenteHasta: null, estadoAdministrativo: 'VIGENTE',
        OR: [...(valores.elementoId ? [{ id: valores.elementoId }] : []), ...(placa ? [{ placaNormalizada: placa }] : [])] },
      select: { id: true, placaNormalizada: true }, take: 2,
    });
    const candidato = candidatos[0];
    const placaRepetida = !vinculo && !valores.elementoId && placa && candidatos.length === 1 &&
      await tx.elemento.findFirst({ where: { placaNormalizada: placa, id: { not: candidato.id } }, select: { id: true } });
    if (placaRepetida || candidatos.length !== 1 || (valores.elementoId && candidato?.id !== valores.elementoId.toLowerCase()) ||
      (placa && candidato?.placaNormalizada !== placa)) {
      return { clasificacion: 'EN_CONFLICTO', motivos: [candidatos.length ? 'IDENTIDAD_AMBIGUA_O_DISCORDANTE' : 'ELEMENTO_VIGENTE_NO_ENCONTRADO'], valoresNormalizados: valores };
    }
    return { clasificacion: 'LISTA', motivos: [], valoresNormalizados: {
      elementoId: candidato.id, placaNormalizada: placa, tipo: comando.tipo, descripcion: comando.descripcion,
      responsable: comando.responsable, realizadoEn: comando.realizadoEn.toISOString(),
      ...(comando.resultado === undefined ? {} : { resultado: comando.resultado }),
      ...(vinculo ? { revisionVinculo: { ...vinculo } } : {}),
    } };
  }

  async consolidar(registro: RegistroImportacion, contexto: ContextoImportacion, tx: Prisma.TransactionClient): Promise<Prisma.InputJsonObject> {
    if (registro.importacionId !== contexto.importacionId || registro.clasificacion !== 'LISTA' ||
      registro.decision !== 'CONFIRMAR' || registro.decididoPor !== contexto.actorId) {
      throw new ConflictException({ codigo: 'REGISTRO_NO_CONFIRMADO_POR_ACTOR' });
    }
    // El motor bloquea RegistroImportacion y omite los consolidados antes de invocar el adaptador.
    if (registro.consolidadoEn) return registro.resultado as Prisma.InputJsonObject;
    this.opciones(contexto.opciones);
    const valores = registro.valoresNormalizados as Record<string, unknown>;
    const elementoId = valores.elementoId;
    if (typeof elementoId !== 'string' || !uuid.test(elementoId)) throw new ConflictException({ codigo: 'IDENTIDAD_EXACTA_REQUERIDA' });
    await bloquearElemento(tx, elementoId);
    const actual = await this.evaluarFila({
      hoja: registro.hoja, fila: registro.fila, valores: registro.valoresOriginales as Prisma.InputJsonObject,
    }, contexto, tx, valores.revisionVinculo as VinculoImportacionHistorica | undefined);
    if (actual.clasificacion !== 'LISTA' || actual.valoresNormalizados.elementoId !== elementoId) {
      throw new ConflictException({ codigo: 'IDENTIDAD_CAMBIO_DESDE_PREPROCESAMIENTO', motivos: actual.motivos });
    }
    const elemento = await tx.elemento.findUnique({ where: { id: elementoId }, select: { placaNormalizada: true } });
    if (!elemento || (valores.placaNormalizada && elemento.placaNormalizada !== valores.placaNormalizada)) {
      throw new ConflictException({ codigo: 'IDENTIDAD_CAMBIO_DESDE_PREPROCESAMIENTO' });
    }
    // Selección explícita: ningún dato del XLSX puede introducir una transición ni suplantar al actor.
    const vigente = actual.valoresNormalizados;
    const comando = parsearCrearMantenimiento({ tipo: vigente.tipo, descripcion: vigente.descripcion,
      responsable: vigente.responsable, resultado: vigente.resultado, realizadoEn: vigente.realizadoEn, actorId: contexto.actorId });
    const creado = await this.mantenimientos.crearEnTransaccion(elementoId, comando, tx);
    return { mantenimientoId: creado.id, elementoId, registroId: registro.id, archivoId: contexto.archivoId,
      hoja: registro.hoja, fila: registro.fila, versionAdaptador: this.version,
      ...(valores.revisionVinculo ? { revisionVinculo: valores.revisionVinculo as Prisma.InputJsonObject } : {}) };
  }
}
