import { parentPort, workerData } from 'node:worker_threads';
import { RenderizadorLaiService, type InstantaneaLai } from './renderizador-lai.service';
import type { SolicitudLai } from './generaciones-lai.dto';
const { datos, solicitud } = workerData as { datos: InstantaneaLai; solicitud: SolicitudLai };
void new RenderizadorLaiService().renderizarEnProceso(datos, solicitud).then(resultado => parentPort!.postMessage({ resultado }), () => parentPort!.postMessage({ errorCodigo: 'RENDERIZADO_LAI_FALLIDO' }));
