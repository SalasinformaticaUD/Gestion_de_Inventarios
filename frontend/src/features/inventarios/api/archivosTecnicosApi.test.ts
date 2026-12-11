import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { archivosTecnicosApi as api, validarArchivoTecnico } from './archivosTecnicosApi';
import { hojasVidaApi } from './hojasVidaApi';
vi.mock('@/config/inventarios', () => ({ inventoryApiUrl: 'http://prueba/api/v1', useInventoryMocks: true }));
vi.mock('@/features/auth/lib/cosmosSession', () => ({ cosmosRequestHeaders: () => ({ Authorization: 'Bearer prueba' }) }));
describe('Fotografías y expediente técnico real', () => {
  const fetchMock = vi.fn();
  beforeEach(() => { vi.stubGlobal('fetch', fetchMock); fetchMock.mockReset(); });
  afterEach(() => vi.unstubAllGlobals());
  const respuesta = (datos: unknown, status = 200) => new Response(JSON.stringify(datos), { status });
  it('crea un grupo con miembros explícitos sin actor ni categoría inventada', async () => {
    fetchMock.mockResolvedValue(respuesta({ id: 'grupo' }, 201));
    await api.crearGrupo('Instrumentos', ['a', 'b']);
    expect(fetchMock.mock.calls[0][0]).toBe('http://prueba/api/v1/grupos-similares');
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ nombre: 'Instrumentos', elementoIds: ['a', 'b'] });
  });
  it('carga fotografía en el endpoint que guarda y asocia sin doble POST', async () => {
    fetchMock.mockResolvedValue(respuesta({ id: 'foto' }));
    await api.cargarFotografia('grupo', new File(['imagen'], 'foto.png', { type: 'image/png' }));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe('http://prueba/api/v1/grupos-similares/grupo/fotografias/archivos');
    const opciones = fetchMock.mock.calls[0][1];
    expect(opciones.body).toBeInstanceOf(FormData); expect(opciones.body.get('archivo').name).toBe('foto.png');
    expect(new Headers(opciones.headers).has('Content-Type')).toBe(false);
    expect(new Headers(opciones.headers).get('Authorization')).toBe('Bearer prueba');
  });
  it('rechaza fotografía no imagen antes de llamar al servidor', async () => {
    await expect(api.cargarFotografia('g', new File(['texto'], 'archivo.txt', { type: 'text/plain' }))).rejects.toThrow('imagen');
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it('rechaza archivos vacíos y mayores de 10 MB', () => {
    expect(() => validarArchivoTecnico(new File([], 'vacio.pdf'))).toThrow('10 MB');
    expect(() => validarArchivoTecnico(new File([new Uint8Array(10 * 1024 * 1024 + 1)], 'grande.pdf'))).toThrow('10 MB');
  });
  it('consulta metadatos del grupo/foto indicados', async () => {
    fetchMock.mockResolvedValue(respuesta({ data: { fotografiaId: 'f' } }));
    expect(await api.fotografia('g', 'f')).toEqual({ fotografiaId: 'f' });
    expect(fetchMock.mock.calls[0][0]).toBe('http://prueba/api/v1/grupos-similares/g/fotografias/f');
  });
  it('descarga fotografía autenticada como binario con nombre UTF8', async () => {
    fetchMock.mockResolvedValue(new Response('imagen', { headers: { 'content-disposition': "attachment; filename*=UTF-8''Fotograf%C3%ADa.png" } }));
    const archivo = await api.descargarFotografia('g', 'f');
    expect(archivo.nombre).toBe('Fotografía.png'); expect(await archivo.contenido.text()).toBe('imagen');
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe('Bearer prueba');
  });
  it('conserva rechazo de lectura de Storage y su correlación', async () => {
    fetchMock.mockResolvedValue(respuesta({ code: 'FOTOGRAFIA_ALMACENADA_NO_ENCONTRADA', message: 'Sin acceso', correlationId: 'ref' }, 404));
    await expect(api.descargarFotografia('g', 'f')).rejects.toMatchObject({ status: 404, code: 'FOTOGRAFIA_ALMACENADA_NO_ENCONTRADA', correlationId: 'ref' });
  });
  it('consulta el historial real sin reordenar su secuencia', async () => {
    const eventos = [{ id: 'a', tipo: 'VERIFICACION', secuencia: 2 }, { id: 'b', tipo: 'EVIDENCIA', secuencia: 1 }];
    fetchMock.mockResolvedValue(respuesta(eventos)); expect(await api.historial('e')).toEqual(eventos);
  });
  it('carga evidencia por el endpoint transaccional publicado', async () => {
    fetchMock.mockResolvedValue(respuesta({ id: 'ev' }));
    await api.cargarEvidencia('e', new File(['pdf'], 'acta.pdf', { type: 'application/pdf' }));
    expect(fetchMock.mock.calls[0][0]).toBe('http://prueba/api/v1/elementos/e/evidencias/archivos');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it('no reintenta una carga cuya respuesta se pierde', async () => {
    fetchMock.mockRejectedValue(new TypeError('red'));
    await expect(api.cargarEvidencia('e', new File(['pdf'], 'acta.pdf'))).rejects.toMatchObject({ code: 'RED_NO_DISPONIBLE' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it('consulta otra página del catálogo de elementos sin truncarlo a cien', async () => {
    fetchMock.mockResolvedValue(respuesta({ items: [], total: 201 })); await hojasVidaApi.listarElementos('instrumento', 3);
    expect(fetchMock.mock.calls[0][0]).toBe('http://prueba/api/v1/elementos?pagina=3&tamano=100&buscar=instrumento');
  });
});
