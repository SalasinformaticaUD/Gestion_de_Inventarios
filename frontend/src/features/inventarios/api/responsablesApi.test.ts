import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { responsablesApi as api } from './responsablesApi';
vi.mock('@/config/inventarios', () => ({ inventoryApiUrl: 'http://prueba/api/v1', useInventoryMocks: true }));
vi.mock('@/features/auth/lib/cosmosSession', () => ({ cosmosRequestHeaders: () => ({ Authorization: 'Bearer prueba' }) }));
describe('Responsables y conciliación reales', () => {
  const fetchMock = vi.fn();
  beforeEach(() => { vi.stubGlobal('fetch', fetchMock); fetchMock.mockReset(); });
  afterEach(() => vi.unstubAllGlobals());
  const respuesta = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status });
  it('consulta profesores reales incluso con otras pantallas en modo mock', async () => {
    fetchMock.mockResolvedValue(respuesta({ data: [{ id: 'p', nombre: 'Profesora' }] }));
    expect(await api.profesores()).toEqual([{ id: 'p', nombre: 'Profesora' }]);
    expect(fetchMock.mock.calls[0][0]).toBe('http://prueba/api/v1/profesores-responsables');
    expect(new Headers(fetchMock.mock.calls[0][1].headers).get('Authorization')).toBe('Bearer prueba');
  });
  it('crea y edita exclusivamente el nombre sin enviar actor', async () => {
    fetchMock.mockResolvedValue(respuesta({})); await api.guardarProfesor('Nombre'); await api.guardarProfesor('Nuevo', 'p');
    expect(fetchMock.mock.calls[0][1].method).toBe('POST'); expect(fetchMock.mock.calls[1][1].method).toBe('PATCH');
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ nombre: 'Nuevo' });
  });
  it('consulta versiones históricas sin filtrar vigencia en el cliente', async () => {
    const versiones = [{ id: 'v2', vigenteHasta: null }, { id: 'v1', vigenteHasta: '2026-10-01' }];
    fetchMock.mockResolvedValue(respuesta(versiones)); expect(await api.inventarios('p')).toEqual(versiones);
    expect(fetchMock.mock.calls[0][0]).toContain('/profesores-responsables/p/inventarios');
  });
  it('solicita la clasificación de responsabilidad del servidor', async () => {
    fetchMock.mockResolvedValue(respuesta({ confirmados: [], pendientes: [], inconsistencias: [], bajas: [] })); await api.elementos('p');
    expect(fetchMock.mock.calls[0][0]).toContain('/p/elementos?agrupado=true');
  });
  it('consulta filas literales de una versión concreta', async () => {
    fetchMock.mockResolvedValue(respuesta([{ numeroFila: 1, descripcionLiteral: 'Fuente' }])); await api.filas('v1');
    expect(fetchMock.mock.calls[0][0]).toContain('/inventarios-profesores/v1/filas');
  });
  it('descarga el archivo original autenticado', async () => {
    fetchMock.mockResolvedValue(new Response('xlsx', { headers: { 'content-disposition': "attachment; filename*=UTF-8''Inventario.xlsx" } }));
    expect((await api.original('v1')).nombre).toBe('Inventario.xlsx'); expect(fetchMock.mock.calls[0][0]).toContain('/v1/original/descarga');
  });
  it('envía filtros combinados y página sin opciones vacías', async () => {
    fetchMock.mockResolvedValue(respuesta({ items: [], total: 0 })); await api.pendientes(2, { origen: 'TRASPASO', severidad: 'ALTA', campoFaltante: '', estadoRevision: 'ABIERTA' });
    expect(fetchMock.mock.calls[0][0]).toBe('http://prueba/api/v1/conciliacion/pendientes?pagina=2&tamano=25&origen=TRASPASO&severidad=ALTA&estadoRevision=ABIERTA');
  });
  it('conserva candidatos, regla y alertas sin elegir ganador en el cliente', async () => {
    const conflicto = { candidatos: [{ id: 'a' }, { id: 'b' }], ultimaDecision: { valoresDespues: { regla: 'MULTIPLES_COINCIDENCIAS' } }, alertas: [{ estado: 'ABIERTA', severidad: 'MEDIA' }] };
    fetchMock.mockResolvedValue(respuesta(conflicto)); expect(await api.conflicto('e')).toEqual(conflicto);
  });
  it('resuelve con profesor explícito y justificación sin actor libre', async () => {
    fetchMock.mockResolvedValue(respuesta({})); await api.resolver('e', 'p', 'Contraste de fuentes');
    expect(fetchMock.mock.calls[0][0]).toContain('/conciliacion/conflictos/e/resolver');
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ profesorResponsableId: 'p', justificacion: 'Contraste de fuentes' });
  });
  it('concilia un elemento sin fabricar su estado final', async () => {
    fetchMock.mockResolvedValue(respuesta({ modificado: false, regla: 'SIN_COINCIDENCIAS' }));
    expect(await api.conciliar('e')).toEqual({ modificado: false, regla: 'SIN_COINCIDENCIAS' });
    expect(fetchMock.mock.calls[0][1].body).toBe('{}');
  });
  it('concilia inventario con clave estable y consulta el trabajo publicado', async () => {
    fetchMock.mockResolvedValue(respuesta({ id: 't', estado: 'PENDIENTE' }, 202)); await api.conciliarInventario('v', 'clave'); await api.conciliarInventario('v', 'clave'); await api.trabajo('t');
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ claveIdempotencia: 'clave' }); expect(fetchMock.mock.calls[2][0]).toBe('http://prueba/api/v1/trabajos/t');
  });
  it('expone denegación de administración/permisos sin datos alternativos', async () => {
    fetchMock.mockResolvedValue(respuesta({ code: 'PERMISO_DENEGADO', message: 'Sin permiso', correlationId: 'ref' }, 403));
    await expect(api.profesores()).rejects.toMatchObject({ status: 403, code: 'PERMISO_DENEGADO', correlationId: 'ref' });
  });
  it('no reintenta escrituras tras pérdida de conexión', async () => {
    fetchMock.mockRejectedValue(new TypeError('red')); await expect(api.resolver('e', 'p', 'Motivo')).rejects.toMatchObject({ code: 'RED_NO_DISPONIBLE' }); expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
