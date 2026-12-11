import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { importacionBodegaApi as api, type MapeoBodega, type RegistroBodega } from './importacionBodegaApi';
import { errorImportacion, puedeConfirmar, puedeConsolidar, validarArchivoBodega, validarMapeoBodega, trabajoActivo } from '../utils/importacionBodega';
import { InventariosApiError } from './inventariosApi';

vi.mock('@/features/auth/lib/cosmosSession', () => ({ cosmosRequestHeaders: () => ({ Authorization: 'Bearer prueba' }) }));
vi.mock('@/config/inventarios', () => ({ inventoryApiUrl: 'http://prueba/api/v1', useInventoryMocks: true }));
const mapeo: MapeoBodega = { categoriaId: '11111111-1111-4111-8111-111111111111', hojas: [{ nombre: 'Apertura', filaEncabezado: 1,
  columnas: { nombre: 'A', marca: 'B', presentacion: 'C', factorUnidades: 'D', existenciasCerradas: 'E', unidadesSueltas: 'F' } }] };
const fila: RegistroBodega = { id: 'fila', hoja: 'Apertura', fila: 2, clasificacion: 'LISTA', motivos: [], valoresOriginales: {},
  valoresNormalizados: { nombre: 'Marcador' }, decision: 'PENDIENTE', consolidadoEn: null, errorCodigo: null, resultado: null };

describe('Conexión real de importación de bodega', () => {
  const fetchMock = vi.fn();
  beforeEach(() => { vi.stubGlobal('fetch', fetchMock); fetchMock.mockReset(); });
  afterEach(() => vi.unstubAllGlobals());
  const respuesta = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

  it('usa la API incluso si las demás pantallas están configuradas con mocks', async () => {
    fetchMock.mockResolvedValue(respuesta([{ id: mapeo.categoriaId, nombre: 'Papelería' }]));
    expect(await api.categorias()).toEqual([{ id: mapeo.categoriaId, nombre: 'Papelería' }]);
    expect(fetchMock.mock.calls[0][0]).toBe('http://prueba/api/v1/bodega/categorias');
    expect(new Headers(fetchMock.mock.calls[0][1].headers).get('Authorization')).toBe('Bearer prueba');
  });
  it('envía archivo multipart y mapeo explícito sin actor del cuerpo', async () => {
    fetchMock.mockResolvedValueOnce(respuesta({ id: 'archivo' })).mockResolvedValueOnce(respuesta({ id: 'importacion' }));
    const archivo = new File(['contenido de prueba'], 'apertura.xlsx');
    await api.cargar(archivo); await api.crear('archivo', mapeo);
    const carga = fetchMock.mock.calls[0][1];
    expect(carga.body).toBeInstanceOf(FormData); expect(carga.body.get('tipo')).toBe('IMPORTACION');
    expect(carga.body.get('archivo').name).toBe('apertura.xlsx');
    expect(new Headers(carga.headers).has('Content-Type')).toBe(false);
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ archivoId: 'archivo', fuente: 'INVENTARIO_BODEGA', opciones: mapeo });
  });
  it('conecta procesamiento, filas, decisión, consolidación y consulta de trabajo/insumo', async () => {
    fetchMock.mockResolvedValue(respuesta({}));
    await api.procesar('importacion'); await api.registros('importacion', 2, 'EN_CONFLICTO');
    await api.decidir('importacion', 'fila', 'CONFIRMAR'); await api.consolidar('importacion', ['fila'], 'clave-estable');
    await api.trabajo('trabajo'); await api.insumo('insumo');
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      'http://prueba/api/v1/importaciones/importacion/procesar',
      'http://prueba/api/v1/importaciones/importacion/registros?pagina=2&tamano=50&clasificacion=EN_CONFLICTO',
      'http://prueba/api/v1/importaciones/importacion/registros/fila/decision',
      'http://prueba/api/v1/importaciones/importacion/consolidar', 'http://prueba/api/v1/trabajos/trabajo', 'http://prueba/api/v1/bodega/insumos/insumo',
    ]);
    expect(JSON.parse(fetchMock.mock.calls[3][1].body)).toEqual({ registros: ['fila'], claveIdempotencia: 'clave-estable' });
  });
  it('conserva la respuesta paginada/envuelta y el AbortSignal', async () => {
    const pagina = { items: [fila], total: 82, pagina: 1, tamano: 50 };
    fetchMock.mockResolvedValue(respuesta({ data: pagina })); const controller = new AbortController();
    expect(await api.registros('importacion', 1, undefined, controller.signal)).toEqual(pagina);
    expect(fetchMock.mock.calls[0][1].signal).toBe(controller.signal);
  });
  it.each([401, 403, 409])('expone error HTTP %i y correlación sin inventar éxito', async (status) => {
    fetchMock.mockResolvedValue(respuesta({ code: 'ERROR_SERVIDOR', message: 'Operación rechazada', correlationId: 'referencia' }, status));
    await expect(api.consolidar('importacion', ['fila'], 'clave')).rejects.toMatchObject({ status, code: 'ERROR_SERVIDOR', correlationId: 'referencia' });
  });
  it('expone el fallo de red y admite reintentar con la misma clave de lote', async () => {
    fetchMock.mockRejectedValueOnce(new Error('sin conexión')).mockResolvedValueOnce(respuesta({ id: 'trabajo', estado: 'PENDIENTE' }));
    await expect(api.consolidar('importacion', ['fila'], 'misma-clave')).rejects.toMatchObject({ code: 'RED_NO_DISPONIBLE' });
    await api.consolidar('importacion', ['fila'], 'misma-clave');
    expect(fetchMock.mock.calls[0][1].body).toBe(fetchMock.mock.calls[1][1].body);
  });
});

