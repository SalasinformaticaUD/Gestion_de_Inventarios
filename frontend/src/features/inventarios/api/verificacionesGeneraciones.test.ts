import { afterEach, describe, expect, it, vi } from 'vitest';
import { evidenciasParaVerificacion } from '../utils/verificaciones';
import { conservarGeneracion, generacionFinalizada, pdfDisponible, validarGeneracionElemento } from '../utils/generacionesIndividuales';
import { hojasVidaApi, type GeneracionHojaVida } from './hojasVidaApi';
import { activosRealesApi } from './activosRealesApi';
import type { EventoTecnico } from './archivosTecnicosApi';
vi.mock('@/config/inventarios', () => ({ inventoryApiUrl: 'http://prueba/api/v1', useInventoryMocks: true }));
vi.mock('@/features/auth/lib/cosmosSession', () => ({ cosmosRequestHeaders: () => ({ Authorization: 'Bearer prueba' }) }));
const elemento = '11111111-1111-4111-8111-111111111111';
const evidencia = (id: string, verificacionId: string | null = null): EventoTecnico => ({ id, tipo: 'EVIDENCIA', verificacionId, secuencia: 1, registradoEn: '2026-11-10', fechaRegistro: '2026-11-10' });
const generacion = (id = 'trabajo-1'): GeneracionHojaVida => ({ id, estado: 'COMPLETADO', resultadoArchivoId: `archivo-${id}`, metadatos: { elementoId: elemento } });
afterEach(() => vi.unstubAllGlobals());
describe('Evidencias de verificaciones', () => {
  it('ofrece únicamente evidencias sin verificación y sin duplicar identificadores', () => {
    const libre = evidencia('libre');
    expect(evidenciasParaVerificacion([libre, libre, evidencia('ocupada', 'v1'), { ...evidencia('observacion'), tipo: 'OBSERVACION' }, { ...evidencia('desconocida'), verificacionId: undefined }])).toEqual([libre]);
  });
  it('no impone la restricción de mantenimiento que el contrato de verificación no exige', () => {
    const soporte = { ...evidencia('soporte'), mantenimientoId: 'm1' };
    expect(evidenciasParaVerificacion([soporte])).toEqual([soporte]);
  });
  it('envía las evidencias seleccionadas y propaga el conflicto sin repetir la creación', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: { code: 'EVIDENCIA_NO_DISPONIBLE', message: 'No disponible' } }), { status: 409 }));
    vi.stubGlobal('fetch', fetchMock);
    const entrada = { ubicacionObservadaId: elemento, estadoAdministrativo: 'VIGENTE' as const, estadoOperativo: 'FUNCIONANDO' as const, estadoObsolescencia: 'NO_DETERMINADA' as const, estadoUbicacion: 'EN_UBICACION' as const, estadoResponsabilidad: 'SIN_FUNCIONARIO' as const, evidenciaIds: [elemento] };
    await expect(activosRealesApi.verificar(elemento, entrada)).rejects.toMatchObject({ status: 409 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual(entrada);
  });
});
describe('Nuevas instantáneas individuales y resultados anteriores', () => {
  it('conserva el PDF anterior al añadir una nueva generación', () => {
    const anterior = generacion(); const historial = [anterior];
    expect(conservarGeneracion(historial, generacion('trabajo-2'))).toEqual([anterior, generacion('trabajo-2')]);
    expect(historial).toEqual([anterior]);
  });
  it('actualiza un trabajo consultado sin duplicarlo ni reemplazar otros resultados', () => {
    const anterior = generacion(); const pendiente = { ...generacion('trabajo-2'), estado: 'PENDIENTE' as const };
    expect(conservarGeneracion([anterior, pendiente], generacion('trabajo-2'))).toEqual([anterior, generacion('trabajo-2')]);
  });
  it.each(['COMPLETADO', 'FALLIDO', 'CANCELADO'] as const)('permite preparar otra solicitud al terminar en %s', (estado) => {
    expect(generacionFinalizada({ ...generacion(), estado })).toBe(true);
  });
  it.each(['PENDIENTE', 'PROCESANDO'] as const)('no trata %s como un resultado final', (estado) => {
    expect(generacionFinalizada({ ...generacion(), estado })).toBe(false);
  });
  it('solo ofrece descarga cuando el trabajo completó y tiene archivo', () => {
    expect(pdfDisponible(generacion())).toBe(true);
    expect(pdfDisponible({ ...generacion(), resultadoArchivoId: null })).toBe(false);
    expect(pdfDisponible({ ...generacion(), estado: 'FALLIDO' })).toBe(false);
  });
  it('rechaza respuestas de otro elemento o sin identidad documental', () => {
    expect(validarGeneracionElemento(generacion(), elemento)).toEqual(generacion());
    expect(() => validarGeneracionElemento(generacion(), 'otro')).toThrow('no corresponde');
    expect(() => validarGeneracionElemento({ ...generacion(), metadatos: undefined }, elemento)).toThrow('no corresponde');
  });
  it('conserva la clave al reintentar y permite otra para una nueva instantánea explícita', async () => {
    const fetchMock = vi.fn().mockImplementation(async () => new Response(JSON.stringify(generacion())));
    vi.stubGlobal('fetch', fetchMock);
    await hojasVidaApi.generarIndividual(elemento, 'primera');
    await hojasVidaApi.generarIndividual(elemento, 'primera');
    await hojasVidaApi.generarIndividual(elemento, 'nueva');
    expect(fetchMock.mock.calls.map(([, init]) => JSON.parse(init.body).solicitud.claveIdempotencia)).toEqual(['primera', 'primera', 'nueva']);
  });
  it('consulta el identificador conocido con una señal de cancelación, sin volver a crear', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ data: generacion() })));
    vi.stubGlobal('fetch', fetchMock); const controlador = new AbortController();
    expect(await hojasVidaApi.consultar('trabajo-1', controlador.signal)).toEqual(generacion());
    expect(fetchMock.mock.calls[0][1].signal).toBe(controlador.signal);
    expect(fetchMock.mock.calls[0][0]).toBe('http://prueba/api/v1/documentos/generaciones/trabajo-1');
    expect(fetchMock.mock.calls[0][1].method).toBeUndefined();
  });
});
