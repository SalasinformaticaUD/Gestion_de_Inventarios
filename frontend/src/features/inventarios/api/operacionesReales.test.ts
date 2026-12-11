import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bodegaApi } from './bodegaApi';
import { laiApi, trabajoLaiActivo } from './laiApi';
import { mensajeOperacion } from '../components/operacionReal';
vi.mock('@/config/inventarios', () => ({ inventoryApiUrl: 'http://prueba/api/v1', useInventoryMocks: true }));
vi.mock('@/features/auth/lib/cosmosSession', () => ({ cosmosRequestHeaders: () => ({ Authorization: 'Bearer prueba' }) }));
describe('Bodega y LAI usan contratos reales', () => {
  const fetchMock = vi.fn();
  const respuesta = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status });
  beforeEach(() => { vi.stubGlobal('fetch', fetchMock); fetchMock.mockReset(); });
  afterEach(() => vi.unstubAllGlobals());
  it('consulta existencias reales con búsqueda codificada y sesión', async () => {
    fetchMock.mockResolvedValue(respuesta({ data: [] }));
    expect(await bodegaApi.insumos('café & té')).toEqual([]);
    expect(fetchMock.mock.calls[0][0]).toBe('http://prueba/api/v1/bodega/insumos?buscar=caf%C3%A9+%26+t%C3%A9');
    expect(new Headers(fetchMock.mock.calls[0][1].headers).get('Authorization')).toBe('Bearer prueba');
  });
  it.each(['aperturas', 'reabastecimientos', 'ajustes'] as const)('conecta %s sin actor del cliente', async (operacion) => {
    fetchMock.mockResolvedValue(respuesta({})); await bodegaApi.operar('insumo', operacion, { cantidad: 2 });
    expect(fetchMock.mock.calls[0][0]).toBe(`http://prueba/api/v1/bodega/insumos/insumo/${operacion}`);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ cantidad: 2 });
  });
  it('separa crear una solicitud de confirmar su mismo ID', async () => {
    fetchMock.mockResolvedValue(respuesta({ id: 'entrega' }));
    await bodegaApi.crearEntrega({ receptorNombre: 'Receptor', detalles: [{ insumoId: 'i', solicitada: 3 }] });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await bodegaApi.confirmar('entrega', [{ detalleId: 'd', entregada: 2, observacion: 'Parcial' }]);
    expect(fetchMock.mock.calls[1][0]).toBe('http://prueba/api/v1/bodega/entregas/entrega/confirmar');
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ detalles: [{ detalleId: 'd', entregada: 2, observacion: 'Parcial' }] });
  });
  it('permite consultar entrega y kardex para recuperar una respuesta perdida', async () => {
    fetchMock.mockResolvedValue(respuesta([])); await bodegaApi.entrega('e'); await bodegaApi.kardex('i');
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual(['http://prueba/api/v1/bodega/entregas/e', 'http://prueba/api/v1/bodega/insumos/i/kardex']);
  });
  it('no reintenta una mutación si falla la red', async () => {
    fetchMock.mockRejectedValue(new TypeError('sin conexión'));
    await expect(bodegaApi.operar('i', 'aperturas', { cantidad: 1 })).rejects.toMatchObject({ code: 'RED_NO_DISPONIBLE' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it('recorre las páginas de ubicaciones antes de filtrar aulas', async () => {
    fetchMock.mockResolvedValueOnce(respuesta({ items: [{ id: 'b', tipo: 'BODEGA', nombre: 'B' }], total: 2 })).mockResolvedValueOnce(respuesta({ items: [{ id: 'a', tipo: 'AULA', nombre: 'A' }], total: 2 }));
    expect(await laiApi.aulas()).toEqual([{ id: 'a', tipo: 'AULA', nombre: 'A' }]);
    expect(fetchMock.mock.calls[1][0]).toContain('pagina=2&tamano=100');
  });
  it('solicita LAI con fecha efectiva, datos explícitos y clave estable', async () => {
    fetchMock.mockResolvedValue(respuesta({ id: 'g' }, 202));
    const entrada = { aulaId: 'a', fechaCorte: '2026-11-07T17:00:00.000Z', claveIdempotencia: 'estable', administrativos: {}, secciones: [] };
    await laiApi.solicitar(entrada); await laiApi.solicitar(entrada);
    expect(fetchMock.mock.calls[0][0]).toBe('http://prueba/api/v1/lai/generaciones');
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual(entrada);
  });
  it('identifica estados activos y terminales para detener seguimiento', () => {
    expect(trabajoLaiActivo('PENDIENTE')).toBe(true); expect(trabajoLaiActivo('PROCESANDO')).toBe(true);
    for (const estado of ['COMPLETADO', 'FALLIDO', 'CANCELADO']) expect(trabajoLaiActivo(estado)).toBe(false);
  });
  it('descarga el binario XLSX con autorización y nombre UTF8', async () => {
    fetchMock.mockResolvedValue(new Response('archivo', { headers: { 'content-disposition': "attachment; filename*=UTF-8''LAI%20aula.xlsx" } }));
    const resultado = await laiApi.descargar('g');
    expect(resultado.nombre).toBe('LAI aula.xlsx'); expect(await resultado.contenido.text()).toBe('archivo');
    expect(fetchMock.mock.calls[0][0]).toBe('http://prueba/api/v1/lai/generaciones/g/descarga');
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe('Bearer prueba');
  });
  it('expone rechazo de permisos real y su correlación', async () => {
    fetchMock.mockResolvedValue(respuesta({ code: 'PERMISO_DENEGADO', message: 'Sin permiso', correlationId: 'ref' }, 403));
    try { await laiApi.descargar('g'); throw new Error('Debió rechazar'); } catch (e) { expect(mensajeOperacion(e)).toContain('403 · PERMISO_DENEGADO'); expect(mensajeOperacion(e)).toContain('ref'); }
  });
});
