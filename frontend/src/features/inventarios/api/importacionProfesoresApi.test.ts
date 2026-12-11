import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { importacionProfesoresApi as api, validarMapeoProfesor, type MapeoProfesor } from './importacionProfesoresApi';
vi.mock('@/config/inventarios', () => ({ inventoryApiUrl: 'http://prueba/api/v1', useInventoryMocks: true }));
vi.mock('@/features/auth/lib/cosmosSession', () => ({ cosmosRequestHeaders: () => ({ Authorization: 'Bearer prueba' }) }));
const mapeo: MapeoProfesor = { profesorResponsableId: '11111111-1111-4111-8111-111111111111', fechaFuente: '2026-11-07', hojas: [{ nombre: 'Inventario', filaEncabezado: 3, columnas: { placa: 'A', descripcion: 'C' } }] };
describe('Importación oficial de profesor desde staging', () => {
  const fetchMock = vi.fn();
  beforeEach(() => { vi.stubGlobal('fetch', fetchMock); fetchMock.mockReset(); });
  afterEach(() => vi.unstubAllGlobals());
  const respuesta = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status });
  it('normaliza columnas y conserva mapeo explícito, profesor y fecha', () => {
    expect(validarMapeoProfesor({ ...mapeo, hojas: [{ ...mapeo.hojas[0], columnas: { placa: ' a ', descripcion: 'c' } }] })).toEqual(mapeo);
  });
  it('rechaza fechas inexistentes, IDs inválidos y columnas repetidas', () => {
    expect(() => validarMapeoProfesor({ ...mapeo, fechaFuente: '2026-02-30' })).toThrow('fecha');
    expect(() => validarMapeoProfesor({ ...mapeo, profesorResponsableId: 'inventado' })).toThrow('profesor');
    expect(() => validarMapeoProfesor({ ...mapeo, hojas: [{ ...mapeo.hojas[0], columnas: { placa: 'A', descripcion: 'A' } }] })).toThrow('columnas');
  });
  it('rechaza hojas repetidas, sin nombre y exceso de hojas', () => {
    expect(() => validarMapeoProfesor({ ...mapeo, hojas: [...mapeo.hojas, ...mapeo.hojas] })).toThrow('repita');
    expect(() => validarMapeoProfesor({ ...mapeo, hojas: [{ ...mapeo.hojas[0], nombre: '' }] })).toThrow('hoja');
    expect(() => validarMapeoProfesor({ ...mapeo, hojas: Array(21).fill(mapeo.hojas[0]) })).toThrow('veinte');
  });
  it('carga archivo como IMPORTACION y registra la fuente específica sin actor', async () => {
    fetchMock.mockResolvedValueOnce(respuesta({ id: 'archivo' })).mockResolvedValueOnce(respuesta({ id: 'importacion' }));
    await api.cargar(new File(['xlsx'], 'inventario.xlsx')); await api.crear('archivo', mapeo);
    const form = fetchMock.mock.calls[0][1].body;
    expect(form).toBeInstanceOf(FormData); expect(form.get('tipo')).toBe('IMPORTACION');
    expect(new Headers(fetchMock.mock.calls[0][1].headers).has('Content-Type')).toBe(false);
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ archivoId: 'archivo', fuente: 'INVENTARIO_PROFESOR', opciones: mapeo });
  });
  it('procesa y consulta todas las páginas sin publicación implícita', async () => {
    fetchMock.mockResolvedValue(respuesta({})); await api.procesar('i'); await api.registros('i', 2);
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual(['http://prueba/api/v1/importaciones/i/procesar', 'http://prueba/api/v1/importaciones/i/registros?pagina=2&tamano=50']);
  });
  it('registra decisiones por fila antes de consolidar una selección con clave estable', async () => {
    fetchMock.mockResolvedValue(respuesta({})); await api.decidir('i', 'r', 'CONFIRMAR'); await api.decidir('i', 'invalida', 'OMITIR'); await api.consolidar('i', ['r'], 'clave');
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ decision: 'CONFIRMAR' });
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ decision: 'OMITIR' });
    expect(JSON.parse(fetchMock.mock.calls[2][1].body)).toEqual({ registros: ['r'], claveIdempotencia: 'clave' });
    expect(fetchMock.mock.calls.some(([url]) => url.endsWith('/publicar'))).toBe(false);
  });
  it('consulta el borrador y publica exclusivamente la importación completa por ID', async () => {
    fetchMock.mockResolvedValue(respuesta({})); await api.borrador('i'); await api.publicar('i');
    expect(fetchMock.mock.calls[0][0]).toBe('http://prueba/api/v1/inventarios-profesores/importaciones/i/borrador');
    expect(fetchMock.mock.calls[1][0]).toBe('http://prueba/api/v1/inventarios-profesores/importaciones/i/publicar');
    expect(fetchMock.mock.calls[1][1].body).toBeUndefined();
  });
  it('mantiene en borrador el rechazo por filas aún pendientes', async () => {
    fetchMock.mockResolvedValue(respuesta({ code: 'IMPORTACION_CON_FILAS_PENDIENTES', message: 'Revise todas las filas' }, 409));
    await expect(api.publicar('i')).rejects.toMatchObject({ status: 409, code: 'IMPORTACION_CON_FILAS_PENDIENTES' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it('recupera publicación ya completada del servidor sin crear otra versión', async () => {
    fetchMock.mockResolvedValue(respuesta({ estado: 'PUBLICADO', inventarioPublicadoId: 'version', publicadoEn: '2026-11-07' }));
    expect((await api.borrador('i')).inventarioPublicadoId).toBe('version');
    expect(fetchMock.mock.calls[0][1].method).toBeUndefined();
  });
  it('no reintenta publicación cuya respuesta se pierde', async () => {
    fetchMock.mockRejectedValue(new TypeError('red')); await expect(api.publicar('i')).rejects.toMatchObject({ code: 'RED_NO_DISPONIBLE' }); expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it('conserva errores de autorización y correlación sin fabricar borrador', async () => {
    fetchMock.mockResolvedValue(respuesta({ code: 'AMBITO_GLOBAL_REQUERIDO', message: 'Sin acceso', correlationId: 'ref' }, 403));
    await expect(api.borrador('i')).rejects.toMatchObject({ status: 403, correlationId: 'ref' });
  });
});
