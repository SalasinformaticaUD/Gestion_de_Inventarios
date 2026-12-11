import { datosTecnicosVigentes } from '../domain/datos-tecnicos-vigentes';
import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import {
  construirPrevisualizacionHojaVida,
  evaluarElegibilidadHojaVida,
  EvaluacionElegibilidadHojaVida,
  ResultadoPrevisualizacionHojaVida,
} from '../domain/hoja-vida';
import { EstadoOperativo, EstadoResponsabilidad } from '../domain/estados';

const relaciones = {
  hojaVida: { select: { datosTecnicos: true } },
  ubicacionActual: { select: { nombre: true } },
  asignacionesResponsable: {
    where: { vigenteHasta: null },
    orderBy: { vigenteDesde: 'desc' },
    take: 1,
    include: { profesorResponsable: { select: { id: true, nombre: true } } },
  },
  grupoElementosSimilares: {
    include: { fotografias: { orderBy: { creadaEn: 'desc' }, take: 1 } },
  },
  mantenimientos: { orderBy: { realizadoEn: 'desc' } },
} satisfies Prisma.ElementoInclude;

type ElementoConExpediente = Prisma.ElementoGetPayload<{
  include: typeof relaciones;
}>;

export interface ElementoElegibilidad {
  readonly elementoId: string;
  readonly nombre: string;
  readonly placa: string | null;
  readonly evaluacion: EvaluacionElegibilidadHojaVida;
}

export interface PrevisualizacionLoteHojasVida {
  readonly aulaId: string;
  readonly documentos: ReadonlyArray<{
    readonly elementoId: string;
    readonly documento: NonNullable<
      ResultadoPrevisualizacionHojaVida['documento']
    >;
    readonly fotografiaPendiente: boolean;
  }>;
  readonly excluidos: ReadonlyArray<{
    readonly elementoId: string;
    readonly causas: EvaluacionElegibilidadHojaVida['causas'];
  }>;
}

export interface ExpedienteHojaVida extends ResultadoPrevisualizacionHojaVida {
  readonly elementoId: string;
  readonly datosTecnicos: Readonly<Record<string, Prisma.JsonValue>>;
}

@Injectable()
export class HojasVidaService {
  constructor(private readonly prisma: PrismaService) {}

