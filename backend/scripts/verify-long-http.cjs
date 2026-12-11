require('dotenv').config();
const assert=require('node:assert/strict');const {randomUUID}=require('node:crypto');const {spawnSync}=require('node:child_process');const {mkdtemp,rm}=require('node:fs/promises');const {join,resolve}=require('node:path');const {tmpdir}=require('node:os');const {PrismaClient}=require('@prisma/client');const {Test}=require('@nestjs/testing');const request=require('supertest');
async function main(){
 const base=process.env.TEST_DATABASE_URL||process.env.DATABASE_URL;const admin=new PrismaClient({datasourceUrl:base});const schema='test_http_jobs_'+randomUUID().replaceAll('-','');const url=new URL(base);url.searchParams.set('schema',schema);const carpeta=await mkdtemp(join(tmpdir(),'http-jobs-'));let app,creado=false;
 try{
  await admin.$executeRawUnsafe(`CREATE SCHEMA "${schema}"`);creado=true;
  const m=spawnSync(process.execPath,[require.resolve('prisma/build/index.js'),'migrate','deploy'],{env:{...process.env,DATABASE_URL:url.toString()},encoding:'utf8'});assert.equal(m.status,0,m.stderr);
  process.env.DATABASE_URL=url.toString();process.env.STORAGE_ROOT=carpeta;process.env.COSMOS_AUTH_REQUIRED='false';
  const {AppModule}=require('../dist/app.module');const {PrismaService}=require('../dist/prisma/prisma.service');const {StorageService}=require('../dist/platform/storage/storage.service');
  const {CosmosJwtService}=require('../dist/platform/auth/cosmos-jwt.service');
  const {UnauthorizedException}=require('@nestjs/common');
  const aulas=[]; const identidades={};
  const modulo=await Test.createTestingModule({imports:[AppModule]}).overrideProvider(CosmosJwtService).useValue({activo:()=>true,verificar:async token=>{
    if(!identidades[token]) throw new UnauthorizedException({codigo:'JWT_INVALIDO'});
    return identidades[token];
  }}).compile();const {JobsWorker}=require('../dist/platform/jobs/jobs.worker');const worker=modulo.get(JobsWorker);worker.onApplicationBootstrap=()=>{};app=modulo.createNestApplication();require('../dist/configure-app').configureApp(app);await app.init();const db=app.get(PrismaService),storage=app.get(StorageService);


  identidades.admin={id:'admin',administrador:true,permisos:new Set(),aulas:new Set(),bodegas:new Set()};
  identidades.otro={id:'otro',administrador:true,permisos:new Set(),aulas:new Set(),bodegas:new Set()};
  const http=request(app.getHttpServer());const {setTimeout:esperar}=require('node:timers/promises');
  const profesor=await db.profesorResponsable.create({data:{nombre:'Responsable de control'}});
  const elementos=[];for(let i=0;i<20;i++)elementos.push(await db.elemento.create({data:{nombre:'Equipo '+i,placa:'JOB'+i,placaNormalizada:'JOB'+i,estadoAdministrativo:'VIGENTE',estadoOperativo:'FUNCIONANDO',estadoObsolescencia:'NO_DETERMINADA',estadoUbicacion:'EN_UBICACION',estadoResponsabilidad:'PENDIENTE'}}));
  const inventario=await db.inventarioProfesor.create({data:{profesorResponsableId:profesor.id,version:1,referenciaArchivo:'control',fechaFuente:new Date(),autorId:'admin',filas:{create:elementos.map((e,i)=>({numeroFila:i+1,placa:e.placa,placaNormalizada:e.placaNormalizada,descripcionLiteral:e.nombre}))}}});
  await http.post('/api/v1/conciliacion/inventarios/'+inventario.id).auth('admin',{type:'bearer'}).send({claveIdempotencia:123}).expect(400);
  await http.post('/api/v1/inventarios-profesores').auth('admin',{type:'bearer'}).send({filas:Array.from({length:101},()=>({}))}).expect(400);
  const respuesta=await http.post('/api/v1/conciliacion/inventarios/'+inventario.id).auth('admin',{type:'bearer'}).send({}).expect(202);
  assert.equal(respuesta.body.estado,'PENDIENTE');assert.equal(await db.auditoriaEvento.count({where:{entidad:'Conciliacion'}}),0);
  const repetida=await http.post('/api/v1/conciliacion/inventarios/'+inventario.id).auth('admin',{type:'bearer'}).send({}).expect(202);assert.equal(repetida.body.id,respuesta.body.id);
  await http.get('/api/v1/trabajos/'+respuesta.body.id).auth('otro',{type:'bearer'}).expect(404);
  const lote=await http.post('/api/v1/documentos/generaciones/lote').auth('admin',{type:'bearer'}).send({solicitudes:[{tipo:'NO_EXISTE'},{tipo:'OTRO_INVALIDO'}]}).expect(202);
  assert.equal(lote.body.estado,'PENDIENTE');assert.equal(await db.generacionDocumento.count(),0);
  const {Workbook}=require('exceljs');const libro=new Workbook();const hoja=libro.addWorksheet('Datos');hoja.addRow(['Placa']);hoja.addRow(['JOB0']);
  const archivo=await storage.guardar({tipo:'IMPORTACION',autorId:'admin',nombreOriginal:'control.xlsx',contenido:Buffer.from(await libro.xlsx.writeBuffer())});
  const imp=await db.importacion.create({data:{archivoId:archivo.id,fuente:'CONTROL',autorId:'admin',estado:'PREPROCESADA',opciones:{}}});
  const fila=await db.registroImportacion.create({data:{importacionId:imp.id,hoja:'Datos',fila:2,valoresOriginales:{A:'JOB0'},valoresNormalizados:{},clasificacion:'LISTA',motivos:[]}});
  const decisiones=await http.post('/api/v1/importaciones/'+imp.id+'/decisiones').auth('admin',{type:'bearer'}).send({registros:[fila.id],decision:'OMITIR'}).expect(202);
  assert.equal((await db.registroImportacion.findUniqueOrThrow({where:{id:fila.id}})).decision,'PENDIENTE');
  const trabajos=[respuesta.body.id,lote.body.id,decisiones.body.id];let pulsos=0;
  const inicio=Date.now();while(Date.now()-inicio<30000){
    await worker.ejecutarUnaVez();await http.get('/api/v1/health').expect(200);pulsos++;
    const estados=await db.trabajo.findMany({where:{id:{in:trabajos}}});
    assert(!estados.some(t=>t.estado==='FALLIDO'),'Trabajo fallido');
    if(estados.every(t=>t.estado==='COMPLETADO'))break;await esperar(20);
  }
  for(const id of trabajos)assert.equal((await db.trabajo.findUniqueOrThrow({where:{id}})).estado,'COMPLETADO');
  const resultado=(await http.get('/api/v1/trabajos/'+respuesta.body.id).auth('admin',{type:'bearer'}).expect(200)).body.resultado;
  assert.equal(resultado.procesados,20);assert.equal(resultado.total,20);assert.equal(resultado.elementoIds,undefined);
  assert.equal(await db.auditoriaEvento.count({where:{entidad:'Conciliacion'}}),20);
  assert.equal((await db.trabajo.findUniqueOrThrow({where:{id:lote.body.id}})).resultado.rechazadas,2);
  assert.equal((await db.registroImportacion.findUniqueOrThrow({where:{id:fila.id}})).decision,'OMITIR');
  const {LectorXlsxService}=require('../dist/platform/importaciones/lector-xlsx.service');
  const filas=await app.get(LectorXlsxService).extraer(Buffer.from(await libro.xlsx.writeBuffer()));assert.equal(filas.length,2);
  console.log(`HTTP 202 antes de efectos: conciliación 20 elementos, lote documental y decisiones; resultado persistente/autor/idempotencia correctos; ${pulsos} consultas health durante ejecución; lector XLSX real en worker_thread.`);
 }finally{if(app)await app.close();if(creado)await admin.$executeRawUnsafe(`DROP SCHEMA "${schema}" CASCADE`);await admin.$disconnect();assert.equal(resolve(carpeta,'..'),resolve(tmpdir()));await rm(carpeta,{recursive:true,force:true});}
}
main().catch(e=>{console.error(e.stack);process.exitCode=1;});
