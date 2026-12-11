import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { auditoriaApi, consultaAuditoria } from './auditoriaApi';
vi.mock('@/config/inventarios', () => ({ inventoryApiUrl: 'http://prueba/api/v1', useInventoryMocks: true }));
vi.mock('@/features/auth/lib/cosmosSession', () => ({ cosmosRequestHeaders: () => ({ Authorization: 'Bearer prueba' }) }));
describe('Auditoría real', () => {
  const fetchMock = vi.fn();
  beforeEach(() => { vi.stubGlobal('fetch', fetchMock); fetchMock.mockReset(); });
  afterEach(() => vi.unstubAllGlobals());
  const respuesta = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status });
  it('consulta la API con sesión y paginación aunque el modo general use mocks', async () => {
    fetchMock.mockResolvedValue(respuesta({ data: { items: [], total: 0, pagina: 1, tamano: 50 } }));
    expect(await auditoriaApi.listar({})).toEqual({ items: [], total: 0, pagina: 1, tamano: 50 });
    expect(fetchMock.mock.calls[0][0]).toBe('http://prueba/api/v1/auditoria?pagina=1&tamano=50');
    expect(new Headers(fetchMock.mock.calls[0][1].headers).get('Authorization')).toBe('Bearer prueba');
    expect(fetchMock.mock.calls[0][1].method).toBeUndefined();
  });
  it('envía filtros exactos combinados y omite valores vacíos', () => {
    const query = new URLSearchParams(consultaAuditoria({ actorId: ' actor ', accion: 'UPDATE', entidad: 'Elemento', entidadId: 'id', correlationId: '' }, 2, 25));
    expect(Object.fromEntries(query)).toEqual({ pagina: '2', tamano: '25', actorId: 'actor', accion: 'UPDATE', entidad: 'Elemento', entidadId: 'id' });
  });
  it('convierte zona horaria a UTC conservando el instante', () => {
    const query = new URLSearchParams(consultaAuditoria({ desde: '2026-11-07T12:00:00-05:00', hasta: '2026-11-07T14:00:00-05:00' }, 1, 50));
    expect(query.get('desde')).toBe('2026-11-07T17:00:00.000Z'); expect(query.get('hasta')).toBe('2026-11-07T19:00:00.000Z');
  });
  it('rechaza rango invertido y fechas inválidas antes de consultar', () => {
    expect(() => consultaAuditoria({ desde: '2026-11-08', hasta: '2026-11-07' }, 1, 50)).toThrow('inicial');
    expect(() => consultaAuditoria({ desde: 'inexistente' }, 1, 50)).toThrow('fechas');
  });
  it('rechaza acciones desconocidas, filtros excesivos y paginación fuera del límite', () => {
    expect(() => consultaAuditoria({ accion: 'BORRAR' }, 1, 50)).toThrow('Acción');
    expect(() => consultaAuditoria({ entidad: 'a'.repeat(129) }, 1, 50)).toThrow('128');
    expect(() => consultaAuditoria({}, 0, 50)).toThrow('página');
    expect(() => consultaAuditoria({}, 1, 101)).toThrow('100');
  });
  it('conserva valores antes/después y redacciones sin fabricar nombres ni IP', async () => {
    const evento = { id: 'e', actorId: 'uuid', valoresAntes: null, valoresDespues: { token: '[REDACTADO]', cambio: 'real' } };
    fetchMock.mockResolvedValue(respuesta({ items: [evento], total: 1, pagina: 1, tamano: 50 }));
    expect((await auditoriaApi.listar({})).items[0]).toEqual(evento);
  });
  it('propaga rechazo global/permisos y referencia sin reemplazarlo por eventos mock', async () => {
    fetchMock.mockResolvedValue(respuesta({ code: 'AUDITORIA_REQUIERE_PERMISO_GLOBAL', message: 'Sin acceso', correlationId: 'ref' }, 403));
    await expect(auditoriaApi.listar({})).rejects.toMatchObject({ status: 403, code: 'AUDITORIA_REQUIERE_PERMISO_GLOBAL', correlationId: 'ref' });
  });
  it('propaga fallo de red sin datos alternativos ni reintentos automáticos', async () => {
    fetchMock.mockRejectedValue(new TypeError('red')); await expect(auditoriaApi.listar({})).rejects.toMatchObject({ code: 'RED_NO_DISPONIBLE' }); expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it('pasa AbortSignal para descartar consultas anteriores al cambiar filtros o desmontar', async () => {
    fetchMock.mockResolvedValue(respuesta({ items: [], total: 0 })); const controller = new AbortController();
    await auditoriaApi.listar({}, 3, 100, controller.signal);
    expect(fetchMock.mock.calls[0][1].signal).toBe(controller.signal);
    expect(fetchMock.mock.calls[0][0]).toContain('pagina=3&tamano=100');
  });
});