  async capturarDocumental(elementoId: string, aulasPermitidas?: ReadonlyArray<string>) {
    return this.prisma.$transaction(async tx => {
      const elemento = await tx.elemento.findUnique({ where: { id: elementoId }, include: relaciones });
      if (!elemento) throw new NotFoundException({ codigo: 'ELEMENTO_NO_ENCONTRADO' });
      if (aulasPermitidas && !aulasPermitidas.includes(elemento.ubicacionActualId ?? '')) throw new ForbiddenException({ codigo: 'AMBITO_AULA_INSUFICIENTE' });
      return { ...this.previsualizarElemento(elemento), aulaId: elemento.ubicacionActualId, fotografiaArchivoId: elemento.grupoElementosSimilares?.fotografias[0]?.archivoAlmacenadoId ?? null, datosTecnicos: datosTecnicosVigentes(elemento.hojaVida?.datosTecnicos, elemento.datosTecnicos) };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
  }
  async capturarAulaDocumental(aulaId: string, aulasPermitidas?: ReadonlyArray<string>) {
    if (aulasPermitidas && !aulasPermitidas.includes(aulaId)) throw new ForbiddenException({ codigo: 'AMBITO_AULA_INSUFICIENTE' });
    return this.prisma.$transaction(async tx => {
      if (!await tx.ubicacion.findFirst({ where: { id: aulaId, tipo: 'AULA', vigenteHasta: null }, select: { id: true } })) throw new NotFoundException({ codigo: 'AULA_NO_ENCONTRADA' });
      const elementos = await tx.elemento.findMany({ where: { ubicacionActualId: aulaId, estadoAdministrativo: 'VIGENTE', vigenteHasta: null }, include: relaciones, orderBy: { id: 'asc' }, take: 101 });
      if (elementos.length > 100) throw new BadRequestException({ codigo: 'LOTE_HOJA_VIDA_MAXIMO_100_ELEMENTOS' });
      const placas = elementos.flatMap(e => e.placaNormalizada ? [e.placaNormalizada] : []);
      const coincidencias = await tx.elemento.findMany({ where: { placaNormalizada: { in: placas }, vigenteHasta: null, estadoAdministrativo: 'VIGENTE' }, select: { placaNormalizada: true } });
      const cantidades = new Map<string, number>();
      for (const e of coincidencias) if (e.placaNormalizada) cantidades.set(e.placaNormalizada, (cantidades.get(e.placaNormalizada) ?? 0) + 1);
      return elementos.map(elemento => ({ elementoId: elemento.id, placa: elemento.placa,
        ...this.previsualizarElemento(elemento), duplicada: !!elemento.placaNormalizada && (cantidades.get(elemento.placaNormalizada) ?? 0) > 1,
        aulaId, fotografiaArchivoId: elemento.grupoElementosSimilares?.fotografias[0]?.archivoAlmacenadoId ?? null,
        datosTecnicos: datosTecnicosVigentes(elemento.hojaVida?.datosTecnicos, elemento.datosTecnicos) }));
    }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
  }

  async procedenciaDatosTecnicos(elementoId: string, aulasPermitidas?: ReadonlyArray<string>) {
    return this.prisma.$transaction(async tx => {
      const elemento = await tx.elemento.findUnique({ where: { id: elementoId }, select: { id: true, ubicacionActualId: true } });
      if (!elemento) throw new NotFoundException({ codigo: 'ELEMENTO_NO_ENCONTRADO' });
      if (aulasPermitidas && !aulasPermitidas.includes(elemento.ubicacionActualId ?? '')) throw new ForbiddenException({ codigo: 'AMBITO_AULA_INSUFICIENTE' });
      const registros = await tx.registroImportacion.findMany({ where: { consolidadoEn: { not: null }, importacion: { fuente: 'HOJA_VIDA_HISTORICA' }, resultado: { path: ['elementoId'], equals: elementoId } },
        select: { id: true, hoja: true, fila: true, consolidadoEn: true, resultado: true, valoresNormalizados: true, importacion: { select: { id: true, archivoId: true, versionAdaptador: true } } }, orderBy: [{ consolidadoEn: 'asc' }, { id: 'asc' }] });
      return { elementoId, procedencia: registros.flatMap(r => {
        const resultado = r.resultado as { camposIncorporados?: string[]; origenHistorico?: Prisma.JsonValue } | null;
        const valores = r.valoresNormalizados as { datosTecnicos?: Record<string, Prisma.JsonValue> };
        return (resultado?.camposIncorporados ?? []).map(campo => ({ campo, valorHistorico: valores.datosTecnicos?.[campo] ?? null,
          registroId: r.id, importacionId: r.importacion.id, archivoId: r.importacion.archivoId, versionAdaptador: r.importacion.versionAdaptador,
          hoja: r.hoja, fila: r.fila, consolidadoEn: r.consolidadoEn, origenHistorico: resultado?.origenHistorico ?? null }));
      }) };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
  }

  async elegibles(
    aulaId: string,
  ): Promise<ReadonlyArray<ElementoElegibilidad>> {
    return this.prisma.$transaction(
      async (tx) => {
        const aula = await tx.ubicacion.findFirst({
          where: { id: aulaId, tipo: 'AULA', vigenteHasta: null },
          select: { id: true },
        });
        if (aula === null)
          throw new NotFoundException({ codigo: 'AULA_NO_ENCONTRADA' });

        const elementos = await tx.elemento.findMany({
          where: {
            ubicacionActualId: aulaId,
            estadoAdministrativo: 'VIGENTE',
            vigenteHasta: null,
          },
          include: relaciones,
          orderBy: [{ nombre: 'asc' }, { id: 'asc' }],
        });
        return elementos.map((elemento) => ({
          elementoId: elemento.id,
          nombre: elemento.nombre,
          placa: elemento.placa,
          evaluacion: evaluarElegibilidadHojaVida(this.datos(elemento)),
        }));
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
  }

  async elemento(
    elementoId: string,
    aulasPermitidas?: ReadonlyArray<string>,
  ): Promise<ExpedienteHojaVida> {
    return this.prisma.$transaction(
      async (tx) => {
        const elemento = await tx.elemento.findUnique({
          where: { id: elementoId },
          include: relaciones,
        });
        if (elemento === null)
          throw new NotFoundException({ codigo: 'ELEMENTO_NO_ENCONTRADO' });
        if (aulasPermitidas && !aulasPermitidas.includes(elemento.ubicacionActualId ?? ''))
          throw new ForbiddenException({ codigo: 'AMBITO_AULA_INSUFICIENTE' });
        return {
          ...this.previsualizarElemento(elemento),
          elementoId: elemento.id,
          datosTecnicos: datosTecnicosVigentes(
            elemento.hojaVida?.datosTecnicos,
            elemento.datosTecnicos,
          ) as Record<string, Prisma.JsonValue>,
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
  }

  async previsualizarLote(
    aulaId: string,
  ): Promise<PrevisualizacionLoteHojasVida> {
    return this.prisma.$transaction(
      async (tx) => {
        const aula = await tx.ubicacion.findFirst({
          where: { id: aulaId, tipo: 'AULA', vigenteHasta: null },
          select: { id: true },
        });
        if (aula === null)
          throw new NotFoundException({ codigo: 'AULA_NO_ENCONTRADA' });
        const elementos = await tx.elemento.findMany({
          where: {
            ubicacionActualId: aulaId,
            estadoAdministrativo: 'VIGENTE',
            vigenteHasta: null,
          },
          include: relaciones,
          orderBy: [{ nombre: 'asc' }, { id: 'asc' }],
        });
        const documentos: PrevisualizacionLoteHojasVida['documentos'][number][] =
          [];
        const excluidos: PrevisualizacionLoteHojasVida['excluidos'][number][] =
          [];
        for (const elemento of elementos) {
          const vista = this.previsualizarElemento(elemento);
          if (vista.documento === null) {
            excluidos.push({
              elementoId: elemento.id,
              causas: vista.evaluacion.causas,
            });
          } else {
            documentos.push({
              elementoId: elemento.id,
              documento: vista.documento,
              fotografiaPendiente: vista.evaluacion.fotografiaPendiente,
            });
          }
        }
        return { aulaId, documentos, excluidos };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
  }

  private previsualizarElemento(
    elemento: ElementoConExpediente,
  ): ResultadoPrevisualizacionHojaVida {
    return construirPrevisualizacionHojaVida({
      ...this.datos(elemento),
      elementoId: elemento.id,
      nombre: elemento.nombre,
      ubicacionActual: elemento.ubicacionActual?.nombre ?? null,
      profesorResponsableNombre:
        elemento.asignacionesResponsable[0]?.profesorResponsable?.nombre ??
        null,
      mantenimientos: elemento.mantenimientos.map((mantenimiento) => ({
        mantenimientoId: mantenimiento.id,
        tipo: mantenimiento.tipo,
        descripcion: mantenimiento.descripcion,
        responsable: mantenimiento.responsable,
        resultado: mantenimiento.resultado,
        realizadoEn: mantenimiento.realizadoEn,
      })),
    });
  }

  private datos(elemento: ElementoConExpediente) {
    const asignacion = elemento.asignacionesResponsable[0];
    return {
      placa: elemento.placa,
      estadoResponsabilidad:
        elemento.estadoResponsabilidad as EstadoResponsabilidad,
      profesorResponsableId: asignacion?.profesorResponsableId ?? null,
      estadoOperativo: elemento.estadoOperativo as EstadoOperativo,
      referenciaFotografia:
        elemento.grupoElementosSimilares?.fotografias[0]
          ?.referenciaAlmacenamiento ?? null,
    };
  }
}


