import { Injectable } from '@nestjs/common';
import { SolicitudesTraspasoService } from './solicitudes-traspaso.service';
import { leerSolicitudBaja } from './leer-solicitud-baja';
@Injectable()
export class SolicitudesBajaService extends SolicitudesTraspasoService {
  override readonly fuente: string = 'SOLICITUD_BAJA_HISTORICA';
  protected override readonly extension: string = '.pdf';
  protected override leerModelo(contenido: Buffer) { return leerSolicitudBaja(contenido); }
}
