require('dotenv').config();
const assert=require('node:assert/strict');const {randomUUID}=require('node:crypto');const {spawnSync}=require('node:child_process');const {mkdtemp,rm}=require('node:fs/promises');const {join,resolve}=require('node:path');const {tmpdir}=require('node:os');const {setTimeout:esperar}=require('node:timers/promises');const {PrismaClient}=require('@prisma/client');const {Workbook}=require('exceljs');const {Test}=require('@nestjs/testing');const request=require('supertest');
async function main(){
 if(process.argv.includes('--tecnicos-historicos')) {
  if(!process.env.TEST_DATABASE_URL||process.env.TEST_DATABASE_CONFIRMED!=='true')throw Error('Configure TEST_DATABASE_URL exclusiva y TEST_DATABASE_CONFIRMED=true');
  const target=new URL(process.env.TEST_DATABASE_URL),app=process.env.DATABASE_URL?new URL(process.env.DATABASE_URL):null;
  if(!/(?:^|[_-])(test|prueba|testing)(?:$|[_-])/i.test(decodeURIComponent(target.pathname.slice(1)))||(app&&target.host===app.host&&target.pathname===app.pathname))throw Error('Base de pruebas exclusiva y distinta de DATABASE_URL requerida');
 }

 const base=process.env.TEST_DATABASE_URL||process.env.DATABASE_URL;const admin=new PrismaClient({datasourceUrl:base});const schema='test_adaptadores_'+randomUUID().replaceAll('-','');const url=new URL(base);url.searchParams.set('schema',schema);const carpeta=await mkdtemp(join(tmpdir(),'adaptadores-'));let app,creado=false;
 try{
  await admin.$executeRawUnsafe(`CREATE SCHEMA "${schema}"`);creado=true;
  const m=spawnSync(process.execPath,[require.resolve('prisma/build/index.js'),'migrate','deploy'],{env:{...process.env,DATABASE_URL:url.toString()},encoding:'utf8'});assert.equal(m.status,0,m.stderr);
  process.env.DATABASE_URL=url.toString();process.env.STORAGE_ROOT=carpeta;process.env.COSMOS_AUTH_REQUIRED='false';
  const {AppModule}=require('../dist/app.module');const {PrismaService}=require('../dist/prisma/prisma.service');const {StorageService}=require('../dist/platform/storage/storage.service');const {ImportacionesService}=require('../dist/platform/importaciones/importaciones.service');
  const {CosmosJwtService}=require('../dist/platform/auth/cosmos-jwt.service');
  const {UnauthorizedException}=require('@nestjs/common');
  const modulo=await Test.createTestingModule({imports:[AppModule]}).overrideProvider(CosmosJwtService).useValue({activo:()=>true,verificar:async token=>{
    if(token==='invalido')throw new UnauthorizedException({codigo:'JWT_INVALIDO'});
    return {id:token,administrador:token==='admin',permisos:new Set(token==='sin-permiso'?[]:['INVENTARIO_CONSULTAR','BODEGA_CONSULTAR']),aulas:new Set(),bodegas:new Set()};
  }}).compile();app=modulo.createNestApplication();require('../dist/configure-app').configureApp(app);await app.init();const db=app.get(PrismaService),storage=app.get(StorageService),servicio=app.get(ImportacionesService);
  const elemento=await db.elemento.create({data:{nombre:'Equipo importado',placa:'000123',placaNormalizada:'000123',estadoAdministrativo:'VIGENTE',estadoOperativo:'FUNCIONANDO',estadoObsolescencia:'NO_DETERMINADA',estadoUbicacion:'EN_UBICACION',estadoResponsabilidad:'PENDIENTE'}});
  const categoria=await db.categoriaBodega.create({data:{nombre:'Categoría de control'}});
  const esperarTrabajo=async id=>{for(let i=0;i<300;i++){const t=await db.trabajo.findUniqueOrThrow({where:{id}});if(t.estado==='COMPLETADO')return;if(t.estado==='FALLIDO')throw new Error(t.errorCodigo);await esperar(100);}throw new Error('Timeout');};
  const importar=async(fuente,columnas,filas,extra={})=>{
   const libro=new Workbook();const nombreHoja=fuente==='HOJA_VIDA_HISTORICA'?'Base de Datos':'Datos';const hoja=libro.addWorksheet(nombreHoja);if(fuente==='HOJA_VIDA_HISTORICA'){Object.entries(columnas).forEach(([k,c])=>{hoja.getCell(c+'1').value=k;});filas.forEach((f,i)=>Object.values(columnas).forEach((c,j)=>{hoja.getCell(c+(i+2)).value=f[j]??'';}));}else{hoja.addRow(Object.keys(columnas));for(const f of filas)hoja.addRow(f);}
   const archivo=await storage.guardar({tipo:'IMPORTACION',autorId:'admin-control',nombreOriginal:fuente+'-'+randomUUID()+'.xlsx',contenido:Buffer.from(await libro.xlsx.writeBuffer())});
   const lote=await servicio.crear({archivoId:archivo.id,fuente,opciones:{...(fuente==='HOJA_VIDA_HISTORICA'?{origenHistorico:{nombre:'fixture.xlsm',sha256:'a'.repeat(64),hoja:'Base de Datos',tabla:'BD',rango:'A1:AC4'}}:{}),...extra,hojas:[{nombre:nombreHoja,filaEncabezado:1,columnas}]}},'admin-control');
   await esperarTrabajo((await servicio.procesar(lote.id,'admin-control')).id);
   const registros=await db.registroImportacion.findMany({where:{importacionId:lote.id},orderBy:{fila:'asc'}});
   const listas=registros.filter(r=>r.clasificacion==='LISTA');
   for(const r of listas)await servicio.decidir(lote.id,r.id,'admin-control','CONFIRMAR');
   if(listas.length){const t=await servicio.consolidar(lote.id,'admin-control',listas.map(r=>r.id),'consolidacion');await esperarTrabajo(t.id);assert.equal(await db.registroImportacion.count({where:{id:{in:listas.map(r=>r.id)},consolidadoEn:{not:null}}}),listas.length);const repetido=await servicio.consolidar(lote.id,'admin-control',listas.map(r=>r.id),'repeticion');await esperarTrabajo(repetido.id);}
   return registros;
  };
  const hvCols={placa:'A',datosTecnicos:'B'};
  const hv=await importar('HOJA_VIDA',hvCols,[['000123','{"marca":"Control","serie":"00009"}'],['','{}']]);
  assert(hv.some(r=>r.clasificacion==='INCOMPLETA'));assert.equal(await db.hojaVida.count(),1);assert.equal((await db.hojaVida.findUniqueOrThrow({where:{elementoId:elemento.id}})).datosTecnicos.serie,'00009');
  const conflicto=await importar('HOJA_VIDA',hvCols,[['000123','{"marca":"NO_REEMPLAZAR"}']]);assert(conflicto.some(r=>r.clasificacion==='EN_CONFLICTO'));assert.equal((await db.hojaVida.findUniqueOrThrow({where:{elementoId:elemento.id}})).datosTecnicos.marca,'Control');
  await importar('MANTENIMIENTO',{placa:'A',realizadoEn:'B',tipo:'C',descripcion:'D',responsable:'E'},[['000123','2025-01-01T12:00:00Z','PREVENTIVO','Revisión histórica','Responsable fuente']]);assert.equal(await db.mantenimiento.count(),1);assert.equal((await db.elemento.findUniqueOrThrow({where:{id:elemento.id}})).estadoOperativo,'FUNCIONANDO');
  const bCols={nombre:'A',marca:'B',presentacion:'C',factorUnidades:'D',existenciasCerradas:'E',unidadesSueltas:'F'};
  const b=await importar('INVENTARIO_BODEGA',bCols,[['Guantes','','Caja','10','2','3'],['Repetido','','Caja','10','1','0'],['Repetido','','Caja','10','1','0'],['Inválido','','Caja','10','0','11']],{categoriaId:categoria.id});
  assert.equal(b.filter(r=>r.clasificacion==='DUPLICADA').length,2);assert(b.some(r=>r.clasificacion==='INCOMPLETA'));assert.equal(await db.insumoBodega.count(),1);assert.equal((await db.insumoBodega.findFirstOrThrow()).saldoNormalizado,23);assert.equal(await db.movimientoBodega.count({where:{tipo:'INVENTARIO_INICIAL'}}),1);
  const existente=await importar('INVENTARIO_BODEGA',bCols,[['Guantes','','Caja','10','9','0']],{categoriaId:categoria.id});assert(existente.some(r=>r.clasificacion==='EN_CONFLICTO'));assert.equal((await db.insumoBodega.findFirstOrThrow()).saldoNormalizado,23);
  if(process.argv.includes('--tecnicos-historicos')) {
   const e=await db.elemento.create({data:{nombre:'Histórico técnico',placa:'HIST-001',placaNormalizada:'HIST-001',estadoAdministrativo:'VIGENTE',estadoOperativo:'FUNCIONANDO',estadoObsolescencia:'NO_DETERMINADA',estadoUbicacion:'EN_UBICACION',estadoResponsabilidad:'PENDIENTE'}});
   const columnas={placa:'A',marca:'E',serie:'F',modelo:'P',tipoUso:'T'};const filas=[['HIST-001','Marca histórica','000045','Modelo histórico','Académico']];
   const validos=await importar('HOJA_VIDA_HISTORICA',columnas,filas);assert(validos.some(r=>r.clasificacion==='LISTA'));const historia=await db.hojaVida.findUniqueOrThrow({where:{elementoId:e.id}});assert.equal(historia.datosTecnicos.serie,'000045');
   const procedencia=await db.registroImportacion.findUniqueOrThrow({where:{id:validos.find(r=>r.clasificacion==='LISTA').id}});assert.equal(procedencia.resultado.hojaVidaId,historia.id);assert.equal(procedencia.resultado.hoja,'Base de Datos');
   const repetidos=await importar('HOJA_VIDA_HISTORICA',columnas,filas);assert(repetidos.some(r=>r.clasificacion==='DUPLICADA'));assert.equal(await db.hojaVida.count({where:{elementoId:e.id}}),1);
   await db.elemento.update({where:{id:e.id},data:{datosTecnicos:{serie:'CORRECCION-VIGENTE'}}});const conflictos=await importar('HOJA_VIDA_HISTORICA',columnas,filas);assert(conflictos.some(r=>r.clasificacion==='EN_CONFLICTO'));assert.equal((await db.elemento.findUniqueOrThrow({where:{id:e.id}})).datosTecnicos.serie,'CORRECCION-VIGENTE');
   const duplicados=await importar('HOJA_VIDA_HISTORICA',columnas,[...filas,...filas,['NO-EXISTE','Marca','','','']]);assert.equal(duplicados.filter(r=>r.clasificacion==='DUPLICADA').length,2);assert(duplicados.some(r=>r.clasificacion==='EN_CONFLICTO'));
   console.log('HOJA_VIDA_HISTORICA: pipeline real, procedencia, reintentos, duplicados, identidad ausente y corrección vigente conservada.');
  }
  const {BODEGA_API,CONSULTAS_OPERATIVAS_API}=require('../dist/modules/modulos-paralelos/contracts/modulos-paralelos-api');
  const bodegaApi=app.get(BODEGA_API),consultasApi=app.get(CONSULTAS_OPERATIVAS_API);
  const comando={categoriaId:categoria.id,nombre:'Alta de rollback por contrato',presentacion:'Caja',factorUnidades:10,existenciasCerradas:1,unidadesSueltas:0,actorId:'admin-control'};
  await assert.rejects(()=>bodegaApi.registrarInicial(comando,db),/TRANSACCION_BODEGA_REQUERIDA/);
  const antes=await db.insumoBodega.count(),kardexAntes=await db.movimientoBodega.count(),auditoriaAntes=await db.auditoriaEvento.count();
  await assert.rejects(()=>db.$transaction(async tx=>{
    const dto=await bodegaApi.registrarInicial(comando,tx);
    assert.deepEqual(Object.keys(dto).sort(),['id','saldoNormalizado']);assert.equal(dto.saldoNormalizado,10);
    throw new Error('ROLLBACK_CONTRATO_CONTROL');
  }),/ROLLBACK_CONTRATO_CONTROL/);
  assert.equal(await db.insumoBodega.count(),antes);assert.equal(await db.movimientoBodega.count(),kardexAntes);assert.equal(await db.auditoriaEvento.count(),auditoriaAntes);
  assert.equal((await consultasApi.bodega()).saldoNormalizado,23);assert.equal((await consultasApi.movimientos()).enTransito,0);
  const http=request(app.getHttpServer());
  const origen=app.get(require('@nestjs/config').ConfigService).get('FRONTEND_URL');
  await http.get('/api/v1/health').set('Origin',origen).expect(200).expect('Access-Control-Allow-Origin',origen);
  const ajeno=await http.get('/api/v1/health').set('Origin','https://origen-no-autorizado.invalid').expect(200);assert.equal(ajeno.headers['access-control-allow-origin'],undefined);
  // Configuración HTTP real; no se atribuye esta identidad de control a Cosmos oficial.
  for(const ruta of ['/api/v1/reportes-operativos/movimientos','/api/v1/reportes-operativos/bodega']){
    await http.get(ruta).expect(401);
    await http.get(ruta).auth('invalido',{type:'bearer'}).expect(401);
    await http.get(ruta).auth('sin-permiso',{type:'bearer'}).expect(403);
    await http.get(ruta).auth('lector',{type:'bearer'}).expect(403);
    await http.get(ruta).auth('admin',{type:'bearer'}).expect(200);
  }
  console.log('Reportes operativos HTTP: token ausente/inválido, permiso, ámbito administrativo y acceso global comprobados.');
  console.log('Contratos públicos resueltos por Nest: DTO acotado, rechazo de cliente global, rollback conjunto y consultas operativas correctos.');
  console.log('Adaptadores HOJA_VIDA, MANTENIMIENTO e INVENTARIO_BODEGA: XLSX, staging, clasificación mixta, decisiones, consolidación, procedencia y reintento sin duplicados correctos en PostgreSQL real.');
 }finally{if(app)await app.close();if(creado)await admin.$executeRawUnsafe(`DROP SCHEMA "${schema}" CASCADE`);await admin.$disconnect();assert.equal(resolve(carpeta,'..'),resolve(tmpdir()));await rm(carpeta,{recursive:true,force:true});}
}
main().catch(e=>{console.error(e.stack);process.exitCode=1;});
