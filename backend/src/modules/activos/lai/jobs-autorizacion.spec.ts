import { ConfigService } from '@nestjs/config';
import type { Trabajo } from '@prisma/client';
import { CosmosEstadoService } from '../../../platform/auth/cosmos-estado.service';
import { AutorizacionCosmosService } from '../../../platform/auth/autorizacion-cosmos.service';
import type { JobsService } from '../../../platform/jobs/jobs.service';
import { JobsWorker } from '../../../platform/jobs/jobs.worker';
import { GeneracionesLaiService } from './generaciones-lai.service';

const autorId = '11111111-1111-4111-8111-111111111111';
const aula = '22222222-2222-4222-8222-222222222222';
const credencial = 'credencial-ficticia-exclusiva-de-servicio';
const config = new ConfigService({
  COSMOS_AUTH_REQUIRED: true, COSMOS_AUTH_ME_URL: 'https://cosmos.invalid/auth/me',
  COSMOS_INVENTARIOS_SERVICE_TOKEN: credencial,
});
const respuesta = (aulas: string[]) => new Response(JSON.stringify({
  id: autorId, permisos: ['DOCUMENTO_LAI_GENERAR'], roles: [], aulas,
}));

function preparar(tipo = 'LAI_GENERAR') {
  const trabajo = { id: 'job', tipo, autorId, parametros: { solicitud: { aulaId: aula }, plantilla: {} }, correlationId: 'correlacion' } as unknown as Trabajo;
  const jobs = { reclamar: jest.fn().mockResolvedValue(trabajo), completar: jest.fn(), fallar: jest.fn(),
    conLease: jest.fn().mockResolvedValue({ resultadoArchivoId: 'archivo-previo' }) };
  const worker = new JobsWorker(jobs as unknown as JobsService, config, new CosmosEstadoService(config));
  const generar = jest.fn().mockResolvedValue({});
  if (tipo === 'LAI_GENERAR') {
    new GeneracionesLaiService({} as never, jobs as unknown as JobsService, worker, {} as never, {} as never,
      new AutorizacionCosmosService(), {} as never, { plantilla: generar } as never).onModuleInit();
  } else {
    worker.registrar(tipo, async () => { generar(); });
  }
  const ejecutar = async () => {
    await worker.ejecutarUnaVez();
    await worker.onModuleDestroy();
  };
  return { jobs, generar, trabajo, ejecutar };
}

afterEach(() => jest.restoreAllMocks());

it('consulta a Cosmos al ejecutar, sin el Bearer del usuario, y autoriza el aula vigente', async () => {
  const fetch = jest.spyOn(globalThis, 'fetch').mockResolvedValue(respuesta([aula]));
  const e = preparar();
  await e.ejecutar();
  expect(fetch).toHaveBeenCalledWith(`https://cosmos.invalid/integraciones/inventarios/usuarios/${autorId}/autorizacion`, expect.objectContaining({
    headers: { authorization: `Bearer ${credencial}` },
  }));
  expect(e.generar).toHaveBeenCalledTimes(1);
  expect(e.jobs.completar).toHaveBeenCalledTimes(1);
});

it('rechaza de forma definitiva la pérdida de ámbito entre encolado y ejecución', async () => {
  jest.spyOn(globalThis, 'fetch').mockResolvedValue(respuesta([]));
  const e = preparar();
  await e.ejecutar();
  expect(e.generar).not.toHaveBeenCalled();
  expect(e.jobs.fallar).toHaveBeenCalledWith(e.trabajo, 'AMBITO_AULA_INSUFICIENTE', true);
});

it('rechaza la pérdida del permiso de generar LAI aunque el aula siga asignada', async () => {
  jest.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ id: autorId, permisos: [], roles: [], aulas: [aula] })));
  const e = preparar();
  await e.ejecutar();
  expect(e.generar).not.toHaveBeenCalled();
  expect(e.jobs.fallar).toHaveBeenCalledWith(e.trabajo, 'PERMISO_DOCUMENTO_INSUFICIENTE', true);
});

it.each([
  [403, 'COSMOS_AUTOR_NO_AUTORIZADO', true],
  [503, 'COSMOS_JOBS_NO_DISPONIBLE', false],
])('clasifica la respuesta HTTP %s sin ejecutar el trabajo', async (status, codigo, definitivo) => {
  jest.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status }));
  const e = preparar();
  await e.ejecutar();
  expect(e.generar).not.toHaveBeenCalled();
  expect(e.jobs.fallar).toHaveBeenCalledWith(e.trabajo, codigo, definitivo);
});

it('comprueba que las importaciones sigan reservadas a administradores globales', async () => {
  jest.spyOn(globalThis, 'fetch').mockResolvedValue(respuesta([aula]));
  const e = preparar('IMPORTACION_CONSOLIDAR');
  await e.ejecutar();
  expect(e.generar).not.toHaveBeenCalled();
  expect(e.jobs.fallar).toHaveBeenCalledWith(e.trabajo, 'AMBITO_GLOBAL_REQUERIDO', true);
});
