import type { Prisma } from '@prisma/client';
import { SolicitudesHistoricasApiService } from './solicitudes-historicas-api.service';

const entrega = '11111111-1111-4111-8111-111111111111';
const recibe = '22222222-2222-4222-8222-222222222222';
const bien = '33333333-3333-4333-8333-333333333333';
const otroBien = '44444444-4444-4444-8444-444444444444';
const fecha = new Date('2025-03-12T15:00:00Z');
const actor = 'admin';

function escenario(tipo: 'TRASPASO' | 'BAJA') {
  const ids = tipo === 'TRASPASO' ? [bien, otroBien] : [bien];
  const elementos = ids.map(id => ({
    id, vigenteDesde: new Date('2020-01-01'), vigenteHasta: null, estadoAdministrativo: 'VIGENTE',
    estadoUbicacion: 'EN_UBICACION', placaNormalizada: id, datosTecnicos: null, hojaVida: null,
    asignacionesResponsable: [] as object[], asignacionesUbicacion: [], estadosHistoricos: [],
    mantenimientos: [], verificaciones: [] as object[],
  }));
  const solicitud = {
    estado: 'PREPROCESADA', opciones: { revisionResponsables: { profesorEntregaId: entrega, profesorRecibeId: recibe } },
    revisionSoporte: { soporteId: 'soporte', conceptoTecnicoId: 'concepto', fechaEfectiva: fecha, justificacion: 'Soporte cotejado' },
    registros: ids.map(elementoId => ({
      id: elementoId, clasificacion: 'LISTA', decision: 'CONFIRMAR', decididoPor: actor,
      consolidadoEn: new Date(), valoresNormalizados: { elementoId, placaNormalizada: elementoId, cantidad: 1 },
    })),
  };
  const tx = {
    $queryRaw: jest.fn().mockResolvedValue([{ id: bien }]),
    importacion: { findFirst: jest.fn().mockResolvedValue(solicitud) },
    elemento: { findMany: jest.fn().mockResolvedValue(elementos) },
    asignacionResponsable: { findMany: jest.fn().mockResolvedValue(ids.map(elementoId => ({
      elementoId, profesorResponsableId: entrega, vigenteHasta: null,
    }))) },
  };
  const servicio = new SolicitudesHistoricasApiService();
  return { solicitud, elementos, ejecutar: () => servicio.prepararAplicacion(bien, tipo, actor, tx as unknown as Prisma.TransactionClient) };
}

describe('Preparación de la aplicación histórica', () => {
  it('conserva la fecha y entrega el lote completo de un traspaso compatible', async () => {
    const e = escenario('TRASPASO');
    await expect(e.ejecutar()).resolves.toMatchObject({ elementoIds: [bien, otroBien], fechaEfectiva: fecha, hallazgos: [] });
  });

  it('rechaza el lote cuando un bien no se ha consolidado', async () => {
    const e = escenario('TRASPASO');
    e.solicitud.registros[1].decision = 'PENDIENTE';
    await expect(e.ejecutar()).rejects.toMatchObject({ response: { codigo: 'TODOS_LOS_BIENES_DEBEN_ESTAR_CONSOLIDADOS' } });
  });

  it('reporta una asignación posterior y conserva el conjunto en revisión', async () => {
    const e = escenario('TRASPASO');
    e.elementos[1].asignacionesResponsable.push({ id: 'posterior', vigenteDesde: new Date('2025-03-13') });
    await expect(e.ejecutar()).resolves.toMatchObject({ hallazgos: [{
      elementoId: otroBien, motivos: ['RESPONSABILIDAD_TEMPORAL_INCOMPATIBLE'],
    }] });
  });

  it('exige concepto y detecta actividad que contradice la fecha de baja', async () => {
    const e = escenario('BAJA');
    e.solicitud.revisionSoporte.conceptoTecnicoId = '';
    await expect(e.ejecutar()).rejects.toMatchObject({ response: { codigo: 'SOPORTE_HISTORICO_INCOMPLETO' } });
    e.solicitud.revisionSoporte.conceptoTecnicoId = 'concepto';
    await expect(e.ejecutar()).resolves.toMatchObject({ fechaEfectiva: fecha, hallazgos: [] });
    e.elementos[0].verificaciones.push({ id: 'posterior', verificadaEn: new Date('2025-03-13') });
    await expect(e.ejecutar()).resolves.toMatchObject({ hallazgos: [{
      elementoId: bien, motivos: ['ACTIVIDAD_SIMULTANEA_O_POSTERIOR_A_BAJA'],
    }] });
  });
});
