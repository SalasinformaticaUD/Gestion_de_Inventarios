import { RevisionLaiService } from './revision-lai.service';
import { ImportacionLaiService } from './importacion-lai.service';
import type { PrismaService } from '../../../prisma/prisma.service';
import type { ImportacionesService } from '../../../platform/importaciones/importaciones.service';
import type { StorageService } from '../../../platform/storage/storage.service';
import type { AuditService } from '../../../platform/audit/audit.service';
import type { AdaptadoresImportacionService } from '../../../platform/importaciones/adaptadores-importacion.service';
import type { UbicacionHistoricaService } from './ubicacion-historica.service';
const id='11111111-1111-4111-8111-111111111111';
const revision={elementoId:id,confirmarLevantamiento:true,fechaEfectiva:'2026-07-15T05:00:00Z',justificacion:'Identidad contrastada expresamente'};
describe('LAI sin placa: datos ficticios, DB/Storage sustituidos',()=>{
 function escenario(){
 const valor={metadata:{fechaFuente:{fecha:'2026-07-15'}},ubicacionId:id,placaNormalizada:null,placaOriginal:'',literales:{nombre:'Monitor Dell',descripcion:'=NO_EJECUTAR',serie:'ABC123'}};
 const r={id,importacionId:id,consolidadoEn:null,valoresNormalizados:valor};
 const tx={$queryRaw:jest.fn().mockResolvedValue([{id}]),importacion:{findFirst:jest.fn().mockResolvedValue({id,archivoId:id,estado:'PREPROCESADA',opciones:{}})},registroImportacion:{findFirst:jest.fn(async({where})=>where.id?.not?null:r),update:jest.fn(async({data})=>data)},elemento:{findUnique:jest.fn().mockResolvedValue({id,placaNormalizada:'M123'}),findMany:jest.fn().mockResolvedValue([{id,nombre:'Monitor Dell',placaNormalizada:'M123'}])},ubicacion:{findFirst:jest.fn().mockResolvedValue({id})},antecedenteLai:{findUnique:jest.fn().mockResolvedValue(null)}};
 const db={...tx,$transaction:async(fn:(t:typeof tx)=>unknown)=>fn(tx)};
 const audit={registrar:jest.fn()};const evaluar=jest.fn(async(v)=>({clasificacion:'LISTA',motivos:[],valoresNormalizados:v}));
 const adaptador={fuente:'LAI_HISTORICO',version:'1',evaluar};
 const service=new RevisionLaiService(db as unknown as PrismaService,{propia:async()=>({fuente:'LAI_HISTORICO',versionAdaptador:'1'})} as unknown as ImportacionesService,adaptador as unknown as ImportacionLaiService,{} as StorageService,audit as unknown as AuditService);
 return {service,tx,db,audit,evaluar,valor};
 }
 it('propone sin ejecutar fórmula ni confirmar',async()=>{const e=escenario();const r=await e.service.propuestas(id,id,'actor');expect(r.confirmacionHumanaRequerida).toBe(true);expect(r.criterios.some(c=>c.valor.startsWith('='))).toBe(false);expect(e.tx.registroImportacion.update).not.toHaveBeenCalled();expect(r.candidatos).toHaveLength(1);});
 it('propone por serie guardada aunque el bien esté en otra aula y el nombre no coincida', async () => {
   const e = escenario();
   const otroAula = '22222222-2222-4222-8222-222222222222';
   e.tx.elemento.findMany.mockResolvedValueOnce([{
     id, nombre: 'Equipo trasladado', ubicacionActualId: otroAula, hojaVida: { datosTecnicos: { serie: 'ABC123' } },
   }]).mockResolvedValueOnce([]);
   const r = await e.service.propuestas(id, id, 'actor');
   expect(r.candidatos).toEqual([expect.objectContaining({ id, ubicacionActualId: otroAula, coincideSerie: true })]);
   expect(e.tx.registroImportacion.update).not.toHaveBeenCalled();
 });
 it('selección audita actor, conserva placa observada y exige reconfirmar fila',async()=>{const e=escenario();const r=await e.service.revisar(id,id,revision,'actor');expect(r).toMatchObject({decision:'PENDIENTE',valoresNormalizados:{revision:{elementoId:id,placaAlRevisar:'M123',actorId:'actor'}}});expect(e.audit.registrar).toHaveBeenCalled();});
 it('no admite snapshot de placa del cliente',async()=>{const e=escenario();await expect(e.service.revisar(id,id,{...revision,placaAlRevisar:'falsa'},'actor')).rejects.toThrow();});
 it('no sustituye placa existente por selección aproximada',async()=>{const e=escenario();(e.valor as {placaNormalizada:string|null}).placaNormalizada='P';await expect(e.service.revisar(id,id,revision,'actor')).rejects.toThrow();});
 it('consolidación revalida identidad seleccionada y detecta cambio posterior',async()=>{
 const e=escenario();const historica={evaluar:jest.fn().mockResolvedValue({plan:{permitido:true}})};
 const a=new ImportacionLaiService(e.db as unknown as PrismaService,{} as AdaptadoresImportacionService,{} as StorageService,historica as unknown as UbicacionHistoricaService,e.audit as unknown as AuditService);
 const v={...e.valor,revision:{...revision,actorId:'actor',revisadoEn:new Date().toISOString(),placaAlRevisar:'M123'},huellaFuente:'a',hoja:'h',fila:1};
 const contexto={importacionId:id,archivoId:id,actorId:'actor',opciones:{}};
 expect((await a.evaluar(v as never,contexto)).clasificacion).toBe('LISTA');
 e.tx.elemento.findMany.mockResolvedValueOnce([{id,nombre:'Monitor Dell',placaNormalizada:'CAMBIADA'}]);
 const r=await a.evaluar(v as never,contexto);expect(r.motivos).toContain('VINCULO_MANUAL_LAI_CAMBIO');expect(r.clasificacion).not.toBe('LISTA');
 });
});
