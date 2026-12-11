import { Injectable, OnModuleInit } from '@nestjs/common';
import { DocumentosService } from '../../../platform/documentos/documentos.service';
import { GeneracionesLaiService } from './generaciones-lai.service';
import { RenderizadorLaiService } from './renderizador-lai.service';
@Injectable()
export class DocumentosLaiAdapter implements OnModuleInit {
  constructor(private readonly documentos: DocumentosService, private readonly generaciones: GeneracionesLaiService, private readonly renderizador: RenderizadorLaiService) {}
  onModuleInit(): void {
    this.documentos.registrar({ tipo: 'LAI', formato: 'XLSX', tipoTrabajo: 'LAI_GENERAR', permiso: 'DOCUMENTO_LAI_GENERAR',
      plantilla: () => this.renderizador.plantilla(), solicitar: (entrada, usuario) => this.generaciones.solicitar(entrada, usuario),
      consultar: (id, usuario) => this.generaciones.consultar(id, usuario), descargar: (id, usuario) => this.generaciones.descargar(id, usuario) });
  }
}

