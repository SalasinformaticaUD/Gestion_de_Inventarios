import { readFile } from 'node:fs/promises';
import { leerSolicitudTraspaso } from './leer-solicitud-traspaso';
import JSZip from 'jszip';
describe('Solicitud institucional Word (archivo real)', () => {
  it('extrae 57 bienes distintos, fecha solicitud y personas sin aplicar operación', async () => {
    const r = await leerSolicitudTraspaso(await readFile('C:/Users/ACER/Downloads/306 GIF-PR-005-FR-008.docx'));
    expect(r.bienes).toHaveLength(57); expect(new Set(r.bienes.map(b => b.placaOriginal)).size).toBe(57);
    expect(r.fechaSolicitudOriginal).toBe('23/04/2025'); expect(r.fechaEfectiva).toBeNull();
    expect(r.personasLiterales.join(' ')).toContain('jbenitez@udistrital.edu.co');
    expect(r.bienes[0]).toMatchObject({ tabla: 2, fila: 2, placaOriginal: '2023032200102' });
    expect(r.faltantes).toContain('EVIDENCIA_FIRMADA_VERIFICADA');
  });
  it('sin secciones conserva faltantes visibles', async () => {
    const z = new JSZip(); z.file('word/document.xml','<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:p><w:t>Solicitud</w:t></w:p></w:document>');
    const r = await leerSolicitudTraspaso(await z.generateAsync({type:'nodebuffer'}));
    expect(r.bienes).toEqual([]); expect(r.fechaSolicitudOriginal).toBeNull(); expect(r.faltantes).toContain('TABLA_BIENES_NO_RECONOCIDA');
  });
  it('rechaza entidades externas', async () => { const z=new JSZip(); z.file('word/document.xml','<!DOCTYPE x><x/>'); await expect(leerSolicitudTraspaso(await z.generateAsync({type:'nodebuffer'}))).rejects.toThrow(); });
  it('rechaza tamaño excesivo', async () => { await expect(leerSolicitudTraspaso(Buffer.alloc(10_000_001))).rejects.toThrow(); });
});

import { SolicitudesTraspasoService } from './solicitudes-traspaso.service';
import type { PrismaService } from '../../../prisma/prisma.service';
import type { StorageService } from '../../../platform/storage/storage.service';
import type { AuditService } from '../../../platform/audit/audit.service';
import type { AdaptadoresImportacionService } from '../../../platform/importaciones/adaptadores-importacion.service';
import type { Prisma, RegistroImportacion } from '@prisma/client';
describe('Consolidar solicitud no equivale a aplicar (DB simulada)', () => {
  const service = new SolicitudesTraspasoService({} as PrismaService, {} as StorageService, {} as AuditService, {} as AdaptadoresImportacionService);
  const contexto = { importacionId: 'i', archivoId: 'a', actorId: 'actor', opciones: {} };
  const registro = { id: 'r', importacionId: 'i', clasificacion: 'LISTA', decision: 'CONFIRMAR', decididoPor: 'actor', hoja: 'tabla/2', fila: 2, valoresNormalizados: { elementoId: 'e', placaNormalizada: '123' } } as unknown as RegistroImportacion;
  it('devuelve pendiente evidencia sin escribir activos', async () => {
    const tx = { $queryRaw: jest.fn().mockResolvedValue([]), elemento: { findMany: jest.fn().mockResolvedValue([{ id: 'e' }]) } };
    expect(await service.consolidar(registro, contexto, tx as unknown as Prisma.TransactionClient)).toMatchObject({ estado: 'PENDIENTE_EVIDENCIA', operacionAplicada: false, elementoId: 'e' });
  });
  it('rechaza correspondencia que cambió', async () => {
    await expect(service.consolidar(registro, contexto, { $queryRaw: async () => [], elemento: { findMany: async () => [{ id: 'otro' }] } } as unknown as Prisma.TransactionClient)).rejects.toThrow();
  });
  it('exige decisión del actor', async () => { await expect(service.consolidar({ ...registro, decididoPor: 'otro' }, contexto, {} as Prisma.TransactionClient)).rejects.toThrow(); });
});
