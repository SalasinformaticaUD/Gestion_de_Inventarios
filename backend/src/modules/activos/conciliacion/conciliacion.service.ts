import { createHash } from 'node:crypto';
import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, EstadoResponsabilidad as EstadoResponsabilidadPrisma } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { AuditService } from '../../../platform/audit/audit.service';
import { AlertasService, TipoAlertaConciliacion } from '../../../platform/alertas/alertas.service';
import { conciliarResponsabilidad } from '../domain/conciliar-responsabilidad';
import { bloquearElemento } from '../domain/bloquear-elemento';

@Injectable()
export class ConciliacionService {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService,
    private readonly alertas: AlertasService) {}

  async elementosDeInventario(inventarioId: string) {
    const inventario = await this.prisma.inventarioProfesor.findUnique({
      where: { id: inventarioId }, select: { id: true, profesorResponsableId: true, version: true, vigenteHasta: true },
    });
    if (inventario === null) throw new NotFoundException({ codigo: 'INVENTARIO_NO_ENCONTRADO' });
    if (inventario.vigenteHasta !== null) {
      return [];
    }
    const anterior = inventario.version > 1 ? await this.prisma.inventarioProfesor.findFirst({
      where: { profesorResponsableId: inventario.profesorResponsableId, version: { lt: inventario.version } },
      orderBy: { version: 'desc' }, select: { id: true },
    }) : null;
    const filas = await this.prisma.filaInventarioProfesor.findMany({
      where: {
        inventarioProfesorId: { in: anterior === null ? [inventario.id] : [inventario.id, anterior.id] },
        placaNormalizada: { not: null },
      },
      select: { placaNormalizada: true },
    });
    const placas = [...new Set(filas.map((fila) => fila.placaNormalizada).filter((placa): placa is string => placa !== null))];
    const elementos = await this.prisma.elemento.findMany({
      where: { placaNormalizada: { in: placas }, vigenteHasta: null },
      select: { id: true }, orderBy: { id: 'asc' },
    });
    return elementos.map(e => e.id);
  }

  async conciliarInventario(inventarioId: string, actorId: string) {
    const ids = await this.elementosDeInventario(inventarioId);
    const resultados = [];
    for (const id of ids) resultados.push(await this.conciliar(id, actorId));
    return { inventarioId, procesados: resultados.length, resultados };
  }

  async conciliar(elementoId: string, actorId: string, transaccion?: Prisma.TransactionClient) {
    for (let intento = 0; ; intento++) {
      try {
        const ejecutar = async (tx: Prisma.TransactionClient) => {
      await bloquearElemento(tx, elementoId);
      const elemento = await tx.elemento.findUnique({
        where: { id: elementoId },
        select: {
          id: true, placaNormalizada: true, ubicacionActualId: true, vigenteHasta: true,
          estadoAdministrativo: true, estadoOperativo: true,
          estadoObsolescencia: true, estadoUbicacion: true,
          estadoResponsabilidad: true,
          asignacionesResponsable: {
            where: { vigenteHasta: null }, orderBy: { vigenteDesde: 'desc' }, take: 1,
            select: {
              id: true, profesorResponsableId: true, estado: true, fuente: true,
              fuenteId: true, vigenteDesde: true,
            },
          },
        },
      });
      if (elemento === null || elemento.vigenteHasta !== null) {
        throw new NotFoundException({ codigo: 'ELEMENTO_NO_ENCONTRADO' });
      }

      const fuentes = elemento.placaNormalizada === null ? [] : await tx.$queryRaw<Array<{
        id: string; inventarioProfesorId: string; profesorResponsableId: string; fechaFuente: Date;
      }>>`SELECT f.id, f."inventarioProfesorId", i."profesorResponsableId", i."fechaFuente"
        FROM "FilaInventarioProfesor" f JOIN "InventarioProfesor" i ON i.id = f."inventarioProfesorId"
        WHERE f."placaNormalizada" = ${elemento.placaNormalizada} AND i."vigenteHasta" IS NULL
        ORDER BY f."inventarioProfesorId" ASC, f.id ASC`;
      const filas = fuentes.map((fila) => ({ id: fila.id, inventarioProfesorId: fila.inventarioProfesorId,
        inventarioProfesor: { profesorResponsableId: fila.profesorResponsableId, fechaFuente: fila.fechaFuente } }));
      const resultado = conciliarResponsabilidad(elemento.placaNormalizada,
        filas.map((fila) => ({
          profesorResponsableId: fila.inventarioProfesor.profesorResponsableId,
          inventarioProfesorId: fila.inventarioProfesorId,
          filaInventarioId: fila.id,
        })));
      const actual = elemento.asignacionesResponsable[0];
      const fuenteId = createHash('sha256').update(JSON.stringify({
        placa: elemento.placaNormalizada, regla: resultado.regla,
        candidatos: resultado.candidatos.map((candidato) => candidato.filaInventarioId),
      })).digest('hex');

      const fechaFuenteOficial = filas.reduce<Date | null>((masReciente, fila) =>
        masReciente === null || fila.inventarioProfesor.fechaFuente > masReciente
          ? fila.inventarioProfesor.fechaFuente : masReciente, null);
      const registrar = async (reglaAplicada: string, estado: string,
        profesorResponsableId: string | null, modificado: boolean, fechaFirmada?: Date | null) => {
        await this.audit.registrar({
          actorId, accion: 'CONSOLIDATE', entidad: 'Conciliacion', entidadId: elementoId,
          fuente: 'INVENTARIO_PROFESOR',
          valoresAntes: { estado: actual?.estado ?? elemento.estadoResponsabilidad,
            profesorResponsableId: actual?.profesorResponsableId ?? null, fuente: actual?.fuente ?? null },
          valoresDespues: { reglaAplicada, estado, profesorResponsableId, modificado,
            fechaFuenteOficial, fechaFirmada: fechaFirmada ?? null,
            candidatos: filas.map((fila) => ({ filaId: fila.id,
              inventarioId: fila.inventarioProfesorId,
              profesorResponsableId: fila.inventarioProfesor.profesorResponsableId,
              fechaFuente: fila.inventarioProfesor.fechaFuente })) },
        }, tx);
        const tipoAlerta: TipoAlertaConciliacion | null = reglaAplicada === 'SIN_COINCIDENCIAS'
          ? 'RESPONSABLE_SIN_COINCIDENCIAS'
          : reglaAplicada === 'COINCIDENCIAS_MULTIPLES' ? 'RESPONSABLE_MULTIPLE'
            : reglaAplicada === 'CONFLICTO_TEMPORAL_PENDIENTE' ? 'CONFLICTO_TEMPORAL' : null;
        await this.alertas.sincronizarConciliacion(elementoId, tipoAlerta,
          elemento.ubicacionActualId == null ? 'GLOBAL' : `ubicacion:${elemento.ubicacionActualId}`,
          { reglaAplicada, estado, profesorResponsableId, candidatos: filas.length }, actorId, tx);
      };

      if (actual?.fuente === 'RESOLUCION_MANUAL') {
        await registrar('RESOLUCION_MANUAL_EXISTENTE', actual.estado, actual.profesorResponsableId, false);
        return { elementoId, ...resultado, estado: actual.estado,
          profesorResponsableId: actual.profesorResponsableId,
          reglaAplicada: 'RESOLUCION_MANUAL_EXISTENTE' as const, modificado: false };
      }

      if (actual?.fuente === 'TRASPASO') {
        const traspaso = await tx.traspasoResponsabilidad.findUnique({
          where: { id: actual.fuenteId }, select: { fechaEfectivaFirmada: true },
        });
        const fechaFirmada = traspaso?.fechaEfectivaFirmada ?? null;
        const reglaAplicada = fechaFuenteOficial === null ? 'TRASPASO_SIN_COINCIDENCIA_VIGENTE'
          : fechaFirmada !== null && fechaFirmada > fechaFuenteOficial
            ? 'TRASPASO_FIRMADO_POSTERIOR' : 'CONFLICTO_TEMPORAL_PENDIENTE';
        await registrar(reglaAplicada, actual.estado, actual.profesorResponsableId, false, fechaFirmada);
        return {
          elementoId, ...resultado,
          estado: actual.estado,
          profesorResponsableId: actual.profesorResponsableId,
          reglaAplicada,
          modificado: false,
        };
      }
      const profesorResponsableId = resultado.candidatoConfirmado?.profesorResponsableId ?? null;
      if (actual?.fuente === 'CONCILIACION' && actual.fuenteId === fuenteId &&
          actual.estado === resultado.estado && actual.profesorResponsableId === profesorResponsableId) {
        await registrar(resultado.regla, resultado.estado, profesorResponsableId, false);
        return { elementoId, ...resultado, profesorResponsableId, reglaAplicada: resultado.regla, modificado: false };
      }

      const ahora = new Date();
      if (actual !== undefined) {
        const cierre = new Date(Math.max(ahora.getTime(), actual.vigenteDesde.getTime() + 1));
        await tx.asignacionResponsable.update({ where: { id: actual.id }, data: { vigenteHasta: cierre } });
        ahora.setTime(cierre.getTime());
      }
      await tx.asignacionResponsable.create({
        data: {
          elementoId,
          profesorResponsableId,
          estado: resultado.estado as EstadoResponsabilidadPrisma,
          fuente: 'CONCILIACION', fuenteId, actorId,
          vigenteDesde: ahora,
        },
      });
      await tx.elemento.update({
        where: { id: elementoId },
        data: {
          estadoResponsabilidad: resultado.estado as EstadoResponsabilidadPrisma,
          estadosHistoricos: { create: {
            estadoAdministrativo: elemento.estadoAdministrativo,
            estadoOperativo: elemento.estadoOperativo,
            estadoObsolescencia: elemento.estadoObsolescencia,
            estadoUbicacion: elemento.estadoUbicacion,
            estadoResponsabilidad: resultado.estado as EstadoResponsabilidadPrisma,
            fuente: 'CONCILIACION', fuenteId, actorId,
          } },
        },
      });
      await registrar(resultado.regla, resultado.estado, profesorResponsableId, true);
      return { elementoId, ...resultado, profesorResponsableId, reglaAplicada: resultado.regla, modificado: true };
        };
        return transaccion ? await ejecutar(transaccion) : await this.prisma.$transaction(ejecutar, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
      } catch (error) {
        const serializacion = error instanceof Prisma.PrismaClientKnownRequestError &&
          (error.code === 'P2034' || (error.code === 'P2010' && error.meta?.code === '40001'));
        if (transaccion || !serializacion || intento >= 2) throw error;
      }
    }
  }

  async pendientes(
    pagina: number,
    tamano: number,
    filtro?: {
      origen?: string;
      campoFaltante?: string;
      severidad?: string;
      estadoRevision?: string;
    },
  ) {
    return this.prisma.$transaction(async (tx) => {
    const condicionesAnd: Prisma.ElementoWhereInput[] = [
      { vigenteHasta: null },
      { estadoResponsabilidad: { in: ['PENDIENTE', 'INCONSISTENCIA', 'SIN_FUNCIONARIO'] } },
    ];

    if (filtro?.campoFaltante === 'placa') {
      condicionesAnd.push({ placaNormalizada: null });
    } else if (filtro?.campoFaltante === 'responsable') {
      condicionesAnd.push({ estadoResponsabilidad: { in: ['PENDIENTE', 'SIN_FUNCIONARIO'] } });
    }

    if (filtro?.origen) {
      condicionesAnd.push({
        // La bandeja describe la fuente vigente, no cualquier fuente histórica.
        asignacionesResponsable: { some: { fuente: filtro.origen, vigenteHasta: null } },
      });
    }

    if (filtro?.severidad || filtro?.estadoRevision) {
      condicionesAnd.push({ id: { in: (await tx.alertaCondicion.findMany({
        where: {
          recursoTipo: 'Elemento',
          ...(filtro.severidad ? { severidad: filtro.severidad } : {}),
          ...(filtro.estadoRevision ? { estado: filtro.estadoRevision } : {}),
        },
        select: { recursoId: true },
        distinct: ['recursoId'],
      })).map((alerta) => alerta.recursoId) } });
    }

    const where: Prisma.ElementoWhereInput = { AND: condicionesAnd };
    const [items, total] = await Promise.all([
      tx.elemento.findMany({
        where, select: {
          id: true, nombre: true, placa: true, estadoResponsabilidad: true,
          ubicacionActualId: true, actualizadoEn: true,
        }, orderBy: [{ actualizadoEn: 'desc' }, { id: 'asc' }],
        skip: (pagina - 1) * tamano, take: tamano,
      }),
      tx.elemento.count({ where }),
    ]);

    // Enriquecer items con alertas activas (severidad, estado, tipo) para la bandeja RF-012
    const elementoIds = items.map((i) => i.id);
    const alertas = elementoIds.length === 0 ? [] : await tx.alertaCondicion.findMany({
      where: {
        recursoTipo: 'Elemento',
        recursoId: { in: elementoIds },
        ...(filtro?.severidad ? { severidad: filtro.severidad } : {}),
        ...(filtro?.estadoRevision ? { estado: filtro.estadoRevision } : {}),
      },
      select: {
        id: true, recursoId: true, tipo: true, severidad: true, estado: true, creadaEn: true,
      },
      orderBy: [{ creadaEn: 'desc' }, { id: 'desc' }],
    });
    const alertasPorElemento = new Map<string, typeof alertas>();
    for (const a of alertas) {
      const list = alertasPorElemento.get(a.recursoId) ?? [];
      list.push(a);
      alertasPorElemento.set(a.recursoId, list);
    }

    const enriquecidos = items.map((item) => {
      const itemAlertas = alertasPorElemento.get(item.id) ?? [];
      const prioridad = (severidad: string) => ({ ALTA: 0, MEDIA: 1, BAJA: 2 })[severidad] ?? 3;
      itemAlertas.sort((a, b) => prioridad(a.severidad) - prioridad(b.severidad) ||
        b.creadaEn.getTime() - a.creadaEn.getTime() || b.id.localeCompare(a.id));
      const severidadPrincipal = itemAlertas[0]?.severidad ??
        (item.estadoResponsabilidad === 'INCONSISTENCIA' ? 'MEDIA' : 'BAJA');
      const estadoRevision = itemAlertas[0]?.estado ?? 'ABIERTA';
      const campoFaltante = item.placa === null ? 'placa' : (item.estadoResponsabilidad !== 'CONFIRMADO' ? 'responsable' : null);

      return {
        ...item,
        campoFaltante,
        severidad: severidadPrincipal,
        estadoRevision,
        alertas: itemAlertas,
      };
    });

    return { items: enriquecidos, total, pagina, tamano };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
  }

  async conflicto(elementoId: string) {
    const elemento = await this.prisma.elemento.findUnique({
      where: { id: elementoId },
      select: { id: true, placa: true, placaNormalizada: true, estadoResponsabilidad: true,
        asignacionesResponsable: { where: { vigenteHasta: null }, take: 1,
          select: { fuente: true, fuenteId: true, vigenteDesde: true,
            profesorResponsable: { select: { id: true, nombre: true } } } } },
    });
    if (elemento === null) throw new NotFoundException({ codigo: 'ELEMENTO_NO_ENCONTRADO' });
    const filas = elemento.placaNormalizada === null ? [] :
      await this.prisma.filaInventarioProfesor.findMany({
        where: { placaNormalizada: elemento.placaNormalizada, inventarioProfesor: { vigenteHasta: null } },
        select: {
          id: true, numeroFila: true, descripcionLiteral: true,
          inventarioProfesor: {
            select: { id: true, version: true, fechaFuente: true,
              profesorResponsable: { select: { id: true, nombre: true } } },
          },
        },
      });
    const ultimaDecision = await this.prisma.auditoriaEvento.findFirst({
      where: { entidad: 'Conciliacion', entidadId: elementoId },
      orderBy: [{ creadoEn: 'desc' }, { id: 'desc' }],
      select: { actorId: true, accion: true, valoresDespues: true, creadoEn: true },
    });
    const alertas = await this.prisma.alertaCondicion.findMany({
      where: { recursoTipo: 'Elemento', recursoId: elementoId,
        tipo: { in: ['RESPONSABLE_SIN_COINCIDENCIAS', 'RESPONSABLE_MULTIPLE', 'CONFLICTO_TEMPORAL'] } },
      select: { tipo: true, severidad: true, estado: true, creadaEn: true, actualizadaEn: true, resueltaEn: true },
      orderBy: [{ creadaEn: 'desc' }, { id: 'desc' }],
    });
    return { elemento, candidatos: filas, ultimaDecision, alertas };
  }

  async elementosPorProfesor(profesorId: string, agrupado = false) {
    const profesor = await this.prisma.profesorResponsable.findUnique({
      where: { id: profesorId }, select: { id: true, nombre: true },
    });
    if (profesor === null) throw new NotFoundException({ codigo: 'PROFESOR_NO_ENCONTRADO' });

    if (!agrupado) {
      return this.prisma.elemento.findMany({
        where: {
          vigenteHasta: null,
          asignacionesResponsable: { some: { profesorResponsableId: profesorId, vigenteHasta: null } },
        },
        select: {
          id: true, nombre: true, placa: true, ubicacionActualId: true,
          estadoResponsabilidad: true,
        },
        orderBy: [{ nombre: 'asc' }, { id: 'asc' }],
      });
    }

    // RF-021: Vista agrupada completa por profesor
    // 1. Confirmados: elementos vigentes con asignación activa a este profesor y estado CONFIRMADO
    const confirmados = await this.prisma.elemento.findMany({
      where: {
        vigenteHasta: null,
        asignacionesResponsable: {
          some: { profesorResponsableId: profesorId, vigenteHasta: null, estado: 'CONFIRMADO' },
        },
      },
      select: {
        id: true, nombre: true, placa: true, ubicacionActualId: true,
        estadoResponsabilidad: true, estadoAdministrativo: true,
      },
      orderBy: [{ nombre: 'asc' }, { id: 'asc' }],
    });

    // 2. Bajas: elementos dados de baja administrativa (estadoAdministrativo: DADO_DE_BAJA)
    // que tuvieron o tienen asignación de responsabilidad asociada a este profesor
    const bajas = await this.prisma.elemento.findMany({
      where: {
        estadoAdministrativo: 'DADO_DE_BAJA',
        asignacionesResponsable: { some: { profesorResponsableId: profesorId } },
      },
      select: {
        id: true, nombre: true, placa: true, ubicacionActualId: true,
        estadoResponsabilidad: true, estadoAdministrativo: true, vigenteHasta: true,
      },
      orderBy: [{ nombre: 'asc' }, { id: 'asc' }],
    });

    // Obtener las placas de los inventarios vigentes de este profesor
    const filasInventarioVigente = await this.prisma.filaInventarioProfesor.findMany({
      where: {
        inventarioProfesor: { profesorResponsableId: profesorId, vigenteHasta: null },
        placaNormalizada: { not: null },
      },
      select: { placaNormalizada: true, placa: true, descripcionLiteral: true },
    });
    const placasProfesor = [
      ...new Set(filasInventarioVigente.map((f) => f.placaNormalizada).filter((p): p is string => p !== null)),
    ];

    // 3. Inconsistencias:
    // a) Elementos vigentes con asignación activa al profesor en estado INCONSISTENCIA, O
    // b) Elementos vigentes cuya placa coincide en el inventario oficial de este profesor pero tienen estadoResponsabilidad INCONSISTENCIA
    const inconsistencias = await this.prisma.elemento.findMany({
      where: {
        vigenteHasta: null,
        estadoAdministrativo: 'VIGENTE',
        estadoResponsabilidad: 'INCONSISTENCIA',
        OR: [
          { asignacionesResponsable: { some: { profesorResponsableId: profesorId, vigenteHasta: null } } },
          { placaNormalizada: { in: placasProfesor } },
        ],
      },
      select: {
        id: true, nombre: true, placa: true, ubicacionActualId: true,
        estadoResponsabilidad: true, estadoAdministrativo: true,
      },
      orderBy: [{ nombre: 'asc' }, { id: 'asc' }],
    });

    // 4. Pendientes:
    // a) Elementos vigentes con asignación activa al profesor en estado PENDIENTE, O
    // b) Elementos vigentes cuya placa aparece en el inventario de este profesor pero siguen PENDIENTE de conciliar
    const pendientes = await this.prisma.elemento.findMany({
      where: {
        vigenteHasta: null,
        estadoAdministrativo: 'VIGENTE',
        estadoResponsabilidad: 'PENDIENTE',
        OR: [
          { asignacionesResponsable: { some: { profesorResponsableId: profesorId, vigenteHasta: null } } },
          { placaNormalizada: { in: placasProfesor } },
        ],
      },
      select: {
        id: true, nombre: true, placa: true, ubicacionActualId: true,
        estadoResponsabilidad: true, estadoAdministrativo: true,
      },
      orderBy: [{ nombre: 'asc' }, { id: 'asc' }],
    });

    return {
      profesorId: profesor.id,
      nombreProfesor: profesor.nombre,
      totales: {
        confirmados: confirmados.length,
        pendientes: pendientes.length,
        inconsistencias: inconsistencias.length,
        bajas: bajas.length,
      },
      confirmados,
      pendientes,
      inconsistencias,
      bajas,
    };
  }
}
