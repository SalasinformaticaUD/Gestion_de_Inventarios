import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { TraspasosResponsabilidadService } from '../../src/modules/modulos-paralelos/traspasos-responsabilidad.service';
import { BajasService } from '../../src/modules/modulos-paralelos/bajas.service';
import { ActivosApiService } from '../../src/modules/activos/contracts/activos-api.service';
import type { PrismaService } from '../../src/prisma/prisma.service';
import type { AuditService } from '../../src/platform/audit/audit.service';
import type { ActivosApi } from '../../src/modules/activos/contracts/activos-api';
import type { EventosModulosParalelosService } from '../../src/modules/modulos-paralelos/eventos-modulos-paralelos.service';
import { EstadoResponsabilidad } from '../../src/modules/activos/domain/estados';
import { parsearCreateVerificacionDto } from '../../src/modules/activos/verificaciones/dto/create-verificacion.dto';
const f=JSON.parse(readFileSync(join(__dirname,'fixtures/historicos-ficticios.json'),'utf8').replace(/^\uFEFF/,''));
describe('Ejemplos ficticios: contratos operativos reales con DB/ActivosApi sustituidos, NO replay histórico',()=>{
 function escenario(){
 let traspaso={...f.traspaso,estado:'EVIDENCIA_CARGADA',fechaEfectivaFirmada:new Date(f.traspaso.fechaEfectivaFirmada),detalles:f.traspaso.elementoIds.map((elementoId:string)=>({elementoId}))};
 const tx={traspasoResponsabilidad:{findUnique:async()=>traspaso,update:async({data}: {data:object})=>(traspaso={...traspaso,...data})},baja:{findUnique:jest.fn().mockResolvedValue({...f.baja,estado:'EVIDENCIA_CARGADA',detalles:[{elementoId:f.traspaso.elementoIds[0]}]}),update:jest.fn().mockResolvedValue({estado:'APLICADA'})}};
 const db={$transaction:async(fn:(t:typeof tx)=>unknown)=>fn(tx)};
 const activos={detallesPorIds:jest.fn().mockResolvedValue(f.traspaso.elementoIds.map((id:string)=>({id,estadoAdministrativo:'VIGENTE',responsableActual:{id:f.traspaso.profesorEntregaId}}))),resumenPorIds:jest.fn().mockResolvedValue([{id:f.traspaso.elementoIds[0],estadoAdministrativo:'VIGENTE'}]),cambiarResponsabilidad:jest.fn(),cambiarVigencia:jest.fn()};
 const eventos={auditar:jest.fn()};
 return {tx,activos,traspaso:new TraspasosResponsabilidadService(db as unknown as PrismaService,activos as unknown as ActivosApi,eventos as unknown as EventosModulosParalelosService),baja:new BajasService(db as unknown as PrismaService,activos as unknown as ActivosApi,eventos as unknown as EventosModulosParalelosService)};
 }
 it('traspaso formal completo orquesta todos los bienes con misma fecha/tx',async()=>{const e=escenario();await e.traspaso.aplicar(f.traspaso.id,f.actorImportador);expect(e.activos.cambiarResponsabilidad).toHaveBeenCalledTimes(2);expect(e.activos.cambiarResponsabilidad).toHaveBeenCalledWith(expect.objectContaining({fechaEfectiva:new Date(f.traspaso.fechaEfectivaFirmada),actorId:f.actorImportador}),e.tx);});
 it('bien sin resolver impide iniciar cambios',async()=>{const e=escenario();e.activos.detallesPorIds.mockResolvedValueOnce([]);await expect(e.traspaso.aplicar(f.traspaso.id,f.actorImportador)).rejects.toThrow();expect(e.activos.cambiarResponsabilidad).not.toHaveBeenCalled();});
 it('responsabilidad posterior rechaza la fecha anterior con ActivosApi real',async()=>{
 const update=jest.fn();const tx={$queryRaw:async()=>[],elemento:{findUnique:async()=>({id:f.traspaso.elementoIds[0],estadoAdministrativo:'VIGENTE',vigenteHasta:null,asignacionesResponsable:[{profesorResponsableId:f.traspaso.profesorEntregaId,vigenteDesde:new Date('2026-08-01T00:00:00Z')} ]})},profesorResponsable:{findUnique:async()=>({id:f.traspaso.profesorRecibeId})},asignacionResponsable:{update}};
 const api=new ActivosApiService({} as PrismaService,{} as AuditService);
 await expect(api.cambiarResponsabilidad({elementoId:f.traspaso.elementoIds[0],profesorResponsableAnteriorId:f.traspaso.profesorEntregaId,profesorResponsableDestinoId:f.traspaso.profesorRecibeId,estadoResponsabilidad:EstadoResponsabilidad.CONFIRMADO,fuente:'TRASPASO',fuenteId:f.traspaso.id,actorId:f.actorImportador,fechaEfectiva:new Date(f.traspaso.fechaEfectivaFirmada)},tx)).rejects.toThrow();expect(update).not.toHaveBeenCalled();
 });
 it('baja confirmada llama contrato vigente sin fingir fecha retrospectiva',async()=>{const e=escenario();await e.baja.aplicar(f.baja.id,f.actorImportador);expect(e.activos.cambiarVigencia).toHaveBeenCalledWith(f.traspaso.elementoIds[0],false,f.baja.id,f.actorImportador,e.tx);});
 it('baja sin evidencia permanece sin cambios',async()=>{const e=escenario();e.tx.baja.findUnique.mockResolvedValueOnce({...f.baja,evidenciaId:null,estado:'BORRADOR',detalles:[]});await expect(e.baja.aplicar(f.baja.id,f.actorImportador)).rejects.toThrow();expect(e.activos.cambiarVigencia).not.toHaveBeenCalled();});
 it('baja con vigencia incompatible no se aplica',async()=>{const e=escenario();e.activos.resumenPorIds.mockResolvedValueOnce([{id:f.traspaso.elementoIds[0],estadoAdministrativo:'DADO_DE_BAJA'}]);await expect(e.baja.aplicar(f.baja.id,f.actorImportador)).rejects.toThrow();expect(e.activos.cambiarVigencia).not.toHaveBeenCalled();});
 it('verificación ficticia pasa validación de estados, sin convertir fecha/revisor en actor vigente',()=>{expect(()=>parsearCreateVerificacionDto({...f.verificacion,actorId:f.actorImportador})).toThrow();const {fechaAntecedente: _fecha,revisorHistorico,...campos}=f.verificacion;void _fecha;const r=parsearCreateVerificacionDto({...campos,actorId:f.actorImportador});expect(r.actorId).not.toBe(revisorHistorico);expect(r).not.toHaveProperty('fechaAntecedente');});
});
