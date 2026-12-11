import { RecuperacionArchivosWorker } from './recuperacion-archivos.worker';
import type { JobsWorker, ManejadorTrabajo } from './jobs.worker';
import { JobsService } from './jobs.service';
import type { PrismaService } from '../../prisma/prisma.service';
import type { AlertasService } from '../alertas/alertas.service';
import type { StorageService } from '../storage/storage.service';
import type { Trabajo } from '@prisma/client';

it('registra de nuevo el handler al iniciar y persiste el resultado bajo el lease del trabajo', async () => {
  let handler: ManejadorTrabajo | undefined;
  const registrar = jest.fn((_tipo: string, fn: ManejadorTrabajo) => { handler = fn; });
  const update = jest.fn();
  const jobs = { conLease: async (_trabajo: Trabajo, fn: (tx: unknown) => Promise<unknown>) => fn({ trabajo: { update } }) };
  const recuperarAsociacion = jest.fn().mockResolvedValue('ASOCIADO_CONSERVADO');
  new RecuperacionArchivosWorker({ registrar } as unknown as JobsWorker, jobs as unknown as JobsService,
    { recuperarAsociacion } as unknown as StorageService).onModuleInit();
  expect(registrar).toHaveBeenCalledWith('ARCHIVO_ASOCIACION_RECUPERAR', expect.any(Function));
  await handler!({ id: 'job', parametros: { archivoId: 'reservado' } } as unknown as Trabajo,
    { signal: new AbortController().signal, progreso: async () => undefined });
  expect(update).toHaveBeenCalledWith({ where: { id: 'job' }, data: {
    parametros: { archivoId: 'reservado', resultado: 'ASOCIADO_CONSERVADO' },
  } });
});

it('deja incidencia accionable al agotar tres intentos con la infraestructura existente', async () => {
  const updateMany = jest.fn().mockResolvedValue({ count: 1 });
  const publicar = jest.fn();
  const tx = { trabajo: { updateMany } };
  const prisma = { $transaction: async (fn: (tx: unknown) => Promise<unknown>) => fn(tx) } as unknown as PrismaService;
  await new JobsService(prisma, { publicar } as unknown as AlertasService).fallar({
    id: 'job', leaseToken: 'lease', intentos: 3, maxIntentos: 3,
  } as unknown as Trabajo);
  expect(updateMany).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ estado: 'FALLIDO' }) }));
  expect(publicar).toHaveBeenCalledWith(expect.objectContaining({ tipo: 'TRABAJO_FALLIDO', recursoId: 'job', ambito: 'GLOBAL' }), tx);
});
