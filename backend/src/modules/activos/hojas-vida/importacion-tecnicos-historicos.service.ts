import { ConflictException, Injectable, OnModuleInit } from '@nestjs/common';
import type { Prisma, RegistroImportacion } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { AdaptadoresImportacionService } from '../../../platform/importaciones/adaptadores-importacion.service';
import type {
  AdaptadorImportacion,
  ContextoImportacion,
  FilaFuente,
  ValidacionFila,
} from '../../../platform/importaciones/importaciones.contract';
import {
  extraerMapeada,
  filaNoMapeada,
  hojasMapeadas,
} from '../../../platform/importaciones/mapeo-xlsx';
import { normalizarPlaca } from '../domain/normalizar-placa';
import { bloquearElemento } from '../domain/bloquear-elemento';
import { elementoVigente, validarVinculoHistorico, type PistasIdentidadHistorica, type VinculoImportacionHistorica } from '../migracion/identidad-importacion-historica';
const campos = ['serie', 'marca', 'modelo', 'tipoUso'] as const;
const objeto = (v: unknown): Record<string, unknown> =>
  v && typeof v === 'object' && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : {};
const tiene = (v: unknown) => v !== undefined && v !== null && v !== '';
@Injectable()
export class ImportacionTecnicosHistoricosService
  implements AdaptadorImportacion, OnModuleInit
{
  readonly fuente = 'HOJA_VIDA_HISTORICA';
  readonly version = '1';
  constructor(
    private readonly prisma: PrismaService,
    private readonly adaptadores: AdaptadoresImportacionService,
  ) {}
  onModuleInit() {
    this.adaptadores.registrar(this);
  }
  private hojas(opciones: Prisma.JsonValue) {
    const origen =
      opciones && typeof opciones === 'object' && !Array.isArray(opciones)
        ? opciones.origenHistorico
        : null;
    if (
      !origen ||
      typeof origen !== 'object' ||
      Array.isArray(origen) ||
      typeof origen.nombre !== 'string' ||
      !origen.nombre.toLowerCase().endsWith('.xlsm') ||
      typeof origen.sha256 !== 'string' ||
      !/^[a-f0-9]{64}$/i.test(origen.sha256) ||
      origen.hoja !== 'Base de Datos' ||
      origen.tabla !== 'BD' ||
      typeof origen.rango !== 'string' ||
      !/^A1:AC[1-9][0-9]{0,4}$/.test(origen.rango)
    )
      throw new ConflictException({ codigo: 'PROCEDENCIA_XLSM_BD_REQUERIDA' });
    const hojas = hojasMapeadas(opciones, ['placa', ...campos], ['placa']);
    const columnas: Record<string, string> = {
      placa: 'A',
      marca: 'E',
      serie: 'F',
      modelo: 'P',
      tipoUso: 'T',
    };
    if (
      hojas.length !== 1 ||
      hojas.some(
        (h) =>
          h.nombre !== 'Base de Datos' ||
          h.filaEncabezado !== 1 ||
          Object.entries(h.columnas).some(([k, v]) => columnas[k] !== v) ||
          !campos.some((c) => h.columnas[c]),
      )
    )
      throw new ConflictException({ codigo: 'CAMPO_TECNICO_REQUERIDO' });
    return hojas;
  }
  async validarOpciones(opciones: Prisma.JsonValue) {
    this.hojas(opciones);
  }
  private async evaluar(
    placa: string | null,
    datos: Record<string, string>,
    db: Prisma.TransactionClient,
    vinculo?: VinculoImportacionHistorica,
  ): Promise<ValidacionFila> {
    const conflicto = vinculo ? await validarVinculoHistorico(db, { ...datos, placa }, vinculo) : null;
    if (conflicto) return { clasificacion: 'EN_CONFLICTO', motivos: [conflicto],
      valoresNormalizados: { placaNormalizada: placa, datosTecnicos: datos } };
    const candidatos = await db.elemento.findMany({
      where: {
        ...elementoVigente,
        ...(vinculo ? { id: vinculo.elementoId } : { placaNormalizada: placa }),
      },
      include: { hojaVida: true },
      take: 2,
    });
    const placaRepetida = !vinculo && candidatos.length === 1 && await db.elemento.findFirst({
      where: { placaNormalizada: placa, id: { not: candidatos[0].id } }, select: { id: true },
    });
    if (candidatos.length !== 1 || placaRepetida)
      return {
        clasificacion: 'EN_CONFLICTO',
        motivos: [
          candidatos.length
            ? 'IDENTIDAD_AMBIGUA'
            : 'ELEMENTO_VIGENTE_NO_ENCONTRADO',
        ],
        valoresNormalizados: { placaNormalizada: placa, datosTecnicos: datos },
      };
    const e = candidatos[0],
      base = objeto(e.hojaVida?.datosTecnicos),
      vigentes = objeto(e.datosTecnicos);
    const discrepancias: Record<string, unknown>[] = [];
    const nuevos: Record<string, string> = {};
    for (const [campo, historico] of Object.entries(datos)) {
      if (tiene(base[campo]) && base[campo] !== historico)
        discrepancias.push({
          campo,
          fuente: 'HOJA_VIDA',
          guardado: base[campo],
          historico,
        });
      if (Object.hasOwn(vigentes, campo) && vigentes[campo] !== historico)
        discrepancias.push({
          campo,
          fuente: 'CORRECCION_VIGENTE',
          guardado: vigentes[campo],
          historico,
        });
      if (!tiene(base[campo])) nuevos[campo] = historico;
    }
    const normalizados = JSON.parse(
      JSON.stringify({
        elementoId: e.id,
        placaNormalizada: placa,
        datosTecnicos: datos,
        camposNuevos: nuevos,
        discrepancias,
        ...(vinculo ? { revisionVinculo: vinculo } : {}),
        reglaPrecedencia:
          'COMPLETAR_BASE_HISTORICA_SIN_SOBRESCRIBIR_CORRECCIONES',
      }),
    ) as Prisma.InputJsonObject;
    return {
      clasificacion: discrepancias.length
        ? 'EN_CONFLICTO'
        : Object.keys(nuevos).length
          ? 'LISTA'
          : 'DUPLICADA',
      motivos: discrepancias.length
        ? ['DISCREPANCIA_TECNICA_REQUIERE_REVISION']
        : Object.keys(nuevos).length
          ? []
          : ['DATOS_HISTORICOS_YA_INCORPORADOS'],
      valoresNormalizados: normalizados,
    };
  }
  private leerFila(fila: FilaFuente, contexto: ContextoImportacion) {
    const v = extraerMapeada(fila, this.hojas(contexto.opciones));
    if (!v) return null;
    const datos = Object.fromEntries(campos.flatMap(c => v[c] ? [[c, v[c]]] : []));
    return { placa: normalizarPlaca(v.placa), datos };
  }

  pistas(fila: FilaFuente, contexto: ContextoImportacion): PistasIdentidadHistorica | null {
    const leida = this.leerFila(fila, contexto);
    return leida && { ...leida.datos, placa: leida.placa };
  }

  validar(fila: FilaFuente, contexto: ContextoImportacion): Promise<ValidacionFila> {
    return this.evaluarFila(fila, contexto, this.prisma);
  }

  async evaluarFila(
    fila: FilaFuente, contexto: ContextoImportacion, tx: Prisma.TransactionClient, vinculo?: VinculoImportacionHistorica,
  ): Promise<ValidacionFila> {
    let v;
    try {
      v = this.leerFila(fila, contexto);
    } catch {
      return {
        clasificacion: 'INCOMPLETA',
        motivos: ['CELDA_INVALIDA_O_FORMULA'],
        valoresNormalizados: {},
      };
    }
    if (!v) return filaNoMapeada();
    const { placa, datos } = v;
    if (!placa && !vinculo)
      return {
        clasificacion: 'INCOMPLETA',
        motivos: ['CODIGO_INVENTARIO_EXACTO_REQUERIDO'],
        valoresNormalizados: { placaNormalizada: placa, datosTecnicos: datos },
      };
    if (!Object.keys(datos).length)
      return {
        clasificacion: 'INCOMPLETA',
        motivos: ['SIN_DATOS_TECNICOS'],
        valoresNormalizados: { placaNormalizada: placa },
      };
    return this.evaluar(placa, datos, tx, vinculo);
  }
  async preparar(filas: readonly FilaFuente[], contexto: ContextoImportacion) {
    const r = new Map<string, ValidacionFila>(),
      grupos = new Map<string, ValidacionFila[]>();
    for (const fila of filas) {
      const v = await this.validar(fila, contexto);
      r.set(JSON.stringify([fila.hoja, fila.fila]), v);
      const clave = v.valoresNormalizados.placaNormalizada;
      if (typeof clave === 'string') {
        const grupo = grupos.get(clave) ?? [];
        grupo.push(v);
        grupos.set(clave, grupo);
      }
    }
    for (const grupo of grupos.values())
      if (grupo.length > 1)
        for (const v of grupo) {
          v.clasificacion = 'DUPLICADA';
          v.motivos.push('CODIGO_REPETIDO_EN_ARCHIVO');
        }
    return r;
  }
  async consolidar(
    registro: RegistroImportacion,
    contexto: ContextoImportacion,
    tx: Prisma.TransactionClient,
  ): Promise<Prisma.InputJsonObject> {
    if (
      registro.importacionId !== contexto.importacionId ||
      registro.clasificacion !== 'LISTA' ||
      registro.decision !== 'CONFIRMAR' ||
      registro.decididoPor !== contexto.actorId
    )
      throw new ConflictException({
        codigo: 'REGISTRO_NO_CONFIRMADO_POR_ACTOR',
      });
    if (registro.consolidadoEn)
      return registro.resultado as Prisma.InputJsonObject;
    const v = registro.valoresNormalizados as unknown as {
      elementoId: string;
      revisionVinculo?: VinculoImportacionHistorica;
    };
    await bloquearElemento(tx, v.elementoId);
    const actual = await this.evaluarFila({
      hoja: registro.hoja, fila: registro.fila, valores: registro.valoresOriginales as Prisma.InputJsonObject,
    }, contexto, tx, v.revisionVinculo);
    if (
      actual.clasificacion !== 'LISTA' ||
      actual.valoresNormalizados.elementoId !== v.elementoId
    )
      throw new ConflictException({
        codigo: 'IDENTIDAD_O_DATOS_CAMBIARON_REVISAR_FILA',
      });
    const elemento = await tx.elemento.findUniqueOrThrow({
      where: { id: v.elementoId },
      include: { hojaVida: true },
    });
    const nuevos = actual.valoresNormalizados
      .camposNuevos as Prisma.InputJsonObject;
    const datos = {
      ...objeto(elemento.hojaVida?.datosTecnicos),
      ...nuevos,
    } as Prisma.InputJsonObject;
    const hoja = await tx.hojaVida.upsert({
      where: { elementoId: v.elementoId },
      create: { elementoId: v.elementoId, datosTecnicos: datos },
      update: { datosTecnicos: datos },
    });
    return {
      hojaVidaId: hoja.id,
      elementoId: v.elementoId,
      registroId: registro.id,
      archivoId: contexto.archivoId,
      hoja: registro.hoja,
      fila: registro.fila,
      camposIncorporados: Object.keys(nuevos),
      versionAdaptador: this.version,
      ...(v.revisionVinculo ? { revisionVinculo: { ...v.revisionVinculo } } : {}),
      reglaPrecedencia:
        'COMPLETAR_BASE_HISTORICA_SIN_SOBRESCRIBIR_CORRECCIONES',
      origenHistorico:
        (contexto.opciones as Prisma.JsonObject).origenHistorico ?? null,
    };
  }
}
