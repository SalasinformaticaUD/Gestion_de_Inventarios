import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { criteriosLai, laiApi, type PrevisualizacionLai } from './laiApi';

vi.mock('@/config/inventarios', () => ({ inventoryApiUrl: 'http://prueba/api/v1', useInventoryMocks: true }));
vi.mock('@/features/auth/lib/cosmosSession', () => ({ cosmosRequestHeaders: () => ({ Authorization: 'Bearer prueba' }) }));
const aula = '11111111-1111-4111-8111-111111111111';
const corte = '2026-11-09T12:00:00-05:00';
const vista: PrevisualizacionLai = { aulaId: aula, fechaCorte: '2026-11-09T17:00:00.000Z', filas: [
  { numero: 1, placa: { valor: 'P-1', fuente: 'ELEMENTO' }, descripcion: { valor: '', fuente: 'NO_DISPONIBLE' }, profesorResponsable: { valor: 'Profesora', fuente: 'RESPONSABILIDAD_CONFIRMADA' }, estadoResponsabilidad: 'CONFIRMADO' },
  { numero: 2, placa: { valor: '', fuente: 'NO_DISPONIBLE' }, descripcion: { valor: 'Nombre operativo permitido por el dominio', fuente: 'ELEMENTO' }, profesorResponsable: { valor: '', fuente: 'NO_DISPONIBLE' }, estadoResponsabilidad: 'SIN_FUNCIONARIO' },
], advertencias: [{ codigo: 'DESCRIPCION_OFICIAL_AMBIGUA', filas: [1], placaNormalizada: 'P-1' }, { codigo: 'SIN_PLACA', filas: [2], placaNormalizada: null }] };

describe('Previsualización documental LAI real', () => {
  const fetchMock = vi.fn();
  beforeEach(() => { vi.stubGlobal('fetch', fetchMock); fetchMock.mockReset(); });
  afterEach(() => vi.unstubAllGlobals());
  const respuesta = (datos: unknown, status = 200) => new Response(JSON.stringify(datos), { status });

  it('usa exclusivamente GET /lai/previsualizacion con UUID de aula y corte aunque el modo general use mocks', async () => {
    fetchMock.mockResolvedValue(respuesta(vista)); await laiApi.previsualizar(aula, corte);
    const [url, opciones] = fetchMock.mock.calls[0]; const solicitud = new URL(url);
    expect(solicitud.pathname).toBe('/api/v1/lai/previsualizacion');
    expect(Object.fromEntries(solicitud.searchParams)).toEqual({ aulaId: aula, fechaCorte: '2026-11-09T17:00:00.000Z' });
    expect(opciones.method).toBeUndefined(); expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it('envía la sesión y una correlación por petición', async () => {
    fetchMock.mockResolvedValue(respuesta(vista)); await laiApi.previsualizar(aula, corte);
    const headers = new Headers(fetchMock.mock.calls[0][1].headers);
    expect(headers.get('Authorization')).toBe('Bearer prueba'); expect(headers.get('x-correlation-id')).toBeTruthy();
  });
  it('conserva filas, fuentes, vacíos y advertencias sin sustituirlos por datos del inventario general', async () => {
    fetchMock.mockResolvedValue(respuesta({ data: vista })); const datos = await laiApi.previsualizar(aula, corte);
    expect(datos).toEqual(vista); expect(datos.filas[0].descripcion.valor).toBe('');
    expect(datos.filas[1].profesorResponsable.valor).toBe(''); expect(datos.advertencias).toHaveLength(2);
  });
  it('consulta otro corte sin convertirlo en una consulta de ubicación actual', async () => {
    fetchMock.mockResolvedValue(respuesta(vista)); await laiApi.previsualizar(aula, corte); await laiApi.previsualizar(aula, '2025-01-01T00:00:00Z');
    expect(new URL(fetchMock.mock.calls[1][0]).searchParams.get('fechaCorte')).toBe('2025-01-01T00:00:00.000Z');
    expect(fetchMock.mock.calls.every(([url]) => !url.includes('/elementos'))).toBe(true);
  });
  it('comparte exactamente los criterios normalizados entre previsualización y generación', async () => {
    fetchMock.mockResolvedValue(respuesta(vista)); const criterios = criteriosLai(aula, corte);
    await laiApi.previsualizar(criterios.aulaId, criterios.fechaCorte);
    await laiApi.solicitar({ ...criterios, claveIdempotencia: 'clave', administrativos: {}, secciones: [] });
    const query = Object.fromEntries(new URL(fetchMock.mock.calls[0][0]).searchParams);
    const generado = JSON.parse(fetchMock.mock.calls[1][1].body);
    expect({ aulaId: generado.aulaId, fechaCorte: generado.fechaCorte }).toEqual(query);
  });
  it('rechaza ausencia o invalidez de fecha y el uso de nombre en lugar de UUID antes de consultar', () => {
    expect(() => laiApi.previsualizar(aula, '')).toThrow('fecha de corte');
    expect(() => laiApi.previsualizar(aula, 'no es fecha')).toThrow('fecha de corte');
    expect(() => laiApi.previsualizar('Sala 101', corte)).toThrow('aula válida');
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it('distingue un aula vacía de un error', async () => {
    const vacia = { aulaId: aula, fechaCorte: vista.fechaCorte, filas: [], advertencias: [] };
    fetchMock.mockResolvedValue(respuesta(vacia)); expect(await laiApi.previsualizar(aula, corte)).toEqual(vacia);
  });
  it.each([401, 403, 400])('propaga error HTTP %s sin fallback ni respuesta vacía ficticia', async (status) => {
    fetchMock.mockResolvedValue(respuesta({ code: 'CONSULTA_DENEGADA', message: 'Consulta rechazada', correlationId: 'ref' }, status));
    await expect(laiApi.previsualizar(aula, corte)).rejects.toMatchObject({ status, code: 'CONSULTA_DENEGADA', correlationId: 'ref' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it('no convierte un fallo de red en datos de demostración', async () => {
    fetchMock.mockRejectedValue(new TypeError('red')); await expect(laiApi.previsualizar(aula, corte)).rejects.toMatchObject({ code: 'RED_NO_DISPONIBLE' }); expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it('permite cancelar la consulta al invalidar una previsualización', async () => {
    fetchMock.mockResolvedValue(respuesta(vista)); const controller = new AbortController();
    await laiApi.previsualizar(aula, corte, controller.signal); expect(fetchMock.mock.calls[0][1].signal).toBe(controller.signal);
  });
});
