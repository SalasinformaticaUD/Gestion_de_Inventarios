import { Injectable } from '@nestjs/common';
import { TipoArchivo } from '@prisma/client';
import { RevisionTraspasosService } from './revision-traspasos.service';

@Injectable()
export class RevisionBajasService extends RevisionTraspasosService {
  protected override readonly fuente: string = 'SOLICITUD_BAJA_HISTORICA';
  protected override readonly tipoSoporte: TipoArchivo = TipoArchivo.BAJA;
}
