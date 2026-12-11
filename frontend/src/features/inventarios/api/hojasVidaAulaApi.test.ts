import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { hojasVidaAulaApi as api, loteEnCurso, type LoteHojasVida } from './hojasVidaAulaApi';
vi.mock('@/config/inventarios', () => ({ inventoryApiUrl: 'http://prueba/api/v1', useInventoryMocks: true }));
vi.mock('@/features/auth/lib/cosmosSession', () => ({ cosmosRequestHeaders: () => ({ Authorization: 'Bearer prueba' }) }));
describe('Hojas de vida por aula', () => {
  const fetchMock = vi.fn();
  beforeEach(() => { vi.stubGlobal('fetch', fetchMock); fetchMock.mockReset(); });
  afterEach(() => vi.unstubAllGlobals());
  const respuesta = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status });
  it('consulta previsualización real sin iniciar trabajos', async () => {
    fetchMock.mockResolvedValue(respuesta({ documentos: [], excluidos: [] })); await api.previsualizar('aula');
    expect(fetchMock.mock.calls[0][0]).toBe('http://prueba/api/v1/hojas-vida/previsualizacion-lote?aulaId=aula');
    expect(fetchMock.mock.calls[0][1].method).toBeUndefined();
  });
  it('solicita el adaptador por aula con clave estable, sin actor ni trabajos individuales desde el cliente', async () => {
    fetchMock.mockResolvedValue(respuesta({ id: 'lote' }, 202)); await api.generar('a', 'clave'); await api.generar('a', 'clave');
    expect(fetchMock.mock.calls[0][0]).toBe('http://prueba/api/v1/documentos/generaciones');
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ tipo: 'HOJA_VIDA', solicitud: { aulaId: 'a', claveIdempotencia: 'clave' } });
    expect(new Headers(fetchMock.mock.calls[0][1].headers).get('Authorization')).toBe('Bearer prueba');
  });
  it('conserva resultados individuales y exclusiones del servidor', async () => {
    const lote = { id: 'l', totales: { generados: 1, fallidos: 1 }, resultados: [{ id: 'h1', estado: 'COMPLETADO' }, { id: 'h2', estado: 'FALLIDO' }], excluidos: [{ elementoId: 'e', motivos: ['SIN_PLACA'] }] };
    fetchMock.mockResolvedValue(respuesta({ data: lote })); expect(await api.consultar('l')).toEqual(lote);
  });
  it('rechaza un ID de generación individual como lote', async () => {
    fetchMock.mockResolvedValue(respuesta({ id: 'individual', estado: 'COMPLETADO' }));
    await expect(api.consultar('individual')).rejects.toThrow('no corresponde');
  });
  it('detiene seguimiento de resultados finales y de trabajos fallidos', () => {
    const lote = (estado: string, estadoResultado: string) => ({ estado, estadoResultado }) as LoteHojasVida;
    expect(loteEnCurso(lote('PROCESANDO', 'EN_CURSO'))).toBe(true);
    expect(loteEnCurso(lote('PENDIENTE', 'EN_CURSO'))).toBe(true);
    expect(loteEnCurso(lote('FALLIDO', 'EN_CURSO'))).toBe(false);
    expect(loteEnCurso(lote('COMPLETADO', 'COMPLETO'))).toBe(false);
  });
  it('descarga un hijo como PDF autenticado, nunca el lote como ZIP', async () => {
    fetchMock.mockResolvedValue(new Response('pdf', { headers: { 'content-disposition': 'attachment; filename="elemento.pdf"' } }));
    const archivo = await api.descargar('hijo'); expect(archivo.nombre).toBe('elemento.pdf');
    expect(fetchMock.mock.calls[0][0]).toBe('http://prueba/api/v1/documentos/generaciones/hijo/descarga');
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe('Bearer prueba');
  });
  it('expone límites y permisos del servidor sin reintentar mutaciones', async () => {
    fetchMock.mockResolvedValue(respuesta({ code: 'LOTE_HOJA_VIDA_MAXIMO_100_ELEMENTOS', message: 'Máximo 100' }, 400));
    await expect(api.generar('a', 'k')).rejects.toMatchObject({ status: 400, code: 'LOTE_HOJA_VIDA_MAXIMO_100_ELEMENTOS' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
