import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { hojasVidaApi as api } from './hojasVidaApi';
import { cambiosMantenimiento, evidenciasParaMantenimiento } from '../utils/mantenimientos';
import type { EventoTecnico } from './archivosTecnicosApi';
import type { MantenimientoHojaVida } from './hojasVidaApi';

vi.mock('@/config/inventarios', () => ({ inventoryApiUrl: 'http://prueba/api/v1', useInventoryMocks: true }));
vi.mock('@/features/auth/lib/cosmosSession', () => ({ cosmosRequestHeaders: () => ({ Authorization: 'Bearer prueba' }) }));
const entrada = { tipo: 'PREVENTIVO', descripcion: 'Limpieza', responsable: 'Técnico', realizadoEn: '2026-11-09T12:00:00Z' };
const mantenimiento: MantenimientoHojaVida = { ...entrada, id: 'm', resultado: null, evidencias: [] };
const evidencia = (id: string, verificacionId: string | null = null): EventoTecnico => ({ id, tipo: 'EVIDENCIA', verificacionId, secuencia: 1, registradoEn: '2026-11-09', fechaRegistro: '2026-11-09', nombre: `${id}.pdf` });

describe('Mantenimientos: selección, corrección y procedencia', () => {
  const fetchMock = vi.fn();
  beforeEach(() => { vi.stubGlobal('fetch', fetchMock); fetchMock.mockReset(); });
  afterEach(() => vi.unstubAllGlobals());
  const respuesta = (datos: unknown, status = 200) => new Response(JSON.stringify(datos), { status });

  it('crea con las evidencias seleccionadas sin sustituirlas por una lista vacía', async () => {
    fetchMock.mockResolvedValue(respuesta({ id: 'm' }, 201));
    await api.crearMantenimiento('elemento', { ...entrada, evidenciaIds: ['ev-1', 'ev-2'] });
    expect(fetchMock.mock.calls[0][0]).toBe('http://prueba/api/v1/elementos/elemento/mantenimientos');
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ ...entrada, evidenciaIds: ['ev-1', 'ev-2'] });
    expect(new Headers(fetchMock.mock.calls[0][1].headers).get('Authorization')).toBe('Bearer prueba');
  });
  it('conserva compatibilidad para mantenimiento sin evidencia', async () => {
    fetchMock.mockResolvedValue(respuesta({ id: 'm' })); await api.crearMantenimiento('e', entrada);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).evidenciaIds).toEqual([]);
  });
  it('consulta los vínculos de evidencia del listado real', async () => {
    const lista = [{ ...mantenimiento, evidencias: [{ id: 'ev', nombre: 'acta.pdf', referenciaAlmacenamiento: 'archivo' }] }];
    fetchMock.mockResolvedValue(respuesta({ data: lista })); expect(await api.mantenimientos('e')).toEqual(lista);
  });
  it('excluye evidencias de verificaciones, otros mantenimientos y eventos ajenos al tipo', () => {
    const eventos = [evidencia('libre'), evidencia('verificada', 'v'), evidencia('ocupada'), { ...evidencia('estado'), tipo: 'ESTADO' }];
    const lista = [{ ...mantenimiento, evidencias: [{ id: 'ocupada', nombre: 'ocupada.pdf', referenciaAlmacenamiento: 'archivo' }] }];
    expect(evidenciasParaMantenimiento(eventos, lista).map((e) => e.id)).toEqual(['libre']);
  });
  it('no ofrece evidencia si falta el dato de verificación ni si desconoce vínculos', () => {
    expect(evidenciasParaMantenimiento([{ ...evidencia('ev'), verificacionId: undefined }], [])).toEqual([]);
    expect(evidenciasParaMantenimiento([evidencia('ev')], [{ ...mantenimiento, evidencias: undefined }])).toEqual([]);
  });
  it('no duplica una evidencia al construir las candidatas', () => {
    expect(evidenciasParaMantenimiento([evidencia('ev'), evidencia('ev')], [])).toHaveLength(1);
  });
  it('prepara únicamente campos modificados y permite descripción sin rellenar un resultado ausente', () => {
    expect(cambiosMantenimiento(mantenimiento, ' Limpieza completa ', '')).toEqual({ descripcion: 'Limpieza completa' });
    expect(cambiosMantenimiento(mantenimiento, 'Limpieza', 'Equipo revisado')).toEqual({ resultado: 'Equipo revisado' });
  });
  it('rechaza correcciones sin cambios y borrado de valores existentes', () => {
    expect(() => cambiosMantenimiento(mantenimiento, 'Limpieza', '')).toThrow('No hay cambios');
    expect(() => cambiosMantenimiento(mantenimiento, ' ', 'OK')).toThrow('no permite borrar');
    expect(() => cambiosMantenimiento({ ...mantenimiento, resultado: 'Operativo' }, 'Limpieza', '')).toThrow('no permite borrar');
  });
  it('PATCH solo transporta descripción/resultado y excluye cualquier campo ajeno', async () => {
    fetchMock.mockResolvedValue(respuesta({ id: 'm' }));
    await api.corregirMantenimiento('m', { descripcion: ' Corregida ', resultado: ' Revisado ', ...{ actorId: 'suplantado', realizadoEn: 'otra fecha', estadoOperativoResultante: 'DANADO', evidenciaIds: ['otra'] } });
    expect(fetchMock.mock.calls[0][0]).toBe('http://prueba/api/v1/mantenimientos/m');
    expect(fetchMock.mock.calls[0][1].method).toBe('PATCH');
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ descripcion: 'Corregida', resultado: 'Revisado' });
  });
  it('valida corrección vacía antes de llamar al backend', async () => {
    await expect(api.corregirMantenimiento('m', {})).rejects.toThrow('no vacío');
    await expect(api.corregirMantenimiento('m', { resultado: ' ' })).rejects.toThrow('no vacío');
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it('consulta procedencia importada conservando archivo, hoja, fila y versión', async () => {
    const datos = { mantenimientoId: 'm', procedencia: { registroId: 'r', importacionId: 'i', archivoId: 'a', fuente: 'MANTENIMIENTO', versionAdaptador: '1', hoja: 'Histórico', fila: 9, consolidadoEn: '2026-11-09T12:00:00Z' } };
    fetchMock.mockResolvedValue(respuesta({ data: datos }));
    expect(await api.procedenciaMantenimiento('m')).toEqual(datos);
    expect(fetchMock.mock.calls[0][0]).toBe('http://prueba/api/v1/mantenimientos/m/procedencia');
    expect(fetchMock.mock.calls[0][1].method).toBeUndefined();
  });
  it('distingue procedencia nula de error de acceso', async () => {
    fetchMock.mockResolvedValueOnce(respuesta({ mantenimientoId: 'm', procedencia: null })).mockResolvedValueOnce(respuesta({ code: 'AMBITO_AULA_INSUFICIENTE', message: 'Sin acceso', correlationId: 'ref' }, 403));
    expect((await api.procedenciaMantenimiento('m')).procedencia).toBeNull();
    await expect(api.procedenciaMantenimiento('m')).rejects.toMatchObject({ status: 403, code: 'AMBITO_AULA_INSUFICIENTE', correlationId: 'ref' });
  });
  it('propaga disponibilidad concurrente rechazada por el servidor sin reintentar crear', async () => {
    fetchMock.mockResolvedValue(respuesta({ code: 'EVIDENCIA_NO_DISPONIBLE', message: 'Evidencia ya asociada' }, 409));
    await expect(api.crearMantenimiento('e', { ...entrada, evidenciaIds: ['ev'] })).rejects.toMatchObject({ status: 409, code: 'EVIDENCIA_NO_DISPONIBLE' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it('propaga mantenimiento inexistente sin inventar procedencia', async () => {
    fetchMock.mockResolvedValue(respuesta({ code: 'MANTENIMIENTO_NO_ENCONTRADO' }, 404));
    await expect(api.procedenciaMantenimiento('m')).rejects.toMatchObject({ status: 404 });
  });
  it('no reintenta una corrección tras perder la respuesta', async () => {
    fetchMock.mockRejectedValue(new TypeError('red'));
    await expect(api.corregirMantenimiento('m', { descripcion: 'Corregida' })).rejects.toMatchObject({ code: 'RED_NO_DISPONIBLE' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
