import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { EstadoResponsabilidad } from '../domain/estados';
import {
  construirPrevisualizacionLai,
  ElementoParaLai,
  PrevisualizacionLai,
} from '../domain/previsualizar-lai';

@Injectable()
export class LaiService {
  constructor(private readonly prisma: PrismaService) {}

  async previsualizar(
    aulaId: string,
    fechaCorte: Date,
  ): Promise<PrevisualizacionLai> {
    return (await this.capturar(aulaId, fechaCorte, 1000)).previsualizacion;
  }

  /** DTO público e identidad de las filas se obtienen en una misma instantánea. */
  async capturar(aulaId: string, fechaCorte: Date, limite?: number) {
    return this.prisma.$transaction(
      async (tx) => {
        const aula = await tx.ubicacion.findFirst({
          where: { id: aulaId, tipo: 'AULA' },
          select: { id: true, nombre: true },
        });
        if (aula === null)
          throw new NotFoundException({ codigo: 'AULA_NO_ENCONTRADA' });

        const elementos = await tx.elemento.findMany({
          where: {
            vigenteDesde: { lte: fechaCorte },
            OR: [{ vigenteHasta: null }, { vigenteHasta: { gt: fechaCorte } }],
            asignacionesUbicacion: {
              some: {
                ubicacionId: aulaId,
                vigenteDesde: { lte: fechaCorte },
                OR: [
                  { vigenteHasta: null },
                  { vigenteHasta: { gt: fechaCorte } },
                ],
              },
            },
          },
          include: {
            asignacionesUbicacion: {
              where: {
                ubicacionId: aulaId,
                vigenteDesde: { lte: fechaCorte },
                OR: [
                  { vigenteHasta: null },
                  { vigenteHasta: { gt: fechaCorte } },
                ],
              },
              select: {
                ubicacionId: true,
                vigenteDesde: true,
                vigenteHasta: true,
              },
            },
            asignacionesResponsable: {
              where: {
                vigenteDesde: { lte: fechaCorte },
                OR: [
                  { vigenteHasta: null },
                  { vigenteHasta: { gt: fechaCorte } },
                ],
              },
              orderBy: { vigenteDesde: 'desc' },
              take: 1,
              include: {
                profesorResponsable: { select: { id: true, nombre: true } },
              },
            },
          },
          take: limite ? limite + 1 : undefined,
          orderBy: [{ nombre: 'asc' }, { id: 'asc' }],
        });

        if (limite && elementos.length > limite) throw new BadRequestException({ codigo: 'LAI_MAXIMO_1000_ELEMENTOS' });
        const confirmados = elementos.flatMap((elemento) => {
          const asignacion = elemento.asignacionesResponsable[0];
          return asignacion?.estado === 'CONFIRMADO' &&
            asignacion.profesorResponsable &&
            elemento.placaNormalizada
            ? [
                {
                  placa: elemento.placaNormalizada,
                  profesorId: asignacion.profesorResponsable.id,
                },
              ]
            : [];
        });
        const filasOficiales =
          confirmados.length === 0
            ? []
            : await tx.filaInventarioProfesor.findMany({
                where: {
                  placaNormalizada: {
                    in: [...new Set(confirmados.map((item) => item.placa))],
                  },
                  inventarioProfesor: {
                    profesorResponsableId: {
                      in: [
                        ...new Set(confirmados.map((item) => item.profesorId)),
                      ],
                    },
                    fechaFuente: { lte: fechaCorte },
                    fechaCarga: { lte: fechaCorte },
                    OR: [
                      { vigenteHasta: null },
                      { vigenteHasta: { gt: fechaCorte } },
                    ],
                  },
                },
                select: {
                  placaNormalizada: true,
                  descripcionLiteral: true,
                  inventarioProfesor: {
                    select: { profesorResponsableId: true },
                  },
                },
              });
        const descripcionesPorFuente = new Map<string, string[]>();
        for (const fila of filasOficiales) {
          if (fila.placaNormalizada === null) continue;
          const clave = `${fila.inventarioProfesor.profesorResponsableId}:${fila.placaNormalizada}`;
          const descripciones = descripcionesPorFuente.get(clave) ?? [];
          if (descripciones.length < 2)
            descripciones.push(fila.descripcionLiteral);
          descripcionesPorFuente.set(clave, descripciones);
        }

        const datos: ElementoParaLai[] = elementos.map((elemento) => {
          const asignacion = elemento.asignacionesResponsable[0];
          const profesor = asignacion?.profesorResponsable;
          const descripciones =
            asignacion?.estado === 'CONFIRMADO' &&
            profesor &&
            elemento.placaNormalizada
              ? (descripcionesPorFuente.get(
                  `${profesor.id}:${elemento.placaNormalizada}`,
                ) ?? [])
              : [];
          return {
            idInterno: elemento.id,
            nombreOperativo: elemento.nombre,
            placa: elemento.placa,
            activoDesde: elemento.vigenteDesde,
            activoHasta: elemento.vigenteHasta,
            ubicaciones: elemento.asignacionesUbicacion.map((periodo) => ({
              aulaId: periodo.ubicacionId,
              vigenteDesde: periodo.vigenteDesde,
              vigenteHasta: periodo.vigenteHasta,
            })),
            estadoResponsabilidad: (asignacion?.estado ??
              EstadoResponsabilidad.PENDIENTE) as EstadoResponsabilidad,
            profesorResponsable: profesor?.nombre ?? null,
            descripcionOficialConfirmada:
              descripciones.length === 1 ? descripciones[0] : null,
            descripcionOficialAmbigua: descripciones.length > 1,
          };
        });

        return { previsualizacion: construirPrevisualizacionLai(aulaId, fechaCorte, datos),
          aulaNombre: aula.nombre, elementosIncluidos: elementos.map((elemento) => ({ id: elemento.id, nombreOperativo: elemento.nombre })) };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
  }
}
