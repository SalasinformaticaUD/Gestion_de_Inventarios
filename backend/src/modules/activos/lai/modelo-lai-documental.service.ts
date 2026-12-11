import { BadRequestException, Injectable, OnModuleInit } from '@nestjs/common';
import { ModelosDocumentalesService } from '../../../platform/documentos/modelos-documentales.service';
import { AutorizacionCosmosService } from '../../../platform/auth/autorizacion-cosmos.service';
import { parsearSolicitudLai } from './generaciones-lai.dto';
import { LaiService } from './lai.service';
@Injectable()
export class ModeloLaiDocumental implements OnModuleInit {
  constructor(private readonly modelos: ModelosDocumentalesService, private readonly lai: LaiService, private readonly autorizacion: AutorizacionCosmosService) {}
  onModuleInit() {
    this.modelos.registrar({ tipo: 'LAI', permiso: 'DOCUMENTO_LAI_GENERAR', camposRequeridos: ['aulaNombre','filas'], capturar: async (entrada, usuario) => {
      const solicitud = parsearSolicitudLai(entrada);
      this.autorizacion.exigirAulas(usuario, [solicitud.aulaId]);
      const captura = await this.lai.capturar(solicitud.aulaId, new Date(solicitud.fechaCorte), 1000);
      const ids = new Set(captura.elementosIncluidos.map(e => e.id));
      if (solicitud.secciones.some(s => !ids.has(s.elementoId))) throw new BadRequestException({ codigo: 'CLASIFICACION_DE_ELEMENTO_NO_INCLUIDO' });
      const secciones = new Map(solicitud.secciones.map(s => [s.elementoId, s.seccion]));
      return { datos: { aulaNombre: captura.aulaNombre, fechaCorte: solicitud.fechaCorte, administrativos: solicitud.administrativos,
        filas: captura.previsualizacion.filas.map((f, indice) => ({ numero: f.numero, seccion: secciones.get(captura.elementosIncluidos[indice].id) ?? 'EPC', placa: f.placa.valor, descripcion: f.descripcion.valor, profesorResponsable: f.profesorResponsable.valor, estadoResponsabilidad: f.estadoResponsabilidad })) },
        elementosIncluidos: captura.elementosIncluidos.map(e => e.id), aulas: [solicitud.aulaId], global: false,
        filtros: { aulaId: solicitud.aulaId, fechaCorte: solicitud.fechaCorte, advertencias: captura.previsualizacion.advertencias } };
    } });
  }
}
