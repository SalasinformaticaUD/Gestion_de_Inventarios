import { BadRequestException, ForbiddenException, Injectable, OnModuleInit } from '@nestjs/common';
import { ModelosDocumentalesService } from '../../platform/documentos/modelos-documentales.service';
import { TraspasosResponsabilidadService } from './traspasos-responsabilidad.service';
import { BajasService } from './bajas.service';
import type { UsuarioCosmos } from '../../platform/auth/auth.contract';
@Injectable()
export class ModelosMovimientosDocumentales implements OnModuleInit {
  constructor(private readonly modelos: ModelosDocumentalesService, private readonly traspasos: TraspasosResponsabilidadService, private readonly bajas: BajasService) {}
  onModuleInit() {
    this.modelos.registrar({ tipo: 'TRASPASO', permiso: 'DOCUMENTO_TRASPASO_GENERAR', camposRequeridos: ['profesorEntrega','profesorRecibe','elementos'], capturar: (entrada, usuario) => this.traspaso(entrada, usuario) });
    this.modelos.registrar({ tipo: 'BAJA', permiso: 'DOCUMENTO_BAJA_GENERAR', camposRequeridos: ['motivo','elementos'], capturar: (entrada, usuario) => this.baja(entrada, usuario) });
  }
  private id(entrada: unknown, usuario: UsuarioCosmos): string {
    if (!usuario.administrador) throw new ForbiddenException({ codigo: 'ADMINISTRACION_GLOBAL_REQUERIDA' });
    if (!entrada || typeof entrada !== 'object' || Array.isArray(entrada)) throw new BadRequestException({ codigo: 'SOLICITUD_DOCUMENTO_INVALIDA' });
    const cuerpo = entrada as Record<string, unknown>;
    if (Object.keys(cuerpo).some(k => k !== 'id') || typeof cuerpo.id !== 'string' || !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(cuerpo.id)) throw new BadRequestException({ codigo: 'SOLICITUD_DOCUMENTO_INVALIDA' });
    return cuerpo.id;
  }
  private async traspaso(entrada: unknown, usuario: UsuarioCosmos) {
    const id = this.id(entrada, usuario); const modelo = await this.traspasos.detalle(id);
    return { datos: { traspasoId: id, profesorEntrega: modelo.profesorEntrega?.nombre ?? '', profesorRecibe: modelo.profesorRecibe?.nombre ?? '', observacion: modelo.observacion ?? '',
      fechaEfectiva: modelo.fechaEfectivaFirmada?.toISOString() ?? '', elementos: modelo.detalles.map(d => ({ id: d.elemento.id, nombre: d.elemento.nombre, placa: d.elemento.placa ?? '' })) },
      elementosIncluidos: modelo.detalles.map(d => d.elemento.id), aulas: [], global: true, filtros: { traspasoId: id } };
  }
  private async baja(entrada: unknown, usuario: UsuarioCosmos) {
    const id = this.id(entrada, usuario); const modelo = await this.bajas.detalle(id);
    return { datos: { bajaId: id, motivo: modelo.motivo, observacion: modelo.observacion ?? '', elementos: modelo.detalles.map(d => ({ id: d.elemento.id, nombre: d.elemento.nombre, placa: d.elemento.placa ?? '' })) },
      elementosIncluidos: modelo.detalles.map(d => d.elemento.id), aulas: [], global: true, filtros: { bajaId: id } };
  }
}

