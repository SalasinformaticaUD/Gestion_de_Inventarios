// Renderizado real e integración simulada: no abre ninguna conexión PostgreSQL.
const assert=require('node:assert/strict');const {randomUUID}=require('node:crypto');const {mkdirSync,writeFileSync}=require('node:fs');const {join}=require('node:path');
const {GeneracionesHojaVidaService}=require('../dist/modules/activos/hojas-vida/generaciones-hoja-vida.service');
const {HojasVidaService}=require('../dist/modules/activos/hojas-vida/hojas-vida.service');const {PDFDocument}=require('pdf-lib');
const {deflateSync}=require('node:zlib');
function pngAncho() {
 const chunk = (tipo, bytes) => { const data = Buffer.concat([Buffer.from(tipo), bytes]); let crc = 0xffffffff;
  for (const b of data) { crc ^= b; for (let i=0;i<8;i++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0); }
  const prefijo=Buffer.alloc(4); prefijo.writeUInt32BE(bytes.length); const sufijo=Buffer.alloc(4); sufijo.writeUInt32BE((crc ^ 0xffffffff) >>> 0);
  return Buffer.concat([prefijo,data,sufijo]); };
 const h=Buffer.alloc(13); h.writeUInt32BE(400); h.writeUInt32BE(200,4); h[8]=8; h[9]=2;
 const fila=Buffer.alloc(1201,230); fila[0]=0;
 return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',h),chunk('IDAT',deflateSync(Buffer.concat(Array.from({length:200},()=>fila)))),chunk('IEND',Buffer.alloc(0))]);
}
async function main(){
 const qa=join(__dirname,'../.temp/hv-pdf-qa');mkdirSync(qa,{recursive:true});
 const aula=randomUUID(),elementoId=randomUUID(),photoId=randomUUID();const tareas=new Map(),archivos=new Map(),handlers=new Map();let fallar=false;
 const imagen=pngAncho();
 const elemento={id:elementoId,nombre:'Equipo de control',placa:'CONTROL-028',ubicacionActualId:aula,ubicacionActual:{nombre:'Aula de control'},estadoResponsabilidad:'CONFIRMADO',estadoOperativo:'FUNCIONANDO',asignacionesResponsable:[{profesorResponsableId:randomUUID(),profesorResponsable:{nombre:'Responsable vigente'}}],hojaVida:{datosTecnicos:{marca:'Marca de control',serie:'0000123',modelo:'Modelo de control',tipoUso:'Académico'}},grupoElementosSimilares:{fotografias:[{archivoAlmacenadoId:photoId,referenciaAlmacenamiento:photoId}]},mantenimientos:[]};
 const db={elemento:{findUnique:async()=>elemento},trabajo:{findUnique:async({where})=>[...tareas.values()].find(t=>t.claveIdempotencia===where.claveIdempotencia),findFirst:async({where})=>{const t=tareas.get(where.id);return t&&t.autorId===where.autorId?t:null;},findUniqueOrThrow:async({where})=>tareas.get(where.id),upsert:async({create})=>{let t=[...tareas.values()].find(t=>t.claveIdempotencia===create.claveIdempotencia);if(!t){t={...create,id:randomUUID(),estado:'PENDIENTE',progreso:0,creadoEn:new Date()};tareas.set(t.id,t);}return t;},update:async({where,data})=>{if(fallar){fallar=false;throw Error('FALLO_ASOCIACION_SIMULADO');}return Object.assign(tareas.get(where.id),data);}},generacionDocumento:{upsert:async({where,create})=>{const t=tareas.get(where.trabajoId);t.generacionDocumento??=create;return t.generacionDocumento;},update:async({where,data})=>Object.assign(tareas.get(where.trabajoId).generacionDocumento,data)}};db.$transaction=async fn=>fn(db);
 const storage={leerBinarioDocumental:async id=>id===photoId?{contenido:imagen}:archivos.get(id),conRecuperacion:async(e,fn)=>fn(randomUUID(),async()=>{}),guardar:async(e,id)=>{const archivo={id,autorId:e.autorId,mime:'application/pdf'};archivos.set(id,{archivo,contenido:e.contenido});return archivo;},descartarNoAsociado:async id=>archivos.delete(id)};
 const jobs={conLease:async(t,fn)=>fn(db)},worker={registrar:(tipo,fn)=>handlers.set(tipo,fn)};
 const servicio=new GeneracionesHojaVidaService(db,jobs,worker,storage,{registrar:async()=>{}},new HojasVidaService(db),{registrar:()=>{}});servicio.onModuleInit();
 const u={id:'lector-control',administrador:false,permisos:new Set(['DOCUMENTO_HOJA_VIDA_GENERAR']),aulas:new Set([aula]),bodegas:new Set()};
 await assert.rejects(()=>servicio.solicitar({elementoId,claveIdempotencia:'fuera'},{...u,aulas:new Set()}),e=>e.getStatus()===403);
 await assert.rejects(()=>servicio.solicitar({elementoId,claveIdempotencia:'permiso'},{...u,permisos:new Set()}),e=>e.getStatus()===403);
 elemento.placa=null;await assert.rejects(()=>servicio.solicitar({elementoId,claveIdempotencia:'no-elegible'},u),e=>e.getStatus()===409);elemento.placa='CONTROL-028';
 for(const [nombre,foto,cantidad] of [['con-foto',true,2],['sin-foto',false,0],['muchos-mantenimientos',true,22]]){
  elemento.grupoElementosSimilares.fotografias=foto?[{archivoAlmacenadoId:photoId,referenciaAlmacenamiento:photoId}]:[];
  elemento.mantenimientos=Array.from({length:cantidad},(_,i)=>({id:randomUUID(),tipo:'PREVENTIVO',descripcion:'Intervención histórica '+i+' '+('Detalle completo. '.repeat(i===21?180:2)),responsable:'Técnico histórico '+i,resultado:i%2?'Con repuesto':'',realizadoEn:new Date('2025-01-01T12:00:00Z')}));
  const solicitud={elementoId,claveIdempotencia:nombre};const t=await servicio.solicitar(solicitud,u);assert.equal(t.estado,'PENDIENTE');
  await assert.rejects(()=>servicio.descargar(t.id,u),e=>e.getStatus()===409);
  assert.equal((await servicio.solicitar(solicitud,u)).id,t.id);
  const job=tareas.get(t.id);const nombreAnterior=elemento.nombre;elemento.nombre='Cambio posterior a la captura';assert.equal(job.generacionDocumento.instantanea.documento.nombre,nombreAnterior);fallar=true;const antes=archivos.size;
  await assert.rejects(()=>handlers.get('HOJA_VIDA_GENERAR')(job,{signal:new AbortController().signal}),/FALLO_ASOCIACION/);assert.equal(archivos.size,antes);
  const result=await handlers.get('HOJA_VIDA_GENERAR')(job,{signal:new AbortController().signal});job.estado='COMPLETADO';assert(result.resultadoArchivoId);
  const pdf=(await servicio.descargar(t.id,u)).contenido;const doc=await PDFDocument.load(pdf);assert(doc.getPageCount()>=1);if(cantidad>8)assert(doc.getPageCount()>1);
  writeFileSync(join(qa,nombre+'.pdf'),pdf);elemento.nombre=nombreAnterior;
  await assert.rejects(()=>servicio.consultar(t.id,{...u,id:'otro'}),e=>e.getStatus()===404);
  await assert.rejects(()=>servicio.descargar(t.id,{...u,aulas:new Set()}),e=>e.getStatus()===403);
  const previos=archivos.size;await handlers.get('HOJA_VIDA_GENERAR')(job,{signal:new AbortController().signal});assert.equal(archivos.size,previos);
 }
 // Guardado real del servicio, persistencia simulada, expediente importado conservado.
 const {ElementosService}=require('../dist/modules/activos/elementos/elementos.service');
 db.$queryRaw=async()=>[{id:elementoId}];db.elemento.update=async({data})=>Object.assign(elemento,data);
 const escritura=new ElementosService(db,{registrar:async()=>{}});
 const fuenteOriginal=JSON.stringify(elemento.hojaVida);
 await escritura.actualizar(elementoId,{atributosTecnicos:{serie:'SERIAL-NUEVO-028'},actorId:u.id},u);
 assert.equal(elemento.datosTecnicos.serie,'SERIAL-NUEVO-028');assert.equal(elemento.datosTecnicos.marca,'Marca de control');assert.equal(elemento.datosTecnicos.tipoUso,'Académico');assert.equal(JSON.stringify(elemento.hojaVida),fuenteOriginal);
 const emitida=tareas.values().next().value;const bytesAnteriores=Buffer.from(archivos.get(emitida.resultadoArchivoId).contenido);
 const nuevo=await servicio.solicitar({elementoId,claveIdempotencia:'serial-modificado'},u);const trabajo=tareas.get(nuevo.id);
 assert.equal(trabajo.generacionDocumento.instantanea.datosTecnicos.serie,'SERIAL-NUEVO-028');assert.equal(trabajo.generacionDocumento.instantanea.datosTecnicos.modelo,'Modelo de control');
 await handlers.get('HOJA_VIDA_GENERAR')(trabajo,{signal:new AbortController().signal});trabajo.estado='COMPLETADO';writeFileSync(join(qa,'serial-modificado.pdf'),(await servicio.descargar(nuevo.id,u)).contenido);
 assert.deepEqual(archivos.get(emitida.resultadoArchivoId).contenido,bytesAnteriores);assert.equal(emitida.generacionDocumento.instantanea.datosTecnicos.serie,'0000123');
 if(process.argv.includes('--lote')){
  const {LotesHojasVidaService}=require('../dist/modules/activos/hojas-vida/lotes-hojas-vida.service');
  const clon=(id,placa)=>({...structuredClone(elemento),id,placa,placaNormalizada:placa,estadoAdministrativo:'VIGENTE',vigenteHasta:null});
  const uno=clon(randomUUID(),'LOTE-01'),dos=clon(randomUUID(),'LOTE-02'),excluido=clon(randomUUID(),null),dup1=clon(randomUUID(),'REPETIDA'),dup2=clon(randomUUID(),'REPETIDA');
  dos.grupoElementosSimilares={fotografias:[]};let seleccion=[uno,dos,excluido,dup1,dup2];
  db.ubicacion={findFirst:async()=>({id:aula})};db.elemento.findMany=async()=>seleccion;
  db.elemento.findUnique=async({where})=>seleccion.find(e=>e.id===where.id)||elemento;
  db.trabajo.create=async({data})=>{const t={...data,estado:'PENDIENTE',creadoEn:new Date()};tareas.set(t.id,t);return t;};
  const upsertAnterior=db.trabajo.upsert;db.trabajo.upsert=async entrada=>{const t=await upsertAnterior(entrada); if(entrada.create.id&&t.id!==entrada.create.id&&!t.generacionDocumento){tareas.delete(t.id);t.id=entrada.create.id;tareas.set(t.id,t);}return t;};
  db.trabajo.findMany=async({where})=>[...tareas.values()].filter(t=>where.id.in.includes(t.id));
  db.generacionDocumento.create=async({data})=>{tareas.get(data.trabajoId).generacionDocumento=data;return data;};
  db.generacionDocumento.findUniqueOrThrow=async({where})=>tareas.get(where.trabajoId).generacionDocumento;
  const lote=new LotesHojasVidaService(db,new HojasVidaService(db),servicio,{registrar:()=>{}},jobs,worker,storage,{registrar:async()=>{}});lote.onModuleInit();
  await assert.rejects(()=>lote.solicitar({aulaId:aula,claveIdempotencia:'fuera'},{...u,aulas:new Set()}),e=>e.getStatus()===403);
  await assert.rejects(()=>lote.solicitar({aulaId:aula,elementoId,claveIdempotencia:'ambos'},u),e=>e.getStatus()===400);
  const solicitud={aulaId:aula,claveIdempotencia:'lote-primero'};const creado=await lote.solicitar(solicitud,u);assert.equal(creado.totales.elegibles,2);assert.equal(creado.totales.excluidos,3);assert.equal(creado.excluidos.filter(e=>e.motivos.includes('PLACA_DUPLICADA')).length,2);
  const cuenta=tareas.size;assert.equal((await lote.solicitar(solicitud,u)).id,creado.id);assert.equal(tareas.size,cuenta);
  const padre=tareas.get(creado.id);const frozen=structuredClone(padre.generacionDocumento.instantanea);
  uno.nombre='CAMBIO POSTERIOR';uno.datosTecnicos={serie:'NO_USAR'};
  for(const r of creado.resultados){const t=tareas.get(r.id);assert.notEqual(t.generacionDocumento.instantanea.documento.nombre,'CAMBIO POSTERIOR');const out=await handlers.get('HOJA_VIDA_GENERAR')(t,{signal:new AbortController().signal});t.estado='COMPLETADO';assert(out.resultadoArchivoId);const contenido=(await servicio.descargar(t.id,u)).contenido;writeFileSync(join(qa,'lote-'+r.placa+'.pdf'),contenido);assert.equal(t.generacionDocumento.instantanea.documento.placa,r.placa);assert.equal(t.generacionDocumento.instantanea.documento.mantenimientos.length,22);}
  await handlers.get('HOJAS_VIDA_AULA_GENERAR')(padre,{signal:new AbortController().signal});padre.estado='COMPLETADO';const completo=await lote.consultar(padre.id,u);assert.equal(completo.estadoResultado,'COMPLETO');assert.equal(completo.totales.generados,2);assert.equal(completo.progreso,100);assert(completo.resultados.every(r=>r.descarga));
  assert.equal(tareas.get(creado.resultados[1].id).generacionDocumento.instantanea.fotografiaBase64,'');
  const cantidadArchivos=archivos.size;await handlers.get('HOJAS_VIDA_AULA_GENERAR')(padre,{signal:new AbortController().signal});assert.equal(archivos.size,cantidadArchivos);assert.deepEqual(padre.generacionDocumento.instantanea,frozen);
  await assert.rejects(()=>lote.consultar(padre.id,{...u,aulas:new Set()}),e=>e.getStatus()===403);await assert.rejects(()=>lote.consultar(padre.id,{...u,id:'ajeno'}),e=>e.getStatus()===404);
  await assert.rejects(()=>servicio.descargar(creado.resultados[0].id,{...u,aulas:new Set()}),e=>e.getStatus()===403);
  // Fallo real del renderer de un hijo por imagen inválida; persistencia/agotamiento simulados.
  seleccion=[clon(randomUUID(),'BUENO'),clon(randomUUID(),'FALLA')];const fotoMala=randomUUID();seleccion[1].grupoElementosSimilares={fotografias:[{referenciaAlmacenamiento:fotoMala,archivoAlmacenadoId:fotoMala}]};
  const leer=storage.leerBinarioDocumental;storage.leerBinarioDocumental=async(id,...args)=>id===fotoMala?{contenido:Buffer.from('IMAGEN INVALIDA')}:leer(id,...args);
  const parcial=await lote.solicitar({aulaId:aula,claveIdempotencia:'parcial'},u);
  for(const r of parcial.resultados){const t=tareas.get(r.id);try{await handlers.get('HOJA_VIDA_GENERAR')(t,{signal:new AbortController().signal});t.estado='COMPLETADO';}catch{t.estado='FALLIDO';t.errorCodigo='RENDERIZADO_HOJA_VIDA_FALLIDO';}}
  await assert.rejects(()=>handlers.get('HOJAS_VIDA_AULA_GENERAR')(tareas.get(parcial.id),{signal:new AbortController().signal}),e=>e.getResponse().codigo==='LOTE_HOJA_VIDA_INCOMPLETO');tareas.get(parcial.id).estado='FALLIDO';
  const estado=await lote.consultar(parcial.id,u);assert.equal(estado.estadoResultado,'INCOMPLETO');assert.equal(estado.totales.generados,1);assert.equal(estado.totales.fallidos,1);assert(estado.resultados.find(r=>r.estado==='COMPLETADO').descarga);
  seleccion=[];const vacio=await lote.solicitar({aulaId:aula,claveIdempotencia:'vacio'},u);await handlers.get('HOJAS_VIDA_AULA_GENERAR')(tareas.get(vacio.id),{signal:new AbortController().signal});assert.equal(vacio.totales.elegibles,0);
  const {JobsWorker}=require('../dist/platform/jobs/jobs.worker');let liberar;const coordinador=new Promise(resolve=>{liberar=resolve;});let reclamaciones=0;
  const motor=new JobsWorker({reclamar:async tipos=>{reclamaciones++;if(reclamaciones===1)return {id:randomUUID(),tipo:'HOJAS_VIDA_AULA_GENERAR',correlationId:randomUUID(),leaseToken:randomUUID()};assert(!tipos.includes('HOJAS_VIDA_AULA_GENERAR'));return {id:randomUUID(),tipo:'HOJA_VIDA_GENERAR',correlationId:randomUUID(),leaseToken:randomUUID()};},completar:async()=>{},renovar:async()=>true,fallar:async()=>{}});
  motor.registrar('HOJAS_VIDA_AULA_GENERAR',async()=>{await coordinador;});motor.registrar('HOJA_VIDA_GENERAR',async()=>{});await motor.ejecutarUnaVez();await motor.ejecutarUnaVez();liberar();await motor.onModuleDestroy();
  writeFileSync(join(qa,'lote-resultado.json'),JSON.stringify({fecha:new Date().toISOString(),completo,parcial:estado,casos:['placas duplicadas excluidas','no elegible','sin fotografía','22 mantenimientos por equipo','captura estable','reintento sin duplicado','renderer fallido conserva otro PDF','ámbito y propiedad','vacío','plaza de worker para hijos'],persistencia:'simulada',renderizado:'PDF real'},null,2));
  console.log('Lote: selección coherente simulada, excluidos/duplicados, PDFs reales por equipo, sin foto, captura estable, reintento sin duplicados, fallo parcial, vacío y ámbito/propiedad correctos.');
 }
 console.log('Renderizado PDF real (3 casos), elegibilidad/ámbito/permiso, instantánea, reintento, compensación y propiedad simulados correctos. Sin PostgreSQL. Salidas: .temp/hv-pdf-qa');
}
main().catch(e=>{console.error(e);process.exitCode=1;});
