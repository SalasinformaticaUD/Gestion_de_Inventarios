import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { hojasVidaApi as api, type ProcedenciaTecnica } from './hojasVidaApi';
vi.mock('@/config/inventarios', () => ({ inventoryApiUrl: 'http://prueba/api/v1', useInventoryMocks: true }));
vi.mock('@/features/auth/lib/cosmosSession', () => ({ cosmosRequestHeaders: () => ({ Authorization: 'Bearer prueba' }) }));
const elementoId = '11111111-1111-4111-8111-111111111111';
const origen = { nombre: 'Historico.xlsm', sha256: 'a'.repeat(64), hoja: 'Base de Datos', tabla: 'BD', rango: 'A1:AC1155' };
const datos: ProcedenciaTecnica = { elementoId, procedencia: [{ campo: 'serie', valorHistorico: 'SERIE-HISTORICA', registroId: 'registro', importacionId: 'importacion', archivoId: 'xlsx-derivado', versionAdaptador: '1', hoja: 'Base de Datos', fila: 9, consolidadoEn: '2026-11-10T12:00:00Z', origenHistorico: origen }] };
describe('Procedencia histórica de datos técnicos', () => {
  const fetchMock = vi.fn();
  beforeEach(() => { vi.stubGlobal('fetch', fetchMock); fetchMock.mockReset(); });
  afterEach(() => vi.unstubAllGlobals());
  const respuesta = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status });
  it('consulta el endpoint existente por elemento con API real aunque el modo general use mocks', async () => {
    fetchMock.mockResolvedValue(respuesta(datos)); expect(await api.procedenciaTecnica(elementoId)).toEqual(datos);
    expect(fetchMock.mock.calls[0][0]).toBe(`http://prueba/api/v1/hojas-vida/elementos/${elementoId}/procedencia`);
    expect(fetchMock.mock.calls[0][1].method).toBeUndefined(); expect(fetchMock.mock.calls[0][1].body).toBeUndefined();
  });
  it('envía la sesión y correlación sin actor o ámbito fabricado en el cuerpo', async () => {
    fetchMock.mockResolvedValue(respuesta(datos)); await api.procedenciaTecnica(elementoId);
    const headers = new Headers(fetchMock.mock.calls[0][1].headers);
    expect(headers.get('Authorization')).toBe('Bearer prueba'); expect(headers.get('x-correlation-id')).toBeTruthy();
  });
  it('conserva por separado el archivo derivado y los metadatos XLSM originales', async () => {
    fetchMock.mockResolvedValue(respuesta({ data: datos })); const r = await api.procedenciaTecnica(elementoId);
    expect(r.procedencia[0].archivoId).toBe('xlsx-derivado'); expect(r.procedencia[0].origenHistorico).toEqual(origen);
    expect(r.procedencia[0]).toMatchObject({ campo: 'serie', valorHistorico: 'SERIE-HISTORICA', hoja: 'Base de Datos', fila: 9, versionAdaptador: '1' });
  });
  it('no confunde ausencia de procedencia con procedencia manual o con error', async () => {
    fetchMock.mockResolvedValue(respuesta({ elementoId, procedencia: [] }));
    expect(await api.procedenciaTecnica(elementoId)).toEqual({ elementoId, procedencia: [] });
  });
  it('preserva entradas por campo sin deduplicar ni aplicar precedencia en el cliente', async () => {
    const varias = { ...datos, procedencia: [datos.procedencia[0], { ...datos.procedencia[0], campo: 'marca', valorHistorico: 'Marca antigua' }, { ...datos.procedencia[0], registroId: 'otro', valorHistorico: 'Otra serie' }] };
    fetchMock.mockResolvedValue(respuesta(varias)); expect(await api.procedenciaTecnica(elementoId)).toEqual(varias);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it('conserva metadatos ausentes y valores null/vacíos sin inventar datos', async () => {
    const vacios = { ...datos, procedencia: [{ ...datos.procedencia[0], valorHistorico: null, origenHistorico: null }, { ...datos.procedencia[0], campo: 'modelo', valorHistorico: '' }] };
    fetchMock.mockResolvedValue(respuesta(vacios)); expect(await api.procedenciaTecnica(elementoId)).toEqual(vacios);
  });
  it.each([401, 403, 404])('propaga rechazo HTTP %s sin mostrarlo como ausencia de origen', async (status) => {
    fetchMock.mockResolvedValue(respuesta({ code: 'CONSULTA_DENEGADA', message: 'Sin acceso', correlationId: 'ref' }, status));
    await expect(api.procedenciaTecnica(elementoId)).rejects.toMatchObject({ status, code: 'CONSULTA_DENEGADA', correlationId: 'ref' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it('no reintenta ni ofrece muestras si falla la red', async () => {
    fetchMock.mockRejectedValue(new TypeError('red')); await expect(api.procedenciaTecnica(elementoId)).rejects.toMatchObject({ code: 'RED_NO_DISPONIBLE' }); expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it('permite cancelar al cambiar de elemento o desmontar el expediente', async () => {
    fetchMock.mockResolvedValue(respuesta(datos)); const controller = new AbortController(); await api.procedenciaTecnica(elementoId, controller.signal);
    expect(fetchMock.mock.calls[0][1].signal).toBe(controller.signal);
  });
});