describe('Reglas de la pantalla de importación', () => {
  it('normaliza columnas y omite marca si no se declaró', () => {
    const entrada = { ...mapeo, hojas: [{ ...mapeo.hojas[0], columnas: { ...mapeo.hojas[0].columnas, nombre: ' a ', marca: '' } }] };
    expect(validarMapeoBodega(entrada).hojas[0].columnas).toEqual({ nombre: 'A', presentacion: 'C', factorUnidades: 'D', existenciasCerradas: 'E', unidadesSueltas: 'F' });
  });
  it.each([
    { categoriaId: '' }, { hojas: [] }, { hojas: [{ ...mapeo.hojas[0], filaEncabezado: 0 }] },
    { hojas: [{ ...mapeo.hojas[0], columnas: { ...mapeo.hojas[0].columnas, nombre: 'B' } }] },
    { hojas: [mapeo.hojas[0], mapeo.hojas[0]] },
  ])('rechaza mapeos inválidos: %j', (cambio) => { expect(() => validarMapeoBodega({ ...mapeo, ...cambio })).toThrow(); });
  it('rechaza formatos/tamaños incompatibles antes de cargar', () => {
    for (const archivo of [null, { name: 'x.xls', size: 10 }, { name: 'x.xlsx', size: 0 }, { name: 'x.xlsx', size: 11 * 1024 * 1024 }]) expect(() => validarArchivoBodega(archivo)).toThrow();
    expect(() => validarArchivoBodega({ name: 'Apertura.XLSX', size: 100 })).not.toThrow();
  });
  it('solo consolida filas LISTA confirmadas y nunca vuelve a seleccionar consolidadas', () => {
    expect(puedeConfirmar(fila)).toBe(true); expect(puedeConsolidar(fila)).toBe(false);
    expect(puedeConsolidar({ ...fila, decision: 'CONFIRMAR' })).toBe(true);
    for (const clasificacion of ['INCOMPLETA', 'DUPLICADA', 'EN_CONFLICTO', 'NO_RECONOCIDA'] as const) expect(puedeConsolidar({ ...fila, decision: 'CONFIRMAR', clasificacion })).toBe(false);
    expect(puedeConsolidar({ ...fila, decision: 'CONFIRMAR', consolidadoEn: '2026-11-07' })).toBe(false);
    expect(puedeConsolidar({ ...fila, decision: 'OMITIR' })).toBe(false);
  });
  it('un trabajo terminado no convierte automáticamente una fila fallida en consolidada', () => {
    expect(trabajoActivo({ id: 'job', estado: 'COMPLETADO', progreso: 100 })).toBe(false);
    const fallida = { ...fila, decision: 'CONFIRMAR' as const, errorCodigo: 'CONSOLIDACION_FILA_FALLIDA' };
    expect(fallida.consolidadoEn).toBeNull(); expect(puedeConsolidar(fallida)).toBe(true);
    expect(trabajoActivo({ id: 'job', estado: 'PROCESANDO', progreso: 50 })).toBe(true);
  });
  it('explica autorización y conserva la referencia para soporte', () => {
    expect(errorImportacion(new InventariosApiError(403, 'PERMISO_INSUFICIENTE', 'Denegado', 'corr-1'))).toContain('administración global');
    expect(errorImportacion(new InventariosApiError(401, 'TOKEN_REQUERIDO', 'Denegado', 'corr-1'))).toContain('Inicie sesión');
    expect(errorImportacion(new InventariosApiError(409, 'CONFLICTO', 'Conflicto', 'corr-1'))).toContain('corr-1');
  });
});
