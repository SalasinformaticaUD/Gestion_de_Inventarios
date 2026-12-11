import { UbicacionHistoricaService } from '../lai/ubicacion-historica.service';
import { Prisma, RegistroImportacion } from '@prisma/client';
import { UbicacionPendienteService } from './ubicacion-pendiente.service';
import { PrismaService } from '../../../prisma/prisma.service';
import { AuditService } from '../../../platform/audit/audit.service';
import { AlertasService } from '../../../platform/alertas/alertas.service';
import { AdaptadoresImportacionService } from '../../../platform/importaciones/adaptadores-importacion.service';
import { parsearCreateElementoDto } from '../elementos/dto/create-elemento.dto';
import { exigirAmbitoEscritura } from '../domain/autorizar-escritura';

const id = '11111111-1111-4111-8111-111111111111'; const aula = '22222222-2222-4222-8222-222222222222';
const admin = { id: 'admin', administrador: true, aulas: new Set<string>(), bodegas: new Set<string>(), permisos: new Set<string>() };
const contexto = { importacionId: id, archivoId: id, actorId: 'admin', opciones: { ubicacionPendiente: true, hojas: [{ nombre: 'Carga', filaEncabezado: 1, columnas: { nombre: 'A', placa: 'B' } }] } };
const fila = { hoja: 'Carga', fila: 2, valores: { A: 'Monitor', B: 'ud123' } };
const registro = () => ({ id, importacionId: id, hoja: fila.hoja, fila: 2, valoresOriginales: fila.valores, valoresNormalizados: {}, clasificacion: 'LISTA', decision: 'CONFIRMAR', decididoPor: 'admin', consolidadoEn: null } as unknown as RegistroImportacion);
function montaje() {
  const tx = {
    $queryRaw: jest.fn().mockResolvedValue([{ id: aula }]),
    archivoAlmacenado: { findFirst: jest.fn().mockResolvedValue({ sha256: 'a'.repeat(64) }) },
    elemento: { findFirst: jest.fn().mockResolvedValue(null), findUnique: jest.fn().mockResolvedValue({ id, estadoAdministrativo: 'VIGENTE', estadoUbicacion: 'EN_UBICACION', ubicacionActualId: null, vigenteHasta: null }), create: jest.fn().mockResolvedValue({ id }), update: jest.fn().mockResolvedValue({ id }) },
    asignacionUbicacion: { findFirst: jest.fn().mockResolvedValue(null), create: jest.fn().mockResolvedValue({ id, ubicacionId: aula }) },
    observacion: { create: jest.fn().mockResolvedValue({ id }) },
    registroImportacion: { findUnique: jest.fn().mockResolvedValue({ ...registro(), consolidadoEn: new Date(), importacion: { fuente: 'ELEMENTO_MIGRACION' }, resultado: { elementoId: id, origen: 'origen' } }) },
  };
  const audit = { registrar: jest.fn().mockResolvedValue(undefined) }; const alertas = { publicar: jest.fn().mockResolvedValue(undefined), resolver: jest.fn().mockResolvedValue(undefined) };
  const prisma = { elemento: tx.elemento, $transaction: jest.fn(async (fn) => fn(tx)) };
  const servicio = new UbicacionPendienteService(prisma as unknown as PrismaService, { registrar: jest.fn() } as unknown as AdaptadoresImportacionService, alertas as unknown as AlertasService, audit as unknown as AuditService);
  return { servicio, tx, audit, alertas, db: tx as unknown as Prisma.TransactionClient };
}
describe('RF-079 (persistencia simulada)', () => {
  let m: ReturnType<typeof montaje>; beforeEach(() => { m = montaje(); });
  const confirmar = (body: unknown = { ubicacionId: aula, justificacion: 'Confirmación física documentada' }) => m.servicio.confirmar(id, body, admin);
  it('exige pendiente explícito y mapeo cerrado', async () => { await expect(m.servicio.validarOpciones({ ...contexto.opciones, ubicacionPendiente: false })).rejects.toThrow(); await expect(m.servicio.validarOpciones({ ...contexto.opciones, actorId: 'otro' })).rejects.toThrow(); });
  it('valida fila y alerta de pendiente', async () => { expect(await m.servicio.validar(fila, contexto)).toMatchObject({ clasificacion: 'LISTA', motivos: ['UBICACION_PENDIENTE_MIGRACION'] }); });
  it.each(['', '=1+1'])('no inventa identidad para placa %s', async placa => { expect(await m.servicio.validar({ ...fila, valores: { A: 'Monitor', B: placa } }, contexto)).toMatchObject({ clasificacion: 'INCOMPLETA' }); });
  it('detecta placas existentes y duplicados del archivo', async () => {
    m.tx.elemento.findFirst.mockResolvedValueOnce({ id }); expect(await m.servicio.validar(fila, contexto)).toMatchObject({ clasificacion: 'EN_CONFLICTO' });
    const r = await m.servicio.preparar([fila, { ...fila, fila: 3 }], contexto); expect([...r.values()].every(v => v.clasificacion === 'DUPLICADA')).toBe(true);
  });
  it('consolida null, procedencia, historial y alerta en la misma tx', async () => {
    m.tx.elemento.findUnique.mockResolvedValueOnce(null);
    const r = await m.servicio.consolidar(registro(), contexto, m.db);
    expect(r).toMatchObject({ archivoId: id, hoja: 'Carga', fila: 2, ubicacionPendienteAlIncorporar: true });
    expect(m.tx.elemento.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ ubicacionActualId: null, estadoOperativo: 'NO_VERIFICADO', estadosHistoricos: expect.any(Object) }) }));
    expect(m.alertas.publicar).toHaveBeenCalledWith(expect.objectContaining({ ambito: 'GLOBAL', tipo: 'UBICACION_PENDIENTE_MIGRACION' }), m.tx);
    expect(m.audit.registrar).toHaveBeenCalledWith(expect.objectContaining({ accion: 'IMPORT' }), m.tx);
  });
  it('reimportar mismo contenido no crea ni reabre', async () => {
    m.tx.elemento.findUnique.mockResolvedValueOnce({ id, estadosHistoricos: [{ fuente: 'ELEMENTO_MIGRACION' }] });
    await m.servicio.consolidar(registro(), contexto, m.db); expect(m.tx.elemento.create).not.toHaveBeenCalled(); expect(m.alertas.publicar).not.toHaveBeenCalled();
  });
  it('rechaza fila no confirmada por actor', async () => { await expect(m.servicio.consolidar({ ...registro(), decididoPor: 'otro' }, contexto, m.db)).rejects.toThrow(); });
  it('revalida archivo propio', async () => { m.tx.archivoAlmacenado.findFirst.mockResolvedValueOnce(null); await expect(m.servicio.consolidar(registro(), contexto, m.db)).rejects.toThrow(); });
  it('confirma procedencia, auditoría y resolución en tx', async () => {
    await confirmar(); expect(m.tx.asignacionUbicacion.create).toHaveBeenCalledWith({ data: expect.objectContaining({ fuenteId: 'origen', actorId: 'admin', ubicacionId: aula }) });
    expect(m.alertas.resolver).toHaveBeenCalledWith(`migracion:ubicacion:${id}`, 'admin', m.tx);
    expect(m.audit.registrar).toHaveBeenCalledWith(expect.objectContaining({ accion: 'CONFIRM', valoresAntes: { ubicacionActualId: null } }), m.tx);
  });
  it('reintento no duplica; cambiar confirmación da conflicto', async () => {
    m.tx.asignacionUbicacion.findFirst.mockResolvedValue({ ubicacionId: aula }); await confirmar(); expect(m.tx.asignacionUbicacion.create).not.toHaveBeenCalled();
    await expect(confirmar({ ubicacionId: id, justificacion: 'Cambio de destino posterior' })).rejects.toThrow();
  });
  it('rechaza aula inexistente', async () => { m.tx.$queryRaw.mockResolvedValueOnce([{ id }]).mockResolvedValueOnce([]); await expect(confirmar()).rejects.toThrow(); });
  it('rechaza actor libre y justificación vacía', async () => { await expect(confirmar({ ubicacionId: aula, justificacion: '', actorId: 'otro' })).rejects.toThrow(); });
  it('deniega confirmación a perfil limitado aunque tenga destino', async () => { await expect(m.servicio.confirmar(id, {}, { ...admin, administrador: false, aulas: new Set([aula]) })).rejects.toThrow(); });
  it('mantiene alta manual obligatoria y ámbito nulo denegado', () => {
    expect(() => parsearCreateElementoDto({ nombre: 'Monitor', actorId: 'admin', ubicacionId: null })).toThrow();
    expect(() => parsearCreateElementoDto({ nombre: 'Monitor', actorId: 'admin', ubicacionId: aula, estadoUbicacion: 'PENDIENTE_DE_UBICACION' })).toThrow();
    expect(() => exigirAmbitoEscritura({ ...admin, administrador: false }, null)).toThrow();
  });
  it('rechaza cambios posteriores y no escribe', async () => { m.tx.elemento.findUnique.mockResolvedValueOnce({ id, ubicacionActualId: aula }); await expect(confirmar()).rejects.toThrow(); expect(m.tx.elemento.update).not.toHaveBeenCalled(); });
  it('propaga fallo de auditoría para rollback del dueño transaccional', async () => { m.audit.registrar.mockRejectedValueOnce(new Error('auditoría')); await expect(confirmar()).rejects.toThrow('auditoría'); });
  it('LAI que completa el null resuelve alerta sin modificar los estados', async () => {
    const historica = new UbicacionHistoricaService();
    jest.spyOn(historica, 'evaluar').mockResolvedValue({ plan: { permitido: true, operacion: 'INSERTAR', hasta: null, cambiaActual: true, ampliarExistenciaDesde: false } } as never);
    const tx = { ...m.tx, alertaCondicion: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) } };
    await historica.incorporar(tx as unknown as Prisma.TransactionClient, id, aula, new Date(), 'antecedente', 'admin');
    expect(tx.alertaCondicion.updateMany).toHaveBeenCalledWith(expect.objectContaining({ where: { clave: `migracion:ubicacion:${id}`, estado: 'ABIERTA' } }));
    expect(tx.elemento.update).toHaveBeenCalledWith({ where: { id }, data: { ubicacionActualId: aula } });
  });
});
