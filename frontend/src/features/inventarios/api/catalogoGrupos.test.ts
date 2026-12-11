import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { archivosTecnicosApi as api, parametrosCatalogo } from './archivosTecnicosApi';
import { consultaVigente } from '../utils/consultaVigente';
vi.mock('@/config/inventarios', () => ({ inventoryApiUrl: 'http://prueba/api/v1', useInventoryMocks: true }));
vi.mock('@/features/auth/lib/cosmosSession', () => ({ cosmosRequestHeaders: () => ({ Authorization: 'Bearer prueba' }) }));
describe('Cliente del catálogo real de grupos', () => {
  const fetchMock = vi.fn();
  beforeEach(() => { vi.stubGlobal('fetch', fetchMock); fetchMock.mockReset(); });
  afterEach(() => vi.unstubAllGlobals());
  it('busca por nombre y página con sesión real y sin filtros de ámbito inventados', async () => {
    const datos = { items: [{ id: 'g', nombre: 'Microscopios', elementosTotal: 3 }], total: 27, pagina: 2, tamano: 25 };
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ data: datos })));
    const controller = new AbortController();
    expect(await api.grupos(' Micro ', 2, controller.signal)).toEqual(datos);
    expect(fetchMock.mock.calls[0][0]).toBe('http://prueba/api/v1/grupos-similares?pagina=2&tamano=25&buscar=Micro');
    expect(fetchMock.mock.calls[0][1].signal).toBe(controller.signal);
    expect(new Headers(fetchMock.mock.calls[0][1].headers).get('Authorization')).toBe('Bearer prueba');
  });
  it('seleccionar grupo y consultar fotografía solo ejecuta GET, separado de la asociación', async () => {
    fetchMock.mockImplementation(async () => new Response(JSON.stringify({ items: [], total: 0 })));
    const signal = new AbortController().signal;
    await api.fotografias('grupo/seleccionado', 3, signal); await api.fotografia('grupo/seleccionado', 'foto', signal);
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual(['http://prueba/api/v1/grupos-similares/grupo%2Fseleccionado/fotografias?pagina=3&tamano=25', 'http://prueba/api/v1/grupos-similares/grupo%2Fseleccionado/fotografias/foto']);
    expect(fetchMock.mock.calls.every(([, init]) => !init.method)).toBe(true);
    expect(fetchMock.mock.calls.every(([, init]) => init.signal === signal)).toBe(true);
  });
  it('descarga la foto seleccionada por el endpoint autorizado sin usar rutas de almacenamiento', async () => {
    fetchMock.mockResolvedValue(new Response('imagen', { headers: { 'Content-Disposition': "attachment; filename*=UTF-8''foto%20equipo.png" } }));
    const r = await api.descargarFotografia('grupo', 'foto');
    expect(r.nombre).toBe('foto equipo.png'); expect(await r.contenido.text()).toBe('imagen');
    expect(fetchMock.mock.calls[0][0]).toBe('http://prueba/api/v1/grupos-similares/grupo/fotografias/foto/descarga');
    expect(new Headers(fetchMock.mock.calls[0][1].headers).get('Authorization')).toBe('Bearer prueba');
  });
  it.each([403, 404])('conserva rechazo %s y correlación sin repetir la consulta', async (status) => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ code: 'FOTO_NO_VISIBLE', message: 'No disponible', correlationId: 'referencia' }), { status }));
    await expect(api.fotografias('grupo')).rejects.toMatchObject({ status, correlationId: 'referencia' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it.each([[0, 25], [1, 101], [1.5, 25]])('rechaza paginación inválida %j', (pagina, tamano) => expect(() => parametrosCatalogo(pagina, tamano)).toThrow());
  it('rechaza búsquedas demasiado largas', () => expect(() => parametrosCatalogo(1, 25, 'x'.repeat(201))).toThrow());
  it('mantiene la creación y la carga/asociación como escrituras explícitas', async () => {
    fetchMock.mockImplementation(async () => new Response(JSON.stringify({ id: 'real' })));
    await api.crearGrupo('Grupo real', ['e1']); await api.cargarFotografia('real', new File(['img'], 'foto.png', { type: 'image/png' }));
    expect(fetchMock.mock.calls.map(([, init]) => init.method)).toEqual(['POST', 'POST']);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ nombre: 'Grupo real', elementoIds: ['e1'] });
    expect(fetchMock.mock.calls[1][1].body).toBeInstanceOf(FormData);
  });
});
describe('Descarte de respuestas anteriores al cambiar búsqueda, página, grupo o foto', () => {
  function diferida<T>() { let resolver!: (v: T) => void; let rechazar!: (e: Error) => void; const promesa = new Promise<T>((r, j) => { resolver = r; rechazar = j; }); return { resolver, rechazar, promesa }; }
  it('una selección antigua no puede reemplazar el resultado más reciente aunque ignore abort', async () => {
    const antigua = diferida<string>(); const recibir = vi.fn(); const fallar = vi.fn();
    const cancelar = consultaVigente(() => antigua.promesa, recibir, fallar); cancelar();
    consultaVigente(async () => 'grupo nuevo', recibir, fallar); antigua.resolver('grupo anterior');
    await vi.waitFor(() => expect(recibir).toHaveBeenCalledTimes(1));
    expect(recibir).toHaveBeenCalledWith('grupo nuevo'); expect(fallar).not.toHaveBeenCalled();
  });
  it('descarta el error de una consulta cancelada al desmontar', async () => {
    const antigua = diferida<string>(); const fallar = vi.fn(); let signal!: AbortSignal;
    const cancelar = consultaVigente((s) => { signal = s; return antigua.promesa; }, vi.fn(), fallar);
    cancelar(); antigua.rechazar(new Error('tardío')); await new Promise((r) => setTimeout(r, 0));
    expect(signal.aborted).toBe(true); expect(fallar).not.toHaveBeenCalled();
  });
  it('presenta el error de una consulta vigente', async () => {
    const fallar = vi.fn(); consultaVigente(async () => { throw new Error('sin permiso'); }, vi.fn(), fallar);
    await vi.waitFor(() => expect(fallar).toHaveBeenCalledWith(expect.objectContaining({ message: 'sin permiso' })));
  });
  it('captura también una validación síncrona del cliente sin romper el selector', () => {
    const fallar = vi.fn();
    expect(() => consultaVigente(() => { throw new Error('filtro inválido'); }, vi.fn(), fallar)).not.toThrow();
    expect(fallar).toHaveBeenCalledWith(expect.objectContaining({ message: 'filtro inválido' }));
  });
});
