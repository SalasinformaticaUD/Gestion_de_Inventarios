import { readFile } from 'node:fs/promises';
import { leerSolicitudBaja } from './leer-solicitud-baja';
describe('PDF institucional real',()=>{
  it('extrae un bien y conserva solicitud/aprobación por separado',async()=>{
    const r=await leerSolicitudBaja(await readFile('C:/Users/ACER/Downloads/GIF-PR-001-FR-001 Baja portatil (1).pdf'));
    expect(r.bienes).toHaveLength(1);expect(r.bienes[0]).toMatchObject({placaOriginal:'2022112200000',cantidad:1,descripcion:'Portatil DELL vostro 14300',conceptoTecnico:'Alexander Diaz / Juan Duarte',pagina:1});
    expect(r.bienes[0].observaciones).toBe('BATERIA DAÑADA Y SIN TORNILLOS, SOPORTE DE PANTALLA SIN TORNILLOS');
    expect(r.fechaSolicitudOriginal).toBe('03/11/2026');expect(r.fechaAprobacionPlantilla).toBe('28/09/2023');expect(r.fechaEfectiva).toBeNull();
    expect(r.personasLiterales.join(' ')).toContain('JAIME ANTONIO BENITEZ');
  });
  it('rechaza formato ajeno',async()=>{await expect(leerSolicitudBaja(Buffer.from('no es PDF'))).rejects.toThrow();});
});

import { createHash } from 'node:crypto';
import { SolicitudesBajaService } from './solicitudes-baja.service';
import type { PrismaService } from '../../../prisma/prisma.service';
import type { StorageService } from '../../../platform/storage/storage.service';
import type { AuditService } from '../../../platform/audit/audit.service';
import type { AdaptadoresImportacionService } from '../../../platform/importaciones/adaptadores-importacion.service';
describe('Incorporar baja (PDF real, DB/Storage sustituidos)',()=>{
  it('conserva original, coincidencia, procedencia y reimportación sin escribir activos',async()=>{
    const contenido=await readFile('C:/Users/ACER/Downloads/GIF-PR-001-FR-001 Baja portatil (1).pdf');
    let solicitud:unknown=null;
    const tx={$queryRaw:jest.fn().mockResolvedValue([]),importacion:{findFirst:jest.fn(async()=>solicitud),create:jest.fn(async({data})=>{solicitud={id:'i',...data};return solicitud;})},elemento:{findMany:jest.fn().mockResolvedValue([{id:'e',placaNormalizada:'2022112200000'}])},registroImportacion:{create:jest.fn()}};
    const storage={leer:jest.fn(),leerOriginalImportacion:jest.fn().mockResolvedValue({archivo:{tipo:'IMPORTACION',autorId:'actor',extension:'.pdf',sha256:createHash('sha256').update(contenido).digest('hex')},contenido})};
    const audit={registrar:jest.fn()};const db={$transaction:async(fn:(t:typeof tx)=>unknown)=>fn(tx)};
    const s=new SolicitudesBajaService(db as unknown as PrismaService,storage as unknown as StorageService,audit as unknown as AuditService,{} as AdaptadoresImportacionService);
    storage.leer.mockImplementation(storage.leerOriginalImportacion);
    const usuario={id:'actor',administrador:true,permisos:new Set<string>(),aulas:new Set<string>(),bodegas:new Set<string>()};
    await s.incorporar('archivo','actor',usuario);await s.incorporar('archivo','actor',usuario);
    expect(storage.leer).toHaveBeenCalledWith('archivo','actor',usuario);
    expect(tx.importacion.create).toHaveBeenCalledTimes(1);expect(tx.registroImportacion.create).toHaveBeenCalledTimes(1);
    expect(tx.registroImportacion.create).toHaveBeenCalledWith({data:expect.objectContaining({hoja:'pdf/pagina/1/tabla/1',clasificacion:'LISTA',valoresOriginales:expect.objectContaining({cantidad:1,placaOriginal:'2022112200000'})})});
    expect(tx.importacion.create).toHaveBeenCalledWith({data:expect.objectContaining({archivoId:'archivo',fuente:'SOLICITUD_BAJA_HISTORICA',opciones:expect.objectContaining({aplicacionPermitida:false})})});
  });
});
