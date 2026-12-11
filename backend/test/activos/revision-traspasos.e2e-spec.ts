import { StorageService } from '../../src/platform/storage/storage.service';
import { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { configureApp } from '../../src/configure-app';
import { AuthModule } from '../../src/platform/auth/auth.module';
import { CosmosJwtService } from '../../src/platform/auth/cosmos-jwt.service';
import { AuditService } from '../../src/platform/audit/audit.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { SolicitudesTraspasoController } from '../../src/modules/activos/migracion/solicitudes-traspaso.controller';
import { SolicitudesTraspasoService } from '../../src/modules/activos/migracion/solicitudes-traspaso.service';
import { RevisionTraspasosService } from '../../src/modules/activos/migracion/revision-traspasos.service';
const id='11111111-1111-4111-8111-111111111111', recibe='22222222-2222-4222-8222-222222222222';
describe('Revisión solicitud traspaso HTTP (persistencia/JWT sustituidos)', () => {
  let app: INestApplication; let fila: Record<string, unknown>; let opciones: Record<string, unknown>;
  const registrar=jest.fn();
  const tx={ $queryRaw: jest.fn().mockResolvedValue([{ id }]),
    importacion: { findFirst: jest.fn(async ({where})=>where.autorId==='admin'?{id, estado:'PREPROCESADA',opciones}:null), update: jest.fn(async ({data})=>{opciones=data.opciones; return {id,opciones};}) },
    registroImportacion: { findFirst: jest.fn(async ({where})=>where.id?.not?null:fila), count: jest.fn().mockResolvedValue(0), findMany: jest.fn(async()=>[fila]), updateMany:jest.fn(), update:jest.fn(async({data})=>{fila={...fila,...data};return fila;}) },
    elemento: { findUnique:jest.fn().mockResolvedValue({id,placaNormalizada:'123'}),findMany:jest.fn().mockResolvedValue([{id,nombre:'Portatil DELL',placaNormalizada:'123'}]) },
    profesorResponsable:{findMany:jest.fn().mockResolvedValue([{id,nombre:'Entrega'},{id:recibe,nombre:'Recibe'}])} };
  beforeAll(async()=>{
    const m=await Test.createTestingModule({imports:[ConfigModule.forRoot({isGlobal:true,ignoreEnvFile:true}),AuthModule],controllers:[SolicitudesTraspasoController], providers:[RevisionTraspasosService,{provide:StorageService,useValue:{}},
      {provide:SolicitudesTraspasoService,useValue:{incorporar:jest.fn()}},{provide:PrismaService,useValue:{$transaction:async(fn:(db:typeof tx)=>unknown)=>fn(tx)}},{provide:AuditService,useValue:{registrar}}],
    }).overrideProvider(CosmosJwtService).useValue({activo:()=>true,verificar:async(token:string)=>({id:token,administrador:token!=='limitado',permisos:new Set(),aulas:new Set(),bodegas:new Set()})}).compile();
    app=m.createNestApplication();configureApp(app);await app.init();
  });
  beforeEach(()=>{fila={id,clasificacion:'EN_CONFLICTO',valoresNormalizados:{placaNormalizada:'123'},consolidadoEn:null};opciones={personasLiterales:['Persona consignada']};registrar.mockClear();tx.registroImportacion.count.mockResolvedValue(0);});
  afterAll(async()=>app.close());
  const patch=(ruta:string,body:object,token='admin')=>request(app.getHttpServer()).patch(`/api/v1/solicitudes-historicas/traspasos/${id}/${ruta}`).auth(token,{type:'bearer'}).send(body);
  const bien=()=>patch(`registros/${id}/vinculo`,{elementoId:id,justificacion:'Correspondencia verificada con el original'});
  it('deniega limitado',()=>patch('responsables',{},'limitado').expect(403));
  it('deniega solicitud ajena',()=>patch(`registros/${id}/vinculo`,{elementoId:id,justificacion:'Revisión documentada'},'otro-admin').expect(404));
  it('selección explícita audita actor y reinicia confirmación',async()=>{await bien().expect(200);expect(fila).toMatchObject({clasificacion:'LISTA',decision:'PENDIENTE',decididoPor:null});expect(registrar).toHaveBeenCalledWith(expect.objectContaining({actorId:'admin',accion:'CONFIRM'}),tx);});
  it('repetir revisión no vuelve a auditar',async()=>{await bien().expect(200);registrar.mockClear();await bien().expect(200);expect(registrar).not.toHaveBeenCalled();});
  it('rechaza placa discordante',async()=>{fila.valoresNormalizados={placaNormalizada:'OTRA'};await bien().expect(409);});
  it('no revisa fila ya consolidada',async()=>{fila.consolidadoEn=new Date();await bien().expect(409);});
  it('vincular un bien no deja lista una fila cuya cantidad requiere revisión', async () => {
    fila.valoresNormalizados = { placaNormalizada: '123', cantidad: 2 };
    const respuesta = await bien().expect(409);
    expect(respuesta.body.code).toBe('CANTIDAD_REQUIERE_REVISION');
    expect(fila.clasificacion).toBe('EN_CONFLICTO');
    expect(registrar).not.toHaveBeenCalled();
  });
  it('selecciona profesores sin confundirlos con el importador',async()=>{await patch('responsables',{profesorEntregaId:id,profesorRecibeId:recibe,justificacion:'Personas verificadas expresamente'}).expect(200);expect(opciones).toMatchObject({revisionResponsables:{actorId:'admin',profesorEntregaId:id,profesorRecibeId:recibe}});});
  it('impide cambiar responsables si una fila está incorporada',async()=>{tx.registroImportacion.count.mockResolvedValueOnce(1);await patch('responsables',{profesorEntregaId:id,profesorRecibeId:recibe,justificacion:'Personas verificadas expresamente'}).expect(409);});
  it('rechaza actor y justificación vacía del cuerpo',()=>patch(`registros/${id}/vinculo`,{elementoId:id,actorId:'otra',justificacion:''}).expect(400));
  it('preparación mantiene evidencia/fecha/aplicación pendientes',async()=>{const r=await request(app.getHttpServer()).get(`/api/v1/solicitudes-historicas/traspasos/${id}/preparacion`).auth('admin',{type:'bearer'}).expect(200);expect(r.body.aplicacionPermitida).toBe(false);expect(r.body.faltantes).toContain('EVIDENCIA_FIRMADA_VERIFICADA');expect(r.body.faltantes).toContain('RESPONSABLES_VERIFICADOS');});
  it('sin placa propone y no confirma automáticamente',async()=>{
    fila.valoresNormalizados={placaNormalizada:null};fila.valoresOriginales={descripcion:'Portatil DELL'};
    const r=await request(app.getHttpServer()).get(`/api/v1/solicitudes-historicas/traspasos/${id}/registros/${id}/propuestas`).auth('admin',{type:'bearer'}).expect(200);
    expect(r.body.confirmacionHumanaRequerida).toBe(true);expect(r.body.candidatos[0].id).toBe(id);expect(fila.clasificacion).toBe('EN_CONFLICTO');expect(registrar).not.toHaveBeenCalled();
    await bien().expect(200);expect(fila.clasificacion).toBe('LISTA');expect(registrar).toHaveBeenCalled();
  });
  it('con placa no usa aproximación',()=>request(app.getHttpServer()).get(`/api/v1/solicitudes-historicas/traspasos/${id}/registros/${id}/propuestas`).auth('admin',{type:'bearer'}).expect(409));});
