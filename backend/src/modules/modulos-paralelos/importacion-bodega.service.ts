import { BadRequestException, ConflictException, Inject, Injectable, OnModuleInit } from '@nestjs/common';
import type { Prisma, RegistroImportacion } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AdaptadoresImportacionService } from '../../platform/importaciones/adaptadores-importacion.service';
import type { AdaptadorImportacion, ContextoImportacion, FilaFuente, ValidacionFila } from '../../platform/importaciones/importaciones.contract';
import { extraerMapeada, filaNoMapeada, hojasMapeadas, prepararMapeadas } from '../../platform/importaciones/mapeo-xlsx';
import { BODEGA_API } from './contracts/modulos-paralelos-api';
import type { BodegaApi, CrearInsumoInicial } from './contracts/modulos-paralelos-api';
const campos=['nombre','marca','presentacion','factorUnidades','existenciasCerradas','unidadesSueltas'];
@Injectable()
export class ImportacionBodegaService implements AdaptadorImportacion, OnModuleInit {
  readonly fuente='INVENTARIO_BODEGA'; readonly version='1';
  constructor(private readonly prisma: PrismaService, private readonly adaptadores: AdaptadoresImportacionService, @Inject(BODEGA_API) private readonly bodega: BodegaApi) {}
  onModuleInit(){this.adaptadores.registrar(this);}
  private opciones(valor: Prisma.JsonValue){
    const hojas=hojasMapeadas(valor,campos,campos.filter(c=>c!=='marca'));
    const categoriaId=(valor as {categoriaId?:unknown}).categoriaId;
    if(typeof categoriaId!=='string' || !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(categoriaId))throw new BadRequestException({codigo:'CATEGORIA_IMPORTACION_INVALIDA'});
    return {hojas,categoriaId};
  }
  async validarOpciones(valor: Prisma.JsonValue){const o=this.opciones(valor);if(!await this.prisma.categoriaBodega.findUnique({where:{id:o.categoriaId}}))throw new BadRequestException({codigo:'CATEGORIA_NO_ENCONTRADA'});}
  async validar(fila: FilaFuente, contexto: ContextoImportacion):Promise<ValidacionFila>{
    const o=this.opciones(contexto.opciones);let v:Record<string,string>|null;
    try{v=extraerMapeada(fila,o.hojas);}catch{return {clasificacion:'INCOMPLETA',motivos:['CELDA_INVALIDA_O_FORMULA'],valoresNormalizados:{}};}
    if(!v)return filaNoMapeada();
    const numericos=['factorUnidades','existenciasCerradas','unidadesSueltas'];
    const factor=Number(v.factorUnidades),cerradas=Number(v.existenciasCerradas),sueltas=Number(v.unidadesSueltas);
    if(!v.nombre || v.nombre.length>200 || !v.presentacion || v.presentacion.length>200 || (v.marca?.length??0)>200 || numericos.some(c=>!/^\d+$/.test(v![c]) || !Number.isSafeInteger(Number(v![c]))) || factor<1 || factor>2147483647 || sueltas>=factor || !Number.isSafeInteger(cerradas*factor+sueltas) || cerradas*factor+sueltas>2147483647)return {clasificacion:'INCOMPLETA',motivos:['DATOS_O_CANTIDADES_BODEGA_INVALIDOS'],valoresNormalizados:{}};
    const valores={categoriaId:o.categoriaId,nombre:v.nombre,marca:v.marca??'',presentacion:v.presentacion,factorUnidades:factor,existenciasCerradas:cerradas,unidadesSueltas:sueltas,reglaPrecedencia:'SOLO_ALTA_CON_INVENTARIO_INICIAL'};
    const existente=await this.prisma.insumoBodega.findFirst({where:{categoriaId:o.categoriaId,nombre:{equals:v.nombre,mode:'insensitive'},presentacion:{equals:v.presentacion,mode:'insensitive'},marca:v.marca?{equals:v.marca,mode:'insensitive'}:null}});
    if(existente)return {clasificacion:'EN_CONFLICTO',motivos:['INSUMO_EXISTENTE_NO_SE_REEMPLAZA_NI_REABASTECE'],valoresNormalizados:valores};
    return {clasificacion:'LISTA',motivos:[],valoresNormalizados:valores};
  }
  preparar(filas:readonly FilaFuente[],contexto:ContextoImportacion){return prepararMapeadas(filas,f=>this.validar(f,contexto),v=>JSON.stringify([v.valoresNormalizados.categoriaId,v.valoresNormalizados.nombre,v.valoresNormalizados.marca,v.valoresNormalizados.presentacion]).toLowerCase());}
  async consolidar(registro:RegistroImportacion,contexto:ContextoImportacion,tx:Prisma.TransactionClient):Promise<Prisma.InputJsonObject>{
    if(registro.importacionId!==contexto.importacionId || registro.clasificacion!=='LISTA' || registro.decision!=='CONFIRMAR' || registro.decididoPor!==contexto.actorId)throw new ConflictException({codigo:'REGISTRO_NO_CONFIRMADO_POR_ACTOR'});
    if(registro.consolidadoEn)return registro.resultado as Prisma.InputJsonObject;
    const opciones=this.opciones(contexto.opciones);
    const v=registro.valoresNormalizados as unknown as Omit<CrearInsumoInicial,'actorId'>;
    if(v.categoriaId!==opciones.categoriaId)throw new ConflictException({codigo:'CATEGORIA_DISTINTA_DEL_MAPEO'});
    const creado=await this.bodega.registrarInicial({categoriaId:v.categoriaId,nombre:v.nombre,marca:v.marca||undefined,presentacion:v.presentacion,factorUnidades:v.factorUnidades,existenciasCerradas:v.existenciasCerradas,unidadesSueltas:v.unidadesSueltas,actorId:contexto.actorId},tx);
    return {insumoId:creado.id,saldoInicialNormalizado:creado.saldoNormalizado,registroId:registro.id,archivoId:contexto.archivoId,hoja:registro.hoja,fila:registro.fila,versionAdaptador:this.version,reglaPrecedencia:'SOLO_ALTA_CON_INVENTARIO_INICIAL'};
  }
}
