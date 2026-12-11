/* Smoke HTTP + PostgreSQL + worker + archivos reales. Usa exclusivamente un esquema temporal. */
require('dotenv').config();
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { mkdtemp, rm, mkdir, writeFile } = require('node:fs/promises');
const { join, resolve } = require('node:path');
const { tmpdir } = require('node:os');
const { spawnSync } = require('node:child_process');
const { deflateSync } = require('node:zlib');
const { PrismaClient } = require('@prisma/client');
const JSZip = require('jszip');
const { Workbook } = require('exceljs');
const request = require('supertest');
const { Test } = require('@nestjs/testing');
const { setTimeout: esperar } = require('node:timers/promises');

function pngAncho() {
 const chunk = (tipo, bytes) => { const data = Buffer.concat([Buffer.from(tipo), bytes]); let crc = 0xffffffff;
  for (const b of data) { crc ^= b; for (let i=0;i<8;i++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0); }
  const prefijo=Buffer.alloc(4); prefijo.writeUInt32BE(bytes.length); const sufijo=Buffer.alloc(4); sufijo.writeUInt32BE((crc ^ 0xffffffff) >>> 0);
  return Buffer.concat([prefijo,data,sufijo]); };
 const h=Buffer.alloc(13); h.writeUInt32BE(400); h.writeUInt32BE(200,4); h[8]=8; h[9]=2;
 const fila=Buffer.alloc(1201,230); fila[0]=0;
 return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',h),chunk('IDAT',deflateSync(Buffer.concat(Array.from({length:200},()=>fila)))),chunk('IEND',Buffer.alloc(0))]);
}
const parrafo = texto => `<w:p><w:r><w:t xml:space="preserve">${texto}</w:t></w:r></w:p>`;
const tabla = lista => `<w:tbl><w:tblPr><w:tblW w:w="9000" w:type="dxa"/></w:tblPr><w:tblGrid><w:gridCol w:w="2200"/><w:gridCol w:w="6800"/></w:tblGrid><w:tr><w:tc><w:tcPr><w:tcW w:w="2200" w:type="dxa"/></w:tcPr>${parrafo('{{#'+lista+'}}{{placa}}')}</w:tc><w:tc><w:tcPr><w:tcW w:w="6800" w:type="dxa"/></w:tcPr>${parrafo('{{nombre}}{{/'+lista+'}}')}</w:tc></w:tr></w:tbl>`;
async function docx(tipo) {
 const zip = new JSZip();
 zip.file('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>');
 zip.file('_rels/.rels','<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
 zip.file('word/_rels/document.xml.rels','<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>');
 zip.file('word/header1.xml','<w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'+parrafo('CONTROL TÉCNICO DE PRUEBA')+'</w:hdr>');
 zip.file('word/styles.xml','<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial"/><w:sz w:val="22"/></w:rPr></w:rPrDefault></w:docDefaults></w:styles>');
 const campos = tipo==='HOJA_VIDA' ? parrafo('Hoja de vida')+parrafo('Placa {{placa}}')+parrafo('{{nombre}}')+parrafo('Responsable {{profesorResponsable}}')+parrafo('Ubicación {{ubicacionActual}}')+parrafo('Dato ausente [{{campoNoDisponible}}]')+parrafo('{{%fotografia}}')
  : tipo==='TRASPASO' ? parrafo('Traspaso')+parrafo('{{profesorEntrega}} entrega a {{profesorRecibe}}')+tabla('elementos')
  : parrafo('Baja')+parrafo('{{motivo}}')+parrafo('Observación [{{observacion}}]')+tabla('elementos');
 zip.file('word/document.xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><w:body>'+campos+'<w:sectPr><w:headerReference w:type="default" r:id="rId1"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/></w:sectPr></w:body></w:document>');
 return zip.generateAsync({type:'nodebuffer',compression:'DEFLATE'});
}
async function main() {
 if(process.argv.includes('--hoja-vida-pdf') || process.argv.includes('--hojas-vida-aula')) {
  const test=process.env.TEST_DATABASE_URL;
  if(!test||process.env.TEST_DATABASE_CONFIRMED!=='true')throw Error('Se requiere TEST_DATABASE_URL exclusiva y TEST_DATABASE_CONFIRMED=true');
  const target=new URL(test),app=process.env.DATABASE_URL?new URL(process.env.DATABASE_URL):null;
  if(!/(?:^|[_-])(test|prueba|testing)(?:$|[_-])/i.test(decodeURIComponent(target.pathname.slice(1)))||(app&&target.host===app.host&&target.pathname===app.pathname))throw Error('La base debe ser exclusiva de pruebas y distinta de DATABASE_URL');
 }

 const base=process.env.TEST_DATABASE_URL || process.env.DATABASE_URL;
 const schema='test_documentos_'+randomUUID().replaceAll('-','');
 const url=new URL(base); url.searchParams.set('schema',schema);
 const admin=new PrismaClient({datasourceUrl:base});
 const carpeta=await mkdtemp(join(tmpdir(),'documentos-smoke-'));
 const qa=resolve('.temp/documentos-qa'); await mkdir(qa,{recursive:true});
 let app,db,creado=false;
 try {
  await admin.$executeRawUnsafe(`CREATE SCHEMA "${schema}"`); creado=true;
  const migracion=spawnSync(process.execPath,[require.resolve('prisma/build/index.js'),'migrate','deploy'],{env:{...process.env,DATABASE_URL:url.toString()},encoding:'utf8'});
  assert.equal(migracion.status,0,migracion.stderr);
  process.env.DATABASE_URL=url.toString(); process.env.STORAGE_ROOT=carpeta; process.env.COSMOS_AUTH_REQUIRED='false';
  const {AppModule}=require('../dist/app.module');
  const {PrismaService}=require('../dist/prisma/prisma.service');
  const {StorageService}=require('../dist/platform/storage/storage.service');
  const {CosmosJwtService}=require('../dist/platform/auth/cosmos-jwt.service');
  const {configureApp}=require('../dist/configure-app');
  const aulaId=randomUUID();
  let revocado=false;
  const usuario = token => ({id:token==='otro'?'otro':token==='admin'?'admin':'lector',administrador:token==='admin',permisos:new Set(revocado || token==='sin-permiso'?[]:['DOCUMENTO_HOJA_VIDA_GENERAR','DOCUMENTO_TRASPASO_GENERAR','DOCUMENTO_BAJA_GENERAR','DOCUMENTO_LAI_GENERAR']),aulas:new Set(token==='fuera'?[]:[aulaId]),bodegas:new Set()});
  const modulo=await Test.createTestingModule({imports:[AppModule]}).overrideProvider(CosmosJwtService).useValue({activo:()=>true,verificar:async token=>usuario(token)}).compile();
  app=modulo.createNestApplication(); configureApp(app); await app.init();
  db=app.get(PrismaService); const storage=app.get(StorageService);
  const http=request(app.getHttpServer());
  const aula=await db.ubicacion.create({data:{id:aulaId,nombre:'Aula sintética',tipo:'AULA'}});
  const profesor=await db.profesorResponsable.create({data:{nombre:'Responsable de prueba'}});
  const recibe=await db.profesorResponsable.create({data:{nombre:'Receptor de prueba'}});
  const foto=await storage.guardar({tipo:'FOTOGRAFIA',nombreOriginal:'foto.png',autorId:'admin',contenido:pngAncho()});
  const grupo=await db.grupoElementosSimilares.create({data:{nombre:'Equipo de prueba',fotografias:{create:{referenciaAlmacenamiento:foto.id,archivoAlmacenadoId:foto.id,nombre:'foto.png',mime:'image/png',actorId:'admin'}}}});
  const elemento=await db.elemento.create({data:{nombre:'Texto largo de prueba '.repeat(80),placa:'0000123',placaNormalizada:'0000123',estadoAdministrativo:'VIGENTE',estadoOperativo:'FUNCIONANDO',estadoObsolescencia:'NO_DETERMINADA',estadoUbicacion:'EN_UBICACION',estadoResponsabilidad:'CONFIRMADO',ubicacionActualId:aula.id,grupoElementosSimilaresId:grupo.id,asignacionesResponsable:{create:{profesorResponsableId:profesor.id,estado:'CONFIRMADO',fuente:'SMOKE',fuenteId:randomUUID(),actorId:'admin'}}}});
  await db.asignacionUbicacion.create({data:{elementoId:elemento.id,ubicacionId:aula.id,fuente:'SMOKE',fuenteId:randomUUID(),actorId:'admin'}});
  const traspaso=await db.traspasoResponsabilidad.create({data:{profesorEntregaId:profesor.id,profesorRecibeId:recibe.id,actorId:'admin',detalles:{create:{elementoId:elemento.id}}}});
  const baja=await db.baja.create({data:{motivo:'Retiro controlado de prueba',actorId:'admin',detalles:{create:{elementoId:elemento.id}}}});
  const subir=async(tipo,contenido,nombre)=>{
   const respuesta=await http.post('/api/v1/documentos/administracion/plantillas').auth('admin',{type:'bearer'}).field('tipo',tipo).field('version','qa-'+nombre).field('codigoInstitucional','PRUEBA-TECNICA').field('vigenteDesde','2026-01-01T00:00:00Z').attach('archivo',contenido,nombre).expect(201);
   return respuesta.body;
  };
  const plantillaHv=await subir('HOJA_VIDA',await docx('HOJA_VIDA'),'hoja.docx');
  const plantillaTraspaso=await subir('TRASPASO',await docx('TRASPASO'),'traspaso.docx');
  const plantillaBaja=await subir('BAJA',await docx('BAJA'),'baja.docx');
  const libro=new Workbook(); const hoja=libro.addWorksheet('Hoja de vida'); hoja.columns=[{width:25},{width:65}];
  hoja.headerFooter.oddHeader='Control de estructura';hoja.mergeCells('A8:B8');hoja.getCell('A8').value='Pie de control';hoja.getCell('A1').font={bold:true};
  hoja.getCell('A1').value='Placa {{placa}}'; hoja.getCell('A2').value='{{nombre}}'; hoja.getCell('A3').value='{{profesorResponsable}}'; hoja.getCell('A4').value='[{{campoNoDisponible}}]'; hoja.getCell('A6').value='{{%fotografia}}';
  const plantillaXlsx=await subir('HOJA_VIDA',Buffer.from(await libro.xlsx.writeBuffer()),'hoja.xlsx');
  await http.get('/api/v1/documentos/plantillas').expect(401);
  await http.get('/api/v1/documentos/administracion/plantillas').auth('lector',{type:'bearer'}).expect(403);
  const libroLai=new Workbook();const hojaLai=libroLai.addWorksheet('LAI');hojaLai.columns=[{width:25},{width:65}];
  hojaLai.getCell('A1').value='{{aulaNombre}}';hojaLai.getCell('A3').value='{{#filas}}{{placa}}';hojaLai.getCell('B3').value='{{descripcion}}{{/filas}}';
  const plantillaLai=await subir('LAI',Buffer.from(await libroLai.xlsx.writeBuffer()),'lai-versionada.xlsx');
  const cuerpoHv={tipo:'HOJA_VIDA',plantillaId:plantillaHv.id,claveIdempotencia:'hv-qa',solicitud:{elementoId:elemento.id}};
  await http.post('/api/v1/documentos/generaciones').auth('sin-permiso',{type:'bearer'}).send(cuerpoHv).expect(403);
  await http.post('/api/v1/documentos/generaciones').auth('fuera',{type:'bearer'}).send(cuerpoHv).expect(403);
  const generar=async(cuerpo,token='admin')=>(await http.post('/api/v1/documentos/generaciones').auth(token,{type:'bearer'}).send(cuerpo).expect(202)).body;
  const simultaneas=await Promise.all([generar(cuerpoHv,'lector'),generar(cuerpoHv,'lector')]); assert.equal(simultaneas[0].id,simultaneas[1].id);
  const hv=simultaneas[0];
  const repetida=await generar(cuerpoHv,'lector'); assert.equal(hv.id,repetida.id);
  await http.post('/api/v1/documentos/generaciones').auth('lector',{type:'bearer'}).send({...cuerpoHv,plantillaId:plantillaXlsx.id}).expect(409);
  const mixto=await http.post('/api/v1/documentos/generaciones/lote').auth('lector',{type:'bearer'}).send({solicitudes:[cuerpoHv,{tipo:'NO_EXISTE'}]}).expect(202);
  const hvXlsx=await generar({...cuerpoHv,plantillaId:plantillaXlsx.id,claveIdempotencia:'xlsx-qa'},'lector');
  const tr=await generar({tipo:'TRASPASO',plantillaId:plantillaTraspaso.id,claveIdempotencia:'tr-qa',solicitud:{id:traspaso.id}});
  const ba=await generar({tipo:'BAJA',plantillaId:plantillaBaja.id,claveIdempotencia:'ba-qa',solicitud:{id:baja.id}});
  const esperarTrabajo=async id=>{
   const inicio=Date.now();
   while(Date.now()-inicio<90000){const t=await db.trabajo.findUniqueOrThrow({where:{id}}); if(t.estado==='COMPLETADO')return t; if(t.estado==='FALLIDO')throw new Error('Falló '+t.tipo+' '+id); await esperar(100);}
   throw new Error('Tiempo agotado '+id);
  };
  await esperarTrabajo(mixto.body.id); const resultadoLote=(await http.get('/api/v1/trabajos/'+mixto.body.id).auth('lector',{type:'bearer'}).expect(200)).body.resultado; assert.equal(resultadoLote.aceptadas,1);assert.equal(resultadoLote.rechazadas,1);
  const descargar=async(id,token)=>http.get('/api/v1/documentos/generaciones/'+id+'/descarga').auth(token,{type:'bearer'}).buffer(true).parse((res,fin)=>{const partes=[];res.on('data',b=>partes.push(b));res.on('end',()=>fin(null,Buffer.concat(partes)));res.on('error',fin);}).expect(200);
  await Promise.all([hv,hvXlsx,tr,ba].map(g=>esperarTrabajo(g.id)));
  await http.get('/api/v1/documentos/generaciones/'+hv.id).auth('otro',{type:'bearer'}).expect(404);
  const resultadoHv=(await descargar(hv.id,'lector')).body;
  const zipHv=await JSZip.loadAsync(resultadoHv); const xml=await zipHv.file('word/document.xml').async('string');
  assert((await zipHv.file('word/header1.xml').async('string')).includes('CONTROL TÉCNICO DE PRUEBA'));assert(xml.includes('0000123')); assert(!xml.includes('{{')); assert(!xml.includes('undefined'));
  const extension=/<wp:extent[^>]*cx="(\d+)"[^>]*cy="(\d+)"/.exec(xml); assert(extension,'Fotografía DOCX ausente'); assert(Math.abs(Number(extension[1])/Number(extension[2])-2)<0.01);
  const salidaXlsx=(await descargar(hvXlsx.id,'lector')).body; const leido=new Workbook();await leido.xlsx.load(salidaXlsx); const textos=[];leido.worksheets[0].eachRow(f=>f.eachCell(c=>textos.push(c.text)));assert(textos.includes('[]'));const imgXlsx=leido.worksheets[0].getImages()[0].range.ext;assert(Math.abs(imgXlsx.width/imgXlsx.height-2)<0.01);assert.equal(leido.worksheets[0].getCell('A1').font.bold,true);assert.equal(leido.worksheets[0].getColumn(1).width,25);assert(leido.worksheets[0].model.merges.some(r=>leido.worksheets[0].getCell(r.split(':')[0]).text==='Pie de control'));assert.equal(textos.filter(t=>t.length>30 && elemento.nombre.includes(t)).join(''),elemento.nombre);
  const lai=await generar({tipo:'LAI',solicitud:{aulaId,fechaCorte:new Date().toISOString(),claveIdempotencia:'lai-paquete-qa'}},'lector');
  await esperarTrabajo(lai.id);
  const laiVersionada=await generar({tipo:'LAI',plantillaId:plantillaLai.id,claveIdempotencia:'lai-versionada-qa',solicitud:{aulaId,fechaCorte:new Date().toISOString(),claveIdempotencia:'modelo-lai-qa'}},'lector');
  await esperarTrabajo(laiVersionada.id);
  const estadoLai=await http.get('/api/v1/documentos/generaciones/'+laiVersionada.id).auth('lector',{type:'bearer'}).expect(200);assert.equal(estadoLai.body.metadatos.elementosIncluidos.length,1);
  const {RenderizadorOfficeService}=require('../dist/platform/documentos/renderizador-office.service');
  const motor=new RenderizadorOfficeService();const tablaLibro=new Workbook();const tablaHoja=tablaLibro.addWorksheet('Tabla');tablaHoja.columns=[{width:20},{width:40}];tablaHoja.pageSetup.printArea='A1:B5';
  tablaHoja.getCell('A1').value='{{motivo}}';tablaHoja.getCell('A3').value='{{#elementos}}{{placa}}';tablaHoja.getCell('B3').value='{{nombre}}{{/elementos}}';tablaHoja.mergeCells('A5:B5');tablaHoja.getCell('A5').value='Pie de tabla';
  const tablaSalida=await motor.renderizar(Buffer.from(await tablaLibro.xlsx.writeBuffer()),'XLSX',{motivo:'Control',elementos:[{placa:'001',nombre:'Primero'},{placa:'002',nombre:'Segundo'}]}, {},['motivo','elementos']);
  const tablaLeida=new Workbook();await tablaLeida.xlsx.load(tablaSalida);assert.equal(tablaLeida.worksheets[0].getCell('A4').text,'002');assert(tablaLeida.worksheets[0].model.merges.includes('A6:B6'));assert.equal(tablaLeida.worksheets[0].pageSetup.printArea,'A1:B6');
  const sinFoto=await motor.renderizar(await docx('HOJA_VIDA'),'DOCX',{placa:'000',nombre:'Sin fotografía',profesorResponsable:'Responsable',campoNoDisponible:null}, {},['placa','nombre','profesorResponsable']);
  const zipSinFoto=await JSZip.loadAsync(sinFoto);const xmlSinFoto=await zipSinFoto.file('word/document.xml').async('string');assert(!xmlSinFoto.includes('{{'));assert(!xmlSinFoto.includes('<wp:extent'));
  const salidas={ 'tabla-repetible.xlsx':tablaSalida,'hoja-sin-foto.docx':sinFoto, 'lai-versionada.xlsx':(await descargar(laiVersionada.id,'lector')).body, 'lai.xlsx':(await descargar(lai.id,'lector')).body, 'hoja-vida.docx':resultadoHv,'hoja-vida.xlsx':salidaXlsx,'traspaso.docx':(await descargar(tr.id,'admin')).body,'baja.docx':(await descargar(ba.id,'admin')).body };
  for(const [nombre,bytes] of Object.entries(salidas))await writeFile(join(qa,nombre),bytes);
  // La aprobación afecta nuevas solicitudes y no reescribe la instantánea anterior.
  await http.post('/api/v1/documentos/administracion/plantillas/'+plantillaHv.id+'/aprobacion').auth('lector',{type:'bearer'}).send({aprobada:true,referencia:'PRUEBA SINTÉTICA'}).expect(403);
  await http.post('/api/v1/documentos/administracion/plantillas/'+plantillaHv.id+'/aprobacion').auth('admin',{type:'bearer'}).send({aprobada:true,referencia:'PRUEBA SINTÉTICA SIN VALIDEZ INSTITUCIONAL'}).expect(201);
  const historial=await http.get('/api/v1/documentos/generaciones/'+hv.id).auth('lector',{type:'bearer'}).expect(200);assert.equal(historial.body.metadatos.plantilla.aprobacionInstitucional,false);
  const aprobada=await generar({...cuerpoHv,claveIdempotencia:'aprobada-sintetica-qa'},'lector');assert.equal(aprobada.metadatos.plantilla.aprobacionInstitucional,true);await esperarTrabajo(aprobada.id);
  await http.post('/api/v1/documentos/administracion/plantillas/'+plantillaHv.id+'/retirar').auth('admin',{type:'bearer'}).expect(201);
  await http.post('/api/v1/documentos/generaciones').auth('lector',{type:'bearer'}).send({...cuerpoHv,claveIdempotencia:'retirada-qa'}).expect(404);
  await assert.rejects(()=>db.plantillaDocumento.update({where:{id:plantillaHv.id},data:{version:'sobrescrita'}}));
  const fija=await db.generacionDocumento.findUniqueOrThrow({where:{trabajoId:hv.id}});
  await assert.rejects(()=>db.generacionDocumento.update({where:{id:fija.id},data:{instantanea:{alterada:true}}}));
  // Simula pérdida de confirmación después de publicar: el reintento conserva el mismo binario.
  const antes=await db.trabajo.findUniqueOrThrow({where:{id:hv.id}});
  const cantidadArchivos=await db.archivoAlmacenado.count();
  await db.trabajo.update({where:{id:hv.id},data:{estado:'PENDIENTE',intentos:0,terminadoEn:null}});
  await esperarTrabajo(hv.id);
  assert.equal((await db.trabajo.findUniqueOrThrow({where:{id:hv.id}})).resultadoArchivoId,antes.resultadoArchivoId);
  assert.equal(await db.archivoAlmacenado.count(),cantidadArchivos);
  // Cien referencias independientes a salidas ya completadas ejercitan el límite del paquete.
  const original=await db.generacionDocumento.findUniqueOrThrow({where:{trabajoId:hv.id}});
  const volumen=[hv.id,hvXlsx.id,lai.id];
  for(let i=0;i<97;i++){
    const t=await db.trabajo.create({data:{tipo:'DOCUMENTO_GENERAR',autorId:'lector',parametros:antes.parametros,claveIdempotencia:randomUUID(),correlationId:randomUUID(),estado:'COMPLETADO',progreso:100,resultadoArchivoId:antes.resultadoArchivoId}});
    await db.generacionDocumento.create({data:{trabajoId:t.id,tipo:original.tipo,plantillaId:original.plantillaId,instantanea:original.instantanea,filtros:original.filtros,elementosIncluidos:original.elementosIncluidos,ambitos:original.ambitos,generadoEn:new Date()}});
    volumen.push(t.id);
  }
  const paquete=(await http.post('/api/v1/documentos/paquetes').auth('lector',{type:'bearer'}).send({generacionIds:volumen,claveIdempotencia:'paquete-qa'}).expect(202)).body;
  const inicioSalud=Date.now();await http.get('/api/v1/health').expect(200);assert(Date.now()-inicioSalud<3000,'La API quedó bloqueada durante el paquete');
  await esperarTrabajo(paquete.id);
  const zipPaquete=await JSZip.loadAsync((await descargar(paquete.id,'lector')).body); assert.equal(Object.keys(zipPaquete.files).length,101);
  // Una plantilla sin los campos mínimos nunca publica una salida parcial.
  const mala=await subir('HOJA_VIDA',await docx('BAJA'),'incompatible.docx');
  const rechazada=await generar({...cuerpoHv,plantillaId:mala.id,claveIdempotencia:'incompatible-qa'},'lector');
  await assert.rejects(()=>esperarTrabajo(rechazada.id));
  const fallo=await db.trabajo.findUniqueOrThrow({where:{id:rechazada.id}});
  assert.equal(fallo.resultadoArchivoId,null);assert.equal(fallo.errorCodigo,'PLANTILLA_NO_CUBRE_MODELO_DOCUMENTAL');
  revocado=true;
  await http.get('/api/v1/documentos/generaciones/'+paquete.id+'/descarga').auth('lector',{type:'bearer'}).expect(403);
  revocado=false;
  const trabajoHv=await db.trabajo.findUniqueOrThrow({where:{id:hv.id}});
  await http.get('/api/v1/archivos/'+trabajoHv.resultadoArchivoId).auth('fuera',{type:'bearer'}).expect(403);
  assert.equal(await db.generacionDocumento.count({where:{trabajoId:hv.id}}),1);
  if(process.argv.includes('--hoja-vida-pdf')) {
   const pedirPdf=(clave,token='lector')=>http.post('/api/v1/documentos/generaciones').auth(token,{type:'bearer'}).send({tipo:'HOJA_VIDA',solicitud:{elementoId:elemento.id,claveIdempotencia:clave}});
   await pedirPdf('fuera','fuera').expect(403); await pedirPdf('permiso','sin-permiso').expect(403);
   const placaAntes=elemento.placa;await db.elemento.update({where:{id:elemento.id},data:{placa:null}});await pedirPdf('inelegible').expect(409);await db.elemento.update({where:{id:elemento.id},data:{placa:placaAntes}});
   const pdf=(await pedirPdf('pdf-aceptacion').expect(202)).body;assert.equal((await pedirPdf('pdf-aceptacion').expect(202)).body.id,pdf.id);
   await esperarTrabajo(pdf.id);const bytes=(await descargar(pdf.id,'lector')).body;assert(Buffer.from(bytes).subarray(0,4).equals(Buffer.from('%PDF')));
   await http.get('/api/v1/documentos/generaciones/'+pdf.id).auth('otro',{type:'bearer'}).expect(404);
   await http.get('/api/v1/documentos/generaciones/'+pdf.id+'/descarga').auth('fuera',{type:'bearer'}).expect(403);
   const registro=await db.generacionDocumento.findUniqueOrThrow({where:{trabajoId:pdf.id}});await assert.rejects(()=>db.generacionDocumento.update({where:{id:registro.id},data:{instantanea:{alterada:true}}}));
   await writeFile(join(qa,'hoja-vida-aceptacion.pdf'),bytes);
   await http.patch('/api/v1/elementos/'+elemento.id).auth('admin',{type:'bearer'}).send({atributosTecnicos:{serie:'SERIAL-ACEPTACION-NUEVO'}}).expect(200);
   const nueva=(await pedirPdf('pdf-serial-nuevo').expect(202)).body;await esperarTrabajo(nueva.id);
   const capturaNueva=await db.generacionDocumento.findUniqueOrThrow({where:{trabajoId:nueva.id}});assert.equal(capturaNueva.instantanea.datosTecnicos.serie,'SERIAL-ACEPTACION-NUEVO');
   assert.deepEqual((await db.generacionDocumento.findUniqueOrThrow({where:{id:registro.id}})).instantanea,registro.instantanea);
   await writeFile(join(qa,'hoja-vida-serial-nuevo.pdf'),(await descargar(nueva.id,'lector')).body);

  }
  if(process.argv.includes('--hojas-vida-aula')) {
   const {PDFDocument}=require('pdf-lib');
   const pedir=(clave,token='lector')=>http.post('/api/v1/documentos/generaciones').auth(token,{type:'bearer'}).send({tipo:'HOJA_VIDA',solicitud:{aulaId,claveIdempotencia:clave}});
   await pedir('fuera','fuera').expect(403);await pedir('sinpermiso','sin-permiso').expect(403);
   const lote=(await pedir('aula-aceptacion').expect(202)).body;
   assert.equal((await pedir('aula-aceptacion').expect(202)).body.id,lote.id);
   await esperarTrabajo(lote.id);
   const final=(await http.get('/api/v1/documentos/generaciones/'+lote.id).auth('lector',{type:'bearer'}).expect(200)).body;
   assert.equal(final.estadoResultado,'COMPLETO');assert(final.totales.generados>0);
   for(const r of final.resultados){const contenido=(await descargar(r.id,'lector')).body;assert((await PDFDocument.load(contenido)).getPageCount()>0);const snapshot=await db.generacionDocumento.findUniqueOrThrow({where:{trabajoId:r.id}});assert.equal(snapshot.filtros.loteId,lote.id);assert.equal(snapshot.filtros.elementoId,r.elementoId);await http.get('/api/v1/documentos/generaciones/'+r.id+'/descarga').auth('fuera',{type:'bearer'}).expect(403);}
   await http.get('/api/v1/documentos/generaciones/'+lote.id).auth('fuera',{type:'bearer'}).expect(403);
   await http.get('/api/v1/trabajos/'+lote.id).auth('fuera',{type:'bearer'}).expect(403);
   await http.get('/api/v1/documentos/generaciones/'+lote.id).auth('otro',{type:'bearer'}).expect(404);
   await writeFile(join(qa,'lote-hojas-vida-aceptacion.json'),JSON.stringify(final,null,2));
  }
  await writeFile(join(qa,'resultado.json'),JSON.stringify({fecha:new Date().toISOString(),documentos:Object.keys(salidas),verificaciones:['DOCX y XLSX reales','fotografía 2:1','faltantes vacíos y fotografía ausente','encabezado, ancho, estilo y combinaciones preservados','filas repetidas y área de impresión ajustadas','idempotencia','permisos y ámbito','paquete asíncrono de 100 referencias y API disponible','reintento sin duplicado','plantilla incompatible sin publicación','revocación','migraciones desde cero','lote con resultados independientes','aprobación y retiro auditados','instantáneas y versiones inmutables','LAI con plantilla seleccionada'],aprobacionInstitucional:false},null,2));
  console.log('Smoke documental completo correcto. Artefactos sintéticos para control visual: '+qa);
 } finally {
  if(app)await app.close();
  if(creado)await admin.$executeRawUnsafe(`DROP SCHEMA "${schema}" CASCADE`);
  await admin.$disconnect();assert.equal(resolve(carpeta,'..'),resolve(tmpdir()));assert(carpeta.includes('documentos-smoke-'));await rm(carpeta,{recursive:true,force:true});
 }
}
main().catch(e=>{console.error(e.stack);process.exitCode=1;});


