require('dotenv').config();
const assert=require('node:assert/strict');const {randomUUID}=require('node:crypto');const {spawnSync}=require('node:child_process');const {mkdtemp,rm}=require('node:fs/promises');const {join,resolve}=require('node:path');const {tmpdir}=require('node:os');const {PrismaClient}=require('@prisma/client');const {Test}=require('@nestjs/testing');const request=require('supertest');
async function main(){
 const base=process.env.TEST_DATABASE_URL||process.env.DATABASE_URL;const admin=new PrismaClient({datasourceUrl:base});const schema='test_rutas_'+randomUUID().replaceAll('-','');const url=new URL(base);url.searchParams.set('schema',schema);const carpeta=await mkdtemp(join(tmpdir(),'rutas-'));let app,creado=false;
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
  }}).compile();app=modulo.createNestApplication();require('../dist/configure-app').configureApp(app);await app.init();const db=app.get(PrismaService),storage=app.get(StorageService);

  for(let i=0;i<4;i++) aulas.push(await db.ubicacion.create({data:{nombre:'Aula '+i,tipo:'AULA'}}));
  const permisos=['INVENTARIO_CONSULTAR','MOVIMIENTO_INICIAR','BODEGA_CONSULTAR','BODEGA_INGRESAR'];
  for(const [i,token] of ['origen','otro','destino','ajeno'].entries()) identidades[token]={id:token,administrador:false,permisos:new Set(permisos),aulas:new Set([aulas[i].id]),bodegas:new Set()};
  identidades.admin={id:'admin',administrador:true,permisos:new Set(),aulas:new Set(),bodegas:new Set()};
  identidades.bodega={id:'bodega',administrador:false,permisos:new Set(permisos),aulas:new Set(),bodegas:new Set(['BODEGA'])};
  identidades.vacio={id:'vacio',administrador:false,permisos:new Set(),aulas:new Set(),bodegas:new Set()};
  const http=request(app.getHttpServer());
  const {ModulesContainer}=require('@nestjs/core'); const {PATH_METADATA,METHOD_METADATA,GUARDS_METADATA}=require('@nestjs/common/constants');
  const {RequestMethod}=require('@nestjs/common');const scopes=require('../route-scopes.json');const rows=[];const seen=new Set();
  for(const module of app.get(ModulesContainer).values()) for(const wrapper of module.controllers.values()){
    const cls=wrapper.metatype;if(!cls)continue; const scope=scopes[cls.name]; assert(scope,'Falta ámbito explícito: '+cls.name);seen.add(cls.name);
    for(const name of Object.getOwnPropertyNames(cls.prototype)){
      const fn=cls.prototype[name];const method=Reflect.getMetadata(METHOD_METADATA,fn);if(method===undefined)continue;
      const guards=[...(Reflect.getMetadata(GUARDS_METADATA,cls)||[]),...(Reflect.getMetadata(GUARDS_METADATA,fn)||[])].map(g=>g.name);
      const permissions=Reflect.getMetadata('permisosRequeridos',fn)||Reflect.getMetadata('permisosRequeridos',cls)||[];
      const path='/api/v1/'+[Reflect.getMetadata(PATH_METADATA,cls),Reflect.getMetadata(PATH_METADATA,fn)].filter(p=>p&&p!=='/').join('/');
      const verb=RequestMethod[method].toLowerCase();const publicRoute=scope==='PUBLICO_TECNICO';
      if(!publicRoute){assert(guards.includes('CosmosJwtGuard'),path+' sin JWT');if(permissions.length)assert(guards.includes('PermisosGuard'),path+' sin guard de permisos');
        const endpoint=path.replace(/:[^/]+/g,'00000000-0000-4000-8000-000000000001');
        const rechazo=await http[verb](endpoint).expect(401);assert(rechazo.body.correlationId);assert(rechazo.body.code);await http[verb](endpoint).auth('invalido',{type:'bearer'}).expect(401);
        if(permissions.length||guards.includes('AdministradorGlobalGuard'))await http[verb](endpoint).auth('vacio',{type:'bearer'}).expect(403);
      }
      rows.push({controlador:cls.name,metodo:RequestMethod[method],ruta:path,ambito:scope,guards,permisos:permissions});
    }
  }
  assert.equal(seen.size,Object.keys(scopes).length,'Manifiesto con controladores obsoletos');
  const elems=[];for(let i=0;i<2;i++)elems.push(await db.elemento.create({data:{nombre:'Equipo '+i,placa:'RUTA'+i,placaNormalizada:'RUTA'+i,ubicacionActualId:aulas[i].id,estadoAdministrativo:'VIGENTE',estadoOperativo:'FUNCIONANDO',estadoObsolescencia:'NO_DETERMINADA',estadoUbicacion:'EN_UBICACION',estadoResponsabilidad:'PENDIENTE'}}));
  const grupo=(await http.post('/api/v1/grupos-similares').auth('admin',{type:'bearer'}).send({nombre:'Grupo auditado',elementoIds:elems.map(e=>e.id)}).expect(201)).body;
  assert.equal(await db.auditoriaEvento.count({where:{entidadId:grupo.id,accion:'CREATE',actorId:'admin'}}),1);
  const profesores=await Promise.all(['Entrega','Recibe'].map(nombre=>db.profesorResponsable.create({data:{nombre}})));
  const traspaso=await db.traspasoResponsabilidad.create({data:{profesorEntregaId:profesores[0].id,profesorRecibeId:profesores[1].id,actorId:'admin'}});
  const baja=await db.baja.create({data:{motivo:'Control de auditoria',actorId:'admin'}});
  for(const [ruta,id] of [['traspasos-responsabilidad',traspaso.id],['bajas',baja.id]]){
    await http.post('/api/v1/'+ruta+'/'+id+'/generar-documento').auth('admin',{type:'bearer'}).expect(201);
    assert.equal(await db.auditoriaEvento.count({where:{entidadId:id,accion:'EXPORT',actorId:'admin'}}),1);
  }
  const {validateEnvironment}=require('../dist/config/environment');
  assert.throws(()=>validateEnvironment({DATABASE_URL:'postgresql://control:control@localhost/control',NODE_ENV:'production',COSMOS_AUTH_REQUIRED:'false'}),/COSMOS_AUTH_REQUIRED=true/);
  const entrada={destinoId:aulas[2].id,elementos:elems.map((e,i)=>({elementoId:e.id,origenId:aulas[i].id}))};
  await http.post('/api/v1/movimientos-internos').auth('admin',{type:'bearer'}).send({...entrada,actorId:'suplantado'}).expect(403);
  await http.post('/api/v1/movimientos-internos').auth('origen',{type:'bearer'}).send(entrada).expect(403);
  const mov=(await http.post('/api/v1/movimientos-internos').auth('admin',{type:'bearer'}).send(entrada).expect(201)).body;
  assert.equal(mov.actorId,'admin');
  for(const token of ['origen','otro','destino']){
    const detalle=(await http.get('/api/v1/movimientos-internos/'+mov.id).auth(token,{type:'bearer'}).expect(200)).body;
    assert.equal(detalle.detalles.length,token==='destino'?2:1);
    const lista=(await http.get('/api/v1/movimientos-internos').auth(token,{type:'bearer'}).expect(200)).body;assert.equal(lista[0].detalles.length,token==='destino'?2:1);
  }
  await http.get('/api/v1/movimientos-internos/'+mov.id).auth('ajeno',{type:'bearer'}).expect(404);
  assert.deepEqual((await http.get('/api/v1/movimientos-internos').auth('ajeno',{type:'bearer'}).expect(200)).body,[]);
  await http.get('/api/v1/bodega/categorias').auth('origen',{type:'bearer'}).expect(403);
  const cat=(await http.post('/api/v1/bodega/categorias').auth('bodega',{type:'bearer'}).send({nombre:'Control'}).expect(201)).body;
  const ins=(await http.post('/api/v1/bodega/insumos').auth('bodega',{type:'bearer'}).send({categoriaId:cat.id,nombre:'Guantes',presentacion:'Caja',factorUnidades:10,existenciasCerradas:1,unidadesSueltas:0}).expect(201)).body;
  await http.patch('/api/v1/bodega/insumos/'+ins.id).auth('bodega',{type:'bearer'}).send({nombre:'Guantes control'}).expect(200);
  const audit=await db.auditoriaEvento.findFirstOrThrow({where:{entidadId:ins.id,accion:'UPDATE'}});assert.equal(audit.actorId,'bodega');assert.equal(audit.valoresAntes.nombre,'Guantes');assert.equal(audit.valoresDespues.nombre,'Guantes control');
  rows.sort((a,b)=>a.ruta.localeCompare(b.ruta)||a.metodo.localeCompare(b.metodo));
  const {writeFile}=require('node:fs/promises');
  await writeFile(resolve(__dirname,'../../Docs/Contratos/12-inventario-rutas.json'),JSON.stringify(rows,null,2)+'\n');
  console.log(`Integración HTTP: ${rows.length} rutas inventariadas; JWT ausente/inválido, permisos/global, aislamiento de movimientos, ámbito BODEGA, actor y auditoría antes/después verificados.`);
 }finally{if(app)await app.close();if(creado)await admin.$executeRawUnsafe(`DROP SCHEMA "${schema}" CASCADE`);await admin.$disconnect();assert.equal(resolve(carpeta,'..'),resolve(tmpdir()));await rm(carpeta,{recursive:true,force:true});}
}
main().catch(e=>{console.error(e.stack);process.exitCode=1;});
