import {readFile} from 'node:fs/promises';
import {createHash,randomUUID} from 'node:crypto';
import {PrismaService} from '../../src/prisma/prisma.service';
import {AuditService} from '../../src/platform/audit/audit.service';
import {AdaptadoresImportacionService} from '../../src/platform/importaciones/adaptadores-importacion.service';
import type {StorageService} from '../../src/platform/storage/storage.service';
import {SolicitudesBajaService} from '../../src/modules/activos/migracion/solicitudes-baja.service';
const postgres=process.env.TEST_DATABASE_URL?describe:describe.skip;
postgres('Baja histórica PostgreSQL exclusivo, lector real y Storage sustituido',()=>{
 let db:PrismaService;
 beforeAll(async()=>{if(process.env.TEST_DATABASE_CONFIRMED!=='true'||!new URL(process.env.TEST_DATABASE_URL!).searchParams.get('schema')?.startsWith('test_activos_'))throw new Error('Use verify:bajas-historicas-db');db=new PrismaService({datasourceUrl:process.env.TEST_DATABASE_URL});await db.$connect();});
 afterAll(async()=>db?.$disconnect());
 it('concurrencia no duplica solicitud y confirmar incorporación conserva vigencia',async()=>{
 const contenido=await readFile('C:/Users/ACER/Downloads/GIF-PR-001-FR-001 Baja portatil (1).pdf');const actorId='admin-baja';
 const archivo=await db.archivoAlmacenado.create({data:{tipo:'IMPORTACION',autorId:actorId,nombreOriginal:'baja.pdf',extension:'.pdf',mime:'application/pdf',sha256:createHash('sha256').update(contenido).digest('hex'),tamanoBytes:contenido.length,rutaLogica:randomUUID()}});
 const ubicacion=await db.ubicacion.create({data:{nombre:'Aula',tipo:'AULA'}});
 const e=await db.elemento.create({data:{nombre:'Portatil',placa:'2022112200000',placaNormalizada:'2022112200000',ubicacionActualId:ubicacion.id,estadoAdministrativo:'VIGENTE',estadoOperativo:'NO_VERIFICADO',estadoObsolescencia:'NO_DETERMINADA',estadoUbicacion:'EN_UBICACION',estadoResponsabilidad:'SIN_FUNCIONARIO'}});
 const s=new SolicitudesBajaService(db,{leerOriginalImportacion:async()=>({archivo,contenido})} as unknown as StorageService,new AuditService(db),new AdaptadoresImportacionService());
 const [i,j]=await Promise.all([s.incorporar(archivo.id,actorId),s.incorporar(archivo.id,actorId)]);expect(i.id).toBe(j.id);
 expect(await db.registroImportacion.count({where:{importacionId:i.id}})).toBe(1);
 const r=await db.registroImportacion.findFirstOrThrow({where:{importacionId:i.id}});
 const confirmado=await db.registroImportacion.update({where:{id:r.id},data:{decision:'CONFIRMAR',decididoPor:actorId}});
 const result=await db.$transaction(tx=>s.consolidar(confirmado,{importacionId:i.id,archivoId:archivo.id,actorId,opciones:i.opciones},tx));
 expect(result.operacionAplicada).toBe(false);const despues=await db.elemento.findUniqueOrThrow({where:{id:e.id}});
 expect(despues.estadoAdministrativo).toBe(e.estadoAdministrativo);expect(despues.vigenteHasta).toBeNull();expect(despues.vigenteDesde).toEqual(e.vigenteDesde);expect(despues.ubicacionActualId).toBe(ubicacion.id);
 });
});
