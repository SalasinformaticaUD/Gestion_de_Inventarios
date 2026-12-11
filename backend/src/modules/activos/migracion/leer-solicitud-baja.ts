import { BadRequestException, ServiceUnavailableException } from '@nestjs/common';
import { spawn } from 'node:child_process';
import { join } from 'node:path';
export async function leerSolicitudBaja(contenido: Buffer) {
  if (contenido.length>10_000_000 || contenido.subarray(0,5).toString()!=='%PDF-') throw new BadRequestException({codigo:'PDF_SOLICITUD_INVALIDO'});
  const texto = await new Promise<string>((resolve,reject)=>{
    const child=spawn(process.env.PDF_PYTHON_EXECUTABLE || 'python',[join(process.cwd(),'scripts/pdf/extraer_texto.py')],{shell:false,windowsHide:true});
    let salida='';let bytes=0; const timer=setTimeout(()=>{child.kill();reject(new BadRequestException({codigo:'PDF_TIEMPO_EXCEDIDO'}));},15000);
    child.on('error',()=>{clearTimeout(timer);reject(new ServiceUnavailableException({codigo:'LECTOR_PDF_NO_DISPONIBLE'}));});
    child.stdout.on('data',(b:Buffer)=>{bytes+=b.length;if(bytes>2_000_000){child.kill();reject(new BadRequestException({codigo:'PDF_TEXTO_EXCEDIDO'}));}else salida+=b.toString('utf8');});
    child.stderr.resume();child.stdin.on('error',()=>undefined);
    child.on('close',code=>{clearTimeout(timer);if(code===0)resolve(salida);else if(code===42)reject(new ServiceUnavailableException({codigo:'LECTOR_PDF_NO_DISPONIBLE'}));else reject(new BadRequestException({codigo:'PDF_NO_PROCESABLE'}));});child.stdin.end(contenido);
  });
  const paginas=JSON.parse(texto) as Array<{pagina:number;texto:string}>;
  const bienes: Array<{tabla:number;fila:number;item:string;placaOriginal:string;descripcion:string;sede:string;dependencia:string;cantidad:number;conceptoTecnico:string;observaciones:string;pagina:number}>=[];
  for(const p of paginas){
    if(!/SOLICITUD BAJA DE BIEN TANGIBLE/i.test(p.texto))continue;
    const lineas=p.texto.split(/\r?\n/);const inicio=lineas.findIndex(l=>/ELEMENTOS A DAR DE BAJA/i.test(l));const fin=lineas.findIndex((l,i)=>i>inicio&&/Funcionario que entrega/i.test(l));
    if(inicio<0||fin<0)continue;
    const bloque=lineas.slice(inicio+1,fin);if(bloque.filter(l=>/^\s*\d{6,}\s{2,}\d+\s{2,}/.test(l)).length!==1)continue;
    const fila=bloque.findIndex(l=>/^\s*\d{6,}\s{2,}\d+\s{2,}/.test(l));
    if(fila<0)continue;
    const partes=bloque[fila].trim().split(/\s{2,}/);
    if(partes.length!==5 || !/^\d+$/.test(partes[1]))continue;
    const colObs=bloque[fila].lastIndexOf(partes[4]);
    const obs=bloque.filter((l,i)=>i!==fila && l.search(/\S/)>=colObs-3 && !/OBSERVACIONES/.test(l)).map(l=>l.trim());
    bienes.push({tabla:1,fila:1,item:'1',placaOriginal:partes[0],cantidad:Number(partes[1]),descripcion:partes[2],conceptoTecnico:partes[3],observaciones:[...obs.slice(0,1),partes[4],...obs.slice(1)].join(' '),pagina:p.pagina,sede:'',dependencia:''});
  }
  const cuerpo=paginas.map(p=>p.texto).join('\n');
  const fecha=/Fecha:\s*(\d{1,2})\s*\/\s*(\d{1,2})\s*\/\s*(\d{4})/.exec(cuerpo);
  return {formato:'GIF-PR-001-FR-001',clasificacion:'SOLICITUD_BAJA_PENDIENTE',versionPlantilla:/Versi[óo]n:\s*(\S+)/i.exec(cuerpo)?.[1]??null,fechaSolicitudOriginal:fecha?`${fecha[1]}/${fecha[2]}/${fecha[3]}`:null,
    fechaEfectiva:null,fechaAprobacionPlantilla:/Fecha de Aprobaci[óo]n:[\s\S]{0,250}?(\d{2}\/\d{2}\/\d{4})/i.exec(cuerpo)?.[1]??null,
    personasLiterales:cuerpo.split(/\r?\n/).filter(l=>/NOMBRE:|CARGO:/.test(l)).map(l=>l.trim()),paginas,bienes,
    faltantes:['EVIDENCIA_ENTREGA_Y_VISTO_BUENO','CONCEPTO_TECNICO_ADJUNTO','FECHA_EFECTIVA_CONFIRMADA',...(bienes.length===1?[]:['TABLA_REQUIERE_REVISION'])]};
}
