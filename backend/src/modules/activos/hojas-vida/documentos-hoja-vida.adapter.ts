import { BadRequestException, ConflictException, Injectable, OnModuleInit } from '@nestjs/common';
import { ModelosDocumentalesService } from '../../../platform/documentos/modelos-documentales.service';
import { HojasVidaService } from './hojas-vida.service';
import type { UsuarioCosmos } from '../../../platform/auth/auth.contract';
@Injectable()
export class DocumentosHojaVidaAdapter implements OnModuleInit {
  constructor(private readonly modelos: ModelosDocumentalesService, private readonly hojas: HojasVidaService) {}
  onModuleInit() { this.modelos.registrar({ tipo: 'HOJA_VIDA', permiso: 'DOCUMENTO_HOJA_VIDA_GENERAR', camposRequeridos: ['placa','nombre','profesorResponsable'], capturar: (entrada, usuario) => this.capturar(entrada, usuario) }); }
  private async capturar(entrada: unknown, usuario: UsuarioCosmos) {
    if (!entrada || typeof entrada !== 'object' || Array.isArray(entrada)) throw new BadRequestException({ codigo: 'SOLICITUD_HOJA_VIDA_INVALIDA' });
    const cuerpo = entrada as Record<string, unknown>;
    if (Object.keys(cuerpo).some(k => k !== 'elementoId') || typeof cuerpo.elementoId !== 'string' || !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(cuerpo.elementoId)) throw new BadRequestException({ codigo: 'SOLICITUD_HOJA_VIDA_INVALIDA' });
    const aulas = usuario.administrador || usuario.aulas.has('*') ? undefined : [...usuario.aulas];
    const vista = await this.hojas.capturarDocumental(cuerpo.elementoId, aulas);
    if (!vista.documento) throw new ConflictException({ codigo: 'ELEMENTO_NO_ELEGIBLE_HOJA_VIDA', causas: vista.evaluacion.causas });
    const aulaId = vista.aulaId;
    const fotografia = vista.fotografiaArchivoId ?? '';
    const imagenes: Record<string,string> = {};
    if (/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(fotografia)) imagenes.fotografia = fotografia;
    return { datos: { ...vista.documento, datosTecnicos: vista.datosTecnicos, fotografia: '', capturadaEn: new Date().toISOString() }, elementosIncluidos: [cuerpo.elementoId],
      aulas: aulaId ? [aulaId] : [], global: aulaId === null, imagenes, filtros: { elementoId: cuerpo.elementoId, fotografiaPendiente: !imagenes.fotografia } };
  }
}


