import { ConflictException, ForbiddenException, Inject, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { StorageService } from '../../platform/storage/storage.service';
import { PrismaService } from '../../prisma/prisma.service';
import type { UsuarioCosmos } from '../../platform/auth/auth.contract';
import { ACTIVOS_API, EstadoResponsabilidad } from '../activos/contracts/activos-api';
import type { ActivosApi } from '../activos/contracts/activos-api';
import { SOLICITUDES_HISTORICAS_API } from '../activos/contracts/solicitudes-historicas-api';
import type { SolicitudesHistoricasApi, TipoSolicitudHistorica } from '../activos/contracts/solicitudes-historicas-api';
import { EventosModulosParalelosService } from './eventos-modulos-paralelos.service';

@Injectable()
export class AplicacionSolicitudesHistoricasService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(ACTIVOS_API) private readonly activos: ActivosApi,
    @Inject(SOLICITUDES_HISTORICAS_API) private readonly solicitudes: SolicitudesHistoricasApi,
    private readonly eventos: EventosModulosParalelosService,
    private readonly storage: StorageService,
  ) {}

  async aplicar(id: string, tipo: TipoSolicitudHistorica, usuario?: UsuarioCosmos) {
    if (!usuario?.administrador) throw new ForbiddenException({ codigo: 'ADMINISTRACION_GLOBAL_REQUERIDA' });
    try {
      return await this.prisma.$transaction(async tx => {
        const lote = await this.solicitudes.prepararAplicacion(id, tipo, usuario.id, tx);
        if ('aplicada' in lote) return { solicitudId: id, operacionId: id, operacionAplicada: true };
        if (lote.hallazgos.length) {
          return {
            solicitudId: id, operacionAplicada: false, estado: 'REQUIERE_REVISION',
            fechaEfectiva: lote.fechaEfectiva, soporteId: lote.soporteId, hallazgos: lote.hallazgos,
          };
        }
        const { archivo } = await this.storage.leer(lote.soporteId, usuario.id, usuario);
        if (archivo.tipo !== tipo || archivo.autorId !== usuario.id) {
          throw new ConflictException({ codigo: 'SOPORTE_HISTORICO_INVALIDO' });
        }
        if (lote.conceptoTecnicoId) {
          const concepto = (await this.storage.leer(lote.conceptoTecnicoId, usuario.id, usuario)).archivo;
          if (concepto.tipo !== 'EVIDENCIA' || concepto.autorId !== usuario.id) {
            throw new ConflictException({ codigo: 'CONCEPTO_TECNICO_INVALIDO' });
          }
        }

        if (tipo === 'TRASPASO') {
          const entrega = lote.profesorEntregaId;
          const recibe = lote.profesorRecibeId;
          if (!entrega || !recibe || (await this.activos.profesoresPorIds([entrega, recibe], tx)).length !== 2) {
            throw new ConflictException({ codigo: 'RESPONSABLES_VERIFICADOS_REQUERIDOS' });
          }
          await tx.traspasoResponsabilidad.create({ data: {
            id, estado: 'APLICADO', aplicadoEn: new Date(), actorId: usuario.id,
            profesorEntregaId: entrega, profesorRecibeId: recibe, observacion: lote.justificacion,
            evidenciaFirmadaId: lote.soporteId, fechaEfectivaFirmada: lote.fechaEfectiva,
            detalles: { create: lote.elementoIds.map(elementoId => ({ elementoId, responsableAnteriorId: entrega })) },
          } });
          for (const elementoId of lote.elementoIds) {
            await this.activos.cambiarResponsabilidad({
              elementoId, profesorResponsableAnteriorId: entrega, profesorResponsableDestinoId: recibe,
              estadoResponsabilidad: EstadoResponsabilidad.CONFIRMADO, fuente: 'TRASPASO', fuenteId: id,
              fechaEfectiva: lote.fechaEfectiva, actorId: usuario.id,
            }, tx);
          }
        } else {
          await tx.baja.create({ data: {
            id, estado: 'APLICADA', aplicadoEn: new Date(), actorId: usuario.id,
            motivo: lote.justificacion, evidenciaId: lote.soporteId,
            detalles: { create: lote.elementoIds.map(elementoId => ({ elementoId })) },
          } });
          for (const elementoId of lote.elementoIds) {
            await this.activos.cambiarVigencia(elementoId, false, id, usuario.id, tx, lote.fechaEfectiva);
          }
        }
        await this.solicitudes.marcarAplicada(id, tipo, tx);
        await this.eventos.auditar(tx, usuario.id, 'APPLY', tipo === 'BAJA' ? 'Baja' : 'TraspasoResponsabilidad', id, {
          solicitudId: id, soporteId: lote.soporteId, conceptoTecnicoId: lote.conceptoTecnicoId,
          fechaEfectiva: lote.fechaEfectiva, elementos: lote.elementoIds,
        });
        return { solicitudId: id, operacionId: id, operacionAplicada: true };
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 15000 });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException({ codigo: 'OPERACION_O_SOPORTE_YA_ASOCIADO' });
      }
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') {
        throw new ConflictException({ codigo: 'REINTENTAR_APLICACION_HISTORICA' });
      }
      throw error;
    }
  }
}
