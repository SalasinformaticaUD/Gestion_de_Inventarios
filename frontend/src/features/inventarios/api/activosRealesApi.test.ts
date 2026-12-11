import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { activosRealesApi as api, consultaActivosReales, restaurarConsultaActivos, ESTADOS_ACTIVOS } from './activosRealesApi';
vi.mock('@/config/inventarios', () => ({ inventoryApiUrl: 'http://prueba/api/v1', useInventoryMocks: true }));
vi.mock('@/features/auth/lib/cosmosSession', () => ({ cosmosRequestHeaders: () => ({ Authorization: 'Bearer prueba' }) }));
const uuid = '11111111-1111-4111-8111-111111111111';
describe('Inventario y ubicaciones con contratos reales', () => {
  const fetchMock = vi.fn();
  beforeEach(() => { vi.stubGlobal('fetch', fetchMock); fetchMock.mockReset(); });
  afterEach(() => vi.unstubAllGlobals());
  const respuesta = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status });
  it('lista el resumen real sin fabricar estados operativos, categoría o responsable', async () => {
    const r = { items: [{ id: uuid, nombre: 'Equipo', placa: null, ubicacionActualId: uuid, estadoAdministrativo: 'VIGENTE', estadoUbicacion: 'EN_UBICACION' }], total: 1, pagina: 1, tamano: 25 };
    fetchMock.mockResolvedValue(respuesta({ data: r })); expect(await api.listar({})).toEqual(r);
    expect(fetchMock.mock.calls[0][0]).toBe('http://prueba/api/v1/elementos?pagina=1&tamano=25');
    expect(new Headers(fetchMock.mock.calls[0][1].headers).get('Authorization')).toBe('Bearer prueba');
  });
  it('envía filtros combinados por los nombres publicados y excluye campos de demostración', () => {
    const filtros = { buscar: ' equipo ', placa: 'P-1', aulaId: uuid, ubicacionId: uuid, profesorId: uuid, estado: 'FUNCIONANDO', aula: 'Sala ficticia', aulasAutorizadas: ['nombre'] };
    expect(Object.fromEntries(new URLSearchParams(consultaActivosReales(filtros, 2, 50)))).toEqual({ pagina: '2', tamano: '50', buscar: 'equipo', placa: 'P-1', aulaId: uuid, ubicacionId: uuid, profesorId: uuid, estado: 'FUNCIONANDO' });
  });
  it('rechaza paginación excesiva, UUID incorrecto y estados antiguos antes de consultar', () => {
    expect(() => consultaActivosReales({}, 0, 25)).toThrow('página'); expect(() => consultaActivosReales({}, 1, 101)).toThrow('100');
    expect(() => consultaActivosReales({ profesorId: 'Martha' }, 1, 25)).toThrow('UUID');
    expect(() => consultaActivosReales({ estado: 'OPERATIVO' }, 1, 25)).toThrow('estado');
  });
  it('usa los estados del dominio en lugar de ACTIVO, OPERATIVO o FUERA_DE_SERVICIO', () => {
    expect(ESTADOS_ACTIVOS.administrativo).toEqual(['VIGENTE', 'DADO_DE_BAJA']);
    expect(ESTADOS_ACTIVOS.operativo).toContain('FUNCIONANDO_CON_NOVEDAD'); expect(ESTADOS_ACTIVOS.operativo).not.toContain('OPERATIVO');
  });
  it('recupera filtros y página al volver del detalle sin incluir ámbitos locales ni datos', () => {
    expect(restaurarConsultaActivos(JSON.stringify({ filtros: { aulaId: uuid, estado: 'VIGENTE', aulasAutorizadas: ['otra'], aula: 'Nombre antiguo' }, pagina: 3, tamano: 50 }))).toEqual({ filtros: { aulaId: uuid, estado: 'VIGENTE' }, pagina: 3, tamano: 50 });
  });
  it('descarta filtros guardados corruptos o con estados y tamaños inválidos', () => {
    expect(restaurarConsultaActivos('mal JSON')).toBeNull();
    expect(restaurarConsultaActivos(JSON.stringify({ filtros: { estado: 'ACTIVO' }, pagina: 1, tamano: 25 }))).toBeNull();
    expect(restaurarConsultaActivos(JSON.stringify({ filtros: {}, pagina: 1, tamano: 1000 }))).toBeNull();
  });
  it('consulta el detalle con sus estados, ubicación y profesor actuales', async () => {
    const detalle = { id: uuid, estados: { operativo: 'DANADO' }, ubicacionActual: { id: uuid, nombre: 'Aula' }, responsableActual: { id: 'p', nombre: 'Profesor' } };
    fetchMock.mockResolvedValue(respuesta(detalle)); expect(await api.detalle(uuid)).toEqual(detalle);
  });
  it('crea con ubicacionId y conserva la placa original sin enviar actor, responsable o estado de ubicación', async () => {
    fetchMock.mockResolvedValue(respuesta({ id: uuid }, 201));
    await api.crear({ nombre: 'Equipo', ubicacionId: uuid, placa: ' ud- 01 ', atributosTecnicos: { serie: 'serie' }, ...{ actorId: 'suplantado', responsable: 'profesor', categoria: 'ficticia', estadoUbicacion: 'PENDIENTE' } });
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ nombre: 'Equipo', ubicacionId: uuid, placa: ' ud- 01 ', atributosTecnicos: { serie: 'serie' } });
  });
  it('permite alta sin placa y placa eliminada explícitamente con null', async () => {
    fetchMock.mockResolvedValue(respuesta({ id: uuid })); await api.crear({ nombre: 'Sin placa', ubicacionId: uuid }); await api.editar(uuid, { placa: null });
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ nombre: 'Sin placa', ubicacionId: uuid });
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ placa: null });
  });
  it('limita PATCH a los campos publicados, preservando vigencia, ubicación y responsabilidad', async () => {
    fetchMock.mockResolvedValue(respuesta({ id: uuid }));
    await api.editar(uuid, { nombre: 'Nombre', estadoOperativo: 'DANADO', estadoObsolescencia: 'OBSOLETO_FUNCIONAL', ...{ ubicacionId: 'otra', profesorId: 'otro', estadoAdministrativo: 'DADO_DE_BAJA', actorId: 'suplantado', observaciones: 'texto' } });
    expect(fetchMock.mock.calls[0][1].method).toBe('PATCH');
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ nombre: 'Nombre', estadoOperativo: 'DANADO', estadoObsolescencia: 'OBSOLETO_FUNCIONAL' });
  });
  it('registra observación como evento propio en lugar de sobrescribir el elemento', async () => {
    fetchMock.mockResolvedValue(respuesta({})); await api.observar(uuid, 'Hallazgo');
    expect(fetchMock.mock.calls[0][0]).toContain(`/elementos/${uuid}/observaciones`); expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ texto: 'Hallazgo' });
  });
  it('registra verificación con estados observados en el contrato dedicado', async () => {
    fetchMock.mockResolvedValue(respuesta({})); const entrada = { ubicacionObservadaId: uuid, estadoAdministrativo: 'VIGENTE' as const, estadoOperativo: 'FUNCIONANDO' as const, estadoObsolescencia: 'NO_DETERMINADA' as const, estadoUbicacion: 'EN_UBICACION' as const, estadoResponsabilidad: 'SIN_FUNCIONARIO' as const, evidenciaIds: [] };
    await api.verificar(uuid, entrada); expect(fetchMock.mock.calls[0][0]).toContain('/verificaciones'); expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual(entrada);
  });
  it('recorre todas las páginas autorizadas del catálogo sin truncar a 25 o 100', async () => {
    fetchMock.mockResolvedValueOnce(respuesta({ items: [{ id: '1', nombre: 'Aula 1' }], total: 2 })).mockResolvedValueOnce(respuesta({ items: [{ id: '2', nombre: 'Aula 2' }], total: 2 }));
    expect((await api.catalogoUbicaciones()).map((u) => u.id)).toEqual(['1', '2']); expect(fetchMock.mock.calls[1][0]).toContain('pagina=2&tamano=100');
  });
  it('crea ubicación por tipo real y renombra sin modificar tipo ni historia', async () => {
    fetchMock.mockResolvedValue(respuesta({ id: uuid })); await api.crearUbicacion('Laboratorio', 'LABORATORIO'); await api.renombrarUbicacion(uuid, 'Laboratorio nuevo');
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ nombre: 'Laboratorio', tipo: 'LABORATORIO' });
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ nombre: 'Laboratorio nuevo' });
  });
  it.each([['PLACA_DUPLICADA', 409], ['ELEMENTO_NO_ENCONTRADO', 404], ['CAMPO_REQUERIDO', 400], ['AMBITO_AULA_INSUFICIENTE', 403]] as const)('muestra %s sin inventar datos ni reintentar', async (code, status) => {
    fetchMock.mockResolvedValue(respuesta({ code, message: 'Rechazado', correlationId: 'ref' }, status));
    await expect(api.crear({ nombre: 'Equipo', ubicacionId: uuid })).rejects.toMatchObject({ code, status, correlationId: 'ref' }); expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it('no reintenta alta con pérdida de respuesta y permite cancelar consultas', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('red')); await expect(api.crear({ nombre: 'Equipo', ubicacionId: uuid })).rejects.toMatchObject({ code: 'RED_NO_DISPONIBLE' }); expect(fetchMock).toHaveBeenCalledTimes(1);
    fetchMock.mockResolvedValue(respuesta({ items: [], total: 0 })); const abort = new AbortController(); await api.listar({}, 1, 25, abort.signal); expect(fetchMock.mock.calls[1][1].signal).toBe(abort.signal);
  });
});
