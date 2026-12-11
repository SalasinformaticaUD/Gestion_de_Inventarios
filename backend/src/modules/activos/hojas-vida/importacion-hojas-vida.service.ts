import { ConflictException, Injectable, OnModuleInit } from '@nestjs/common';
import type { Prisma, RegistroImportacion } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { AdaptadoresImportacionService } from '../../../platform/importaciones/adaptadores-importacion.service';
import type { AdaptadorImportacion, ContextoImportacion, FilaFuente, ValidacionFila } from '../../../platform/importaciones/importaciones.contract';
import { extraerMapeada, filaNoMapeada, hojasMapeadas, prepararMapeadas } from '../../../platform/importaciones/mapeo-xlsx';
import { normalizarPlaca } from '../domain/normalizar-placa';
import { bloquearElemento } from '../domain/bloquear-elemento';
import { isDeepStrictEqual } from 'node:util';
@Injectable()
export class ImportacionHojasVidaService implements AdaptadorImportacion, OnModuleInit {
  readonly fuente = 'HOJA_VIDA'; readonly version = '1';
  constructor(private readonly prisma: PrismaService, private readonly adaptadores: AdaptadoresImportacionService) {}
  onModuleInit() { this.adaptadores.registrar(this); }
  private hojas(opciones: Prisma.JsonValue) {
    const hojas = hojasMapeadas(opciones,['elementoId','placa','datosTecnicos'],['datosTecnicos']);
    if (hojas.some(h => !h.columnas.elementoId && !h.columnas.placa)) throw new ConflictException({ codigo: 'IDENTIDAD_EXACTA_REQUERIDA' });
    return hojas;
  }
  async validarOpciones(opciones: Prisma.JsonValue) { this.hojas(opciones); }
  async validar(fila: FilaFuente, contexto: ContextoImportacion): Promise<ValidacionFila> {
    let valores: Record<string,string> | null;
    try { valores=extraerMapeada(fila,this.hojas(contexto.opciones)); } catch { return {clasificacion:'INCOMPLETA',motivos:['CELDA_INVALIDA_O_FORMULA'],valoresNormalizados:{}}; }
    if (!valores) return filaNoMapeada();
    const placa=normalizarPlaca(valores.placa); const id=valores.elementoId;
    if ((!id && !placa) || (id && !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id))) return {clasificacion:'INCOMPLETA',motivos:['IDENTIDAD_EXACTA_REQUERIDA'],valoresNormalizados:{}};
    let datos: Prisma.InputJsonObject;
    try {
      const valor: unknown=JSON.parse(valores.datosTecnicos);
      if (!valor || typeof valor!=='object' || Array.isArray(valor) || !Object.keys(valor).length || Object.keys(valor).length>50 || Object.entries(valor).some(([k,v])=>!k.trim() || k.length>100 || ['__proto__','constructor','prototype'].includes(k) || (v!==null && !['string','number','boolean'].includes(typeof v)))) throw new Error();
      datos=valor as Prisma.InputJsonObject;
    } catch { return {clasificacion:'INCOMPLETA',motivos:['DATOS_TECNICOS_OBJETO_SIMPLE_REQUERIDO'],valoresNormalizados:{}}; }
    const encontrados=await this.prisma.elemento.findMany({where:{vigenteHasta:null,estadoAdministrativo:'VIGENTE',OR:[...(id?[{id}]:[]),...(placa?[{placaNormalizada:placa}]:[])]},include:{hojaVida:true},take:2});
    const elemento=encontrados[0];
    if (encontrados.length!==1 || (id && elemento.id!==id.toLowerCase()) || (placa && elemento.placaNormalizada!==placa)) return {clasificacion:'EN_CONFLICTO',motivos:['IDENTIDAD_AUSENTE_AMBIGUA_O_DISCORDANTE'],valoresNormalizados:{}};
    const normalizados={elementoId:elemento.id,placaNormalizada:placa,datosTecnicos:datos,reglaPrecedencia:'ALTA_EXPEDIENTE_SIN_SOBRESCRITURA'};
    if (elemento.hojaVida || (elemento.datosTecnicos !== null)) return {clasificacion:isDeepStrictEqual(elemento.hojaVida?.datosTecnicos ?? elemento.datosTecnicos,datos)?'DUPLICADA':'EN_CONFLICTO',motivos:['DATOS_TECNICOS_EXISTENTES_NO_SE_SOBRESCRIBEN'],valoresNormalizados:normalizados};
    return {clasificacion:'LISTA',motivos:[],valoresNormalizados:normalizados};
  }
  preparar(filas: readonly FilaFuente[], contexto: ContextoImportacion) { return prepararMapeadas(filas,f=>this.validar(f,contexto),v=>typeof v.valoresNormalizados.elementoId==='string'?v.valoresNormalizados.elementoId:null); }
  async consolidar(registro: RegistroImportacion, contexto: ContextoImportacion, tx: Prisma.TransactionClient): Promise<Prisma.InputJsonObject> {
    if (registro.importacionId!==contexto.importacionId || registro.clasificacion!=='LISTA' || registro.decision!=='CONFIRMAR' || registro.decididoPor!==contexto.actorId) throw new ConflictException({codigo:'REGISTRO_NO_CONFIRMADO_POR_ACTOR'});
    if (registro.consolidadoEn) return registro.resultado as Prisma.InputJsonObject;
    const v=registro.valoresNormalizados as {elementoId:string;placaNormalizada:string|null;datosTecnicos:Prisma.InputJsonObject};
    await bloquearElemento(tx,v.elementoId);
    const elemento=await tx.elemento.findUnique({where:{id:v.elementoId},include:{hojaVida:true}});
    if (!elemento || elemento.vigenteHasta || elemento.estadoAdministrativo!=='VIGENTE' || (v.placaNormalizada && elemento.placaNormalizada!==v.placaNormalizada) || elemento.hojaVida || (elemento.datosTecnicos !== null)) throw new ConflictException({codigo:'ELEMENTO_CAMBIO_O_DATOS_TECNICOS_EXISTENTES'});
    const creada=await tx.hojaVida.create({data:{elementoId:elemento.id,datosTecnicos:v.datosTecnicos}});
    return {hojaVidaId:creada.id,elementoId:elemento.id,registroId:registro.id,archivoId:contexto.archivoId,hoja:registro.hoja,fila:registro.fila,versionAdaptador:this.version,reglaPrecedencia:'ALTA_EXPEDIENTE_SIN_SOBRESCRITURA'};
  }
}
