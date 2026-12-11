import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { seguimientoRealApi as api, contextoAlerta, contextoNotificacion, enlaceNotificacion, puedeReconocerFallo } from './seguimientoRealApi';
vi.mock('@/config/inventarios', () => ({ inventoryApiUrl: 'http://prueba/api/v1', useInventoryMocks: true }));
vi.mock('@/features/auth/lib/cosmosSession', () => ({ cosmosRequestHeaders: () => ({ Authorization: 'Bearer prueba' }) }));
describe('Alertas y notificaciones reales', () => {
  const fetchMock = vi.fn();
  const respuesta = (datos: unknown, status = 200) => new Response(JSON.stringify(datos), { status });
  beforeEach(() => { vi.stubGlobal('fetch', fetchMock); fetchMock.mockReset(); });
  afterEach(() => vi.unstubAllGlobals());
  it('consulta la lista real con filtros exactos sin fabricar ámbito ni paginación', async () => {
    fetchMock.mockResolvedValue(respuesta({ data: [] }));
    expect(await api.alertas({ estado: 'ABIERTA', tipo: 'RESPONSABLE_MULTIPLE', severidad: 'ALTA', ambito: 'aula-uuid' })).toEqual([]);
    expect(fetchMock.mock.calls[0][0]).toBe('http://prueba/api/v1/alertas?estado=ABIERTA&tipo=RESPONSABLE_MULTIPLE&severidad=ALTA&ambito=aula-uuid');
    expect(new Headers(fetchMock.mock.calls[0][1].headers).get('Authorization')).toBe('Bearer prueba');
  });
  it('omite filtros vacíos y parámetros de autoridad o usuario ajenos al contrato', async () => {
    fetchMock.mockResolvedValue(respuesta([])); await api.alertas({ estado: '', tipo: '', ...{ actorId: 'otro', administrador: 'true' } });
    expect(fetchMock.mock.calls[0][0]).toBe('http://prueba/api/v1/alertas');
  });
  it('permite notificaciones personales aunque la consulta administrativa sea rechazada', async () => {
    fetchMock.mockImplementation((url: string) => Promise.resolve(url.includes('/alertas') ? respuesta({ code: 'ADMINISTRACION_GLOBAL_REQUERIDA', message: 'Sin permiso global' }, 403) : respuesta([{ id: 'n', tipo: 'EVENTO', leidaEn: null }])));
    const [alertas, notificaciones] = await Promise.allSettled([api.alertas(), api.notificaciones()]);
    expect(alertas.status).toBe('rejected'); expect(notificaciones).toMatchObject({ status: 'fulfilled', value: [{ id: 'n', tipo: 'EVENTO', leidaEn: null }] });
  });
  it('no transforma un error de acceso en una lista vacía', async () => {
    fetchMock.mockResolvedValue(respuesta({ code: 'TOKEN_REQUERIDO', message: 'Inicie sesión', correlationId: 'ref' }, 401));
    await expect(api.notificaciones()).rejects.toMatchObject({ status: 401, code: 'TOKEN_REQUERIDO', correlationId: 'ref' });
  });
  it('reconoce exclusivamente una alerta ABIERTA de TRABAJO_FALLIDO', () => {
    expect(puedeReconocerFallo({ tipo: 'TRABAJO_FALLIDO', estado: 'ABIERTA' })).toBe(true);
    expect(puedeReconocerFallo({ tipo: 'TRABAJO_FALLIDO', estado: 'RESUELTA' })).toBe(false);
    expect(puedeReconocerFallo({ tipo: 'CONFLICTO_TEMPORAL', estado: 'ABIERTA' })).toBe(false);
  });
  it('usa POST /resolver sin cuerpo ni una acción genérica o reintento de trabajo', async () => {
    fetchMock.mockResolvedValue(respuesta({ id: 'a', estado: 'RESUELTA' }));
    await api.reconocerFallo({ id: 'a', tipo: 'TRABAJO_FALLIDO', estado: 'ABIERTA' });
    expect(fetchMock.mock.calls[0][0]).toBe('http://prueba/api/v1/alertas/a/resolver');
    expect(fetchMock.mock.calls[0][1].method).toBe('POST'); expect(fetchMock.mock.calls[0][1].body).toBeUndefined(); expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it('no ofrece resolución genérica a conflictos ni alertas ya resueltas', async () => {
    await expect(api.reconocerFallo({ id: 'a', tipo: 'RESPONSABLE_MULTIPLE', estado: 'ABIERTA' })).rejects.toThrow('módulo de origen');
    await expect(api.reconocerFallo({ id: 'a', tipo: 'TRABAJO_FALLIDO', estado: 'RESUELTA' })).rejects.toThrow('resuelta');
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it('orienta al módulo real sin inventar una ruta de detalle de trabajo o conflicto', () => {
    expect(contextoAlerta({ tipo: 'RESPONSABLE_MULTIPLE', recursoTipo: 'Elemento', recursoId: 'e' })?.href).toBe('/inventarios/responsables');
    expect(contextoAlerta({ tipo: 'TRABAJO_FALLIDO', recursoTipo: 'Trabajo', recursoId: 't' })?.href).toBe('/inventarios/trabajos');
    expect(contextoAlerta({ tipo: 'OTRO', recursoTipo: 'Desconocido', recursoId: 'x' })).toBeNull();
  });
  it('consulta lectura y tipo por el contrato del destinatario, no por usuario enviado', async () => {
    fetchMock.mockResolvedValue(respuesta([])); await api.notificaciones({ leida: 'false', tipo: 'DOCUMENTO_LISTO', ...{ usuarioId: 'ajeno', audiencia: 'GLOBAL' } });
    expect(fetchMock.mock.calls[0][0]).toBe('http://prueba/api/v1/notificaciones?leida=false&tipo=DOCUMENTO_LISTO');
  });
  it('conserva leidaEn y enlace sin títulos, mensajes o estados inventados', async () => {
    const n = { id: 'n', tipo: 'EVENTO', enlace: '/inventarios/documentos', creadoEn: '2026-11-10T15:00:00Z', leidaEn: null };
    fetchMock.mockResolvedValue(respuesta([n])); expect(await api.notificaciones()).toEqual([n]);
  });
  it('marca una notificación con PATCH y conserva el DTO de lectura, distinto del evento', async () => {
    const lectura = { notificacionId: 'n', usuarioId: 'actual', leidaEn: '2026-11-10T15:01:00Z' };
    fetchMock.mockResolvedValue(respuesta(lectura)); expect(await api.marcarLeida('n')).toEqual(lectura);
    expect(fetchMock.mock.calls[0][0]).toBe('http://prueba/api/v1/notificaciones/n/leida'); expect(fetchMock.mock.calls[0][1].method).toBe('PATCH'); expect(fetchMock.mock.calls[0][1].body).toBeUndefined();
  });
  it('marca todas mediante una sola petición colectiva sin restringirla al filtro visible', async () => {
    fetchMock.mockResolvedValue(respuesta({ actualizadas: 7 })); expect(await api.marcarTodasLeidas()).toEqual({ actualizadas: 7 });
    expect(fetchMock).toHaveBeenCalledTimes(1); expect(fetchMock.mock.calls[0][0]).toBe('http://prueba/api/v1/notificaciones/leer-todas'); expect(fetchMock.mock.calls[0][1].method).toBe('PATCH');
  });
  it('admite que no haya ninguna pendiente y conserva el recuento del servidor', async () => {
    fetchMock.mockResolvedValue(respuesta({ actualizadas: 0 })); expect((await api.marcarTodasLeidas()).actualizadas).toBe(0);
  });
  it('conserva contexto relativo legítimo con query y fragmento', () => {
    expect(enlaceNotificacion('/inventarios/movimientos?id=uno#novedad')).toBe('/inventarios/movimientos?id=uno#novedad');
  });
  it('abre módulos existentes para los enlaces de detalle publicados por Movimientos y Entregas', () => {
    expect(contextoNotificacion('/inventarios/movimientos/movimiento-id')?.href).toBe('/inventarios/movimientos');
    expect(contextoNotificacion('/inventarios/bodega/entregas/entrega-id')?.href).toBe('/inventarios/bodega');
  });
  it('no ofrece navegación a destinos internos desconocidos ni externos', () => {
    expect(contextoNotificacion('/inventarios/modulo-inexistente')).toBeNull();
    expect(contextoNotificacion('https://ajeno.example/')).toBeNull();
    expect(contextoNotificacion('/inventarios/documentos')?.href).toBe('/inventarios/documentos');
  });
  it.each(['https://ajeno.example/', '//ajeno.example/', 'javascript:alert(1)', '/inventarios/../../fuera', '/inventarios/%2e%2e/fuera', '/inventarios/\\ajeno', '/inventarios/\nfuera'])('rechaza contexto inseguro o fuera del aplicativo: %s', (enlace) => {
    expect(enlaceNotificacion(enlace)).toBeNull();
  });
  it('no reintenta una mutación si se pierde la respuesta', async () => {
    fetchMock.mockRejectedValue(new TypeError('red')); await expect(api.marcarLeida('n')).rejects.toMatchObject({ code: 'RED_NO_DISPONIBLE' }); expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it('propaga rechazo de propiedad y mantenimiento de alertas desde el módulo de origen', async () => {
    fetchMock.mockResolvedValueOnce(respuesta({ code: 'NOTIFICACION_SIN_PERMISO', message: 'Ajena' }, 403)).mockResolvedValueOnce(respuesta({ code: 'RESOLVER_DESDE_MODULO_ORIGEN', message: 'Rechazada' }, 400));
    await expect(api.marcarLeida('ajena')).rejects.toMatchObject({ status: 403 });
    await expect(api.reconocerFallo({ id: 'a', tipo: 'TRABAJO_FALLIDO', estado: 'ABIERTA' })).rejects.toMatchObject({ status: 400, code: 'RESOLVER_DESDE_MODULO_ORIGEN' });
  });
  it('permite cancelar cada bandeja por separado', async () => {
    fetchMock.mockResolvedValue(respuesta([])); const a = new AbortController(); const n = new AbortController(); await api.alertas({}, a.signal); await api.notificaciones({}, n.signal);
    expect(fetchMock.mock.calls[0][1].signal).toBe(a.signal); expect(fetchMock.mock.calls[1][1].signal).toBe(n.signal);
  });
});
