import { createHash } from 'node:crypto';
import { JobsService } from '../jobs/jobs.service';
import { JobsWorker, type ContextoTrabajo } from '../jobs/jobs.worker';
import type { Trabajo } from '@prisma/client';
import { GeneracionesDocumentalesService } from './generaciones-documentales.service';
import { BadRequestException, ForbiddenException, Injectable, NotFoundException, OnModuleInit, HttpException } from '@nestjs/common';
import type { UsuarioCosmos } from '../auth/auth.contract';
import type { ArchivoMeta } from '../storage/storage.contract';
import { PrismaService } from '../../prisma/prisma.service';

export interface AdaptadorDocumento {
  tipo: string;
  tipoTrabajo: string;
  formato: 'XLSX' | 'DOCX' | 'PDF';
  permiso: string;
  plantilla(): Promise<unknown>;
  solicitar(entrada: unknown, usuario: UsuarioCosmos): Promise<unknown>;
  consultar(id: string, usuario: UsuarioCosmos): Promise<unknown>;
  descargar(id: string, usuario: UsuarioCosmos): Promise<{ archivo: ArchivoMeta; contenido: Buffer }>;
}

@Injectable()
export class DocumentosService implements OnModuleInit {
  private readonly adaptadores = new Map<string, AdaptadorDocumento>();
  constructor(private readonly prisma: PrismaService, private readonly genericas: GeneracionesDocumentalesService, private readonly jobs: JobsService, private readonly worker: JobsWorker) {}
  onModuleInit() { this.worker.registrar('DOCUMENTOS_SOLICITAR_LOTE', (trabajo, contexto) => this.procesarLote(trabajo, contexto)); }
  registrar(adaptador: AdaptadorDocumento): void {
    if (this.adaptadores.has(adaptador.tipo) || [...this.adaptadores.values()].some(a => a.tipoTrabajo === adaptador.tipoTrabajo)) throw new Error('ADAPTADOR_DOCUMENTO_DUPLICADO');
    this.adaptadores.set(adaptador.tipo, adaptador);
  }
  private autorizar(adaptador: AdaptadorDocumento, usuario: UsuarioCosmos) {
    if (!usuario.administrador && !usuario.permisos.has(adaptador.permiso)) throw new ForbiddenException({ codigo: 'PERMISO_DOCUMENTO_INSUFICIENTE' });
    return adaptador;
  }
  async plantillas(usuario: UsuarioCosmos, tipo?: string) {
    const disponibles = [...this.adaptadores.values()].filter(a => a.tipo !== 'HOJA_VIDA_AULA' && (!tipo || a.tipo === tipo) && (usuario.administrador || usuario.permisos.has(a.permiso)));
    return [...await this.genericas.plantillas(usuario, tipo), ...await Promise.all(disponibles.map(async a => ({ tipo: a.tipo, formato: a.formato, plantilla: await a.plantilla() })))];
  }
  solicitar(entrada: unknown, usuario: UsuarioCosmos) {
    if (!entrada || typeof entrada !== 'object' || Array.isArray(entrada)) throw new BadRequestException({ codigo: 'SOLICITUD_DOCUMENTO_INVALIDA' });
    const cuerpo = entrada as Record<string, unknown>;
    if (!['LAI','HOJA_VIDA'].includes(cuerpo.tipo as string) || cuerpo.plantillaId !== undefined) return this.genericas.solicitar(entrada, usuario);
    if (Object.keys(cuerpo).some(k => !['tipo', 'solicitud'].includes(k)) || typeof cuerpo.tipo !== 'string') throw new BadRequestException({ codigo: 'SOLICITUD_DOCUMENTO_INVALIDA' });
    const tipoAdaptador = cuerpo.tipo === 'HOJA_VIDA' && cuerpo.solicitud && typeof cuerpo.solicitud === 'object' && 'aulaId' in cuerpo.solicitud ? 'HOJA_VIDA_AULA' : cuerpo.tipo;
    const adaptador = this.adaptadores.get(tipoAdaptador);
    if (!adaptador) throw new BadRequestException({ codigo: 'TIPO_DOCUMENTO_NO_DISPONIBLE' });
    return this.autorizar(adaptador, usuario).solicitar(cuerpo.solicitud, usuario);
  }
  private async propio(id: string, usuario: UsuarioCosmos) {
    const trabajo = await this.prisma.trabajo.findFirst({ where: { id, autorId: usuario.id }, select: { tipo: true } });
    const adaptador = trabajo && [...this.adaptadores.values()].find(a => a.tipoTrabajo === trabajo.tipo);
    if (!adaptador) throw new NotFoundException({ codigo: 'GENERACION_DOCUMENTO_NO_ENCONTRADA' });
    return this.autorizar(adaptador, usuario);
  }
  async consultar(id: string, usuario: UsuarioCosmos) {
    const trabajo = await this.prisma.trabajo.findFirst({ where: { id, autorId: usuario.id }, select: { tipo: true } });
    if (trabajo && ['DOCUMENTO_GENERAR','DOCUMENTOS_EMPAQUETAR'].includes(trabajo.tipo)) return this.genericas.consultar(id, usuario);
    return (await this.propio(id, usuario)).consultar(id, usuario);
  }
  async descargar(id: string, usuario: UsuarioCosmos) {
    const trabajo = await this.prisma.trabajo.findFirst({ where: { id, autorId: usuario.id }, select: { tipo: true } });
    if (trabajo && ['DOCUMENTO_GENERAR','DOCUMENTOS_EMPAQUETAR'].includes(trabajo.tipo)) return this.genericas.descargar(id, usuario);
    return (await this.propio(id, usuario)).descargar(id, usuario);
  }
  async lote(entrada: unknown, usuario: UsuarioCosmos) {
    if (!entrada || typeof entrada !== 'object' || Array.isArray(entrada)) throw new BadRequestException({ codigo: 'LOTE_DOCUMENTAL_INVALIDO' });
    const cuerpo = entrada as Record<string, unknown>;
    if (Object.keys(cuerpo).some(k => k !== 'solicitudes') || !Array.isArray(cuerpo.solicitudes) || !cuerpo.solicitudes.length || cuerpo.solicitudes.length > 50) throw new BadRequestException({ codigo: 'LOTE_DOCUMENTAL_INVALIDO' });
    const identidad = { id: usuario.id, administrador: usuario.administrador, permisos: [...usuario.permisos].sort(), aulas: [...usuario.aulas].sort(), bodegas: [...usuario.bodegas].sort() };
    const clave = createHash('sha256').update(JSON.stringify(cuerpo.solicitudes)).digest('hex');
    const trabajo = await this.jobs.encolar({ tipo: 'DOCUMENTOS_SOLICITAR_LOTE', autorId: usuario.id, claveIdempotencia: clave, parametros: { solicitudes: cuerpo.solicitudes, identidad } });
    return { id: trabajo.id, estado: trabajo.estado, progreso: trabajo.progreso, consulta: `/api/v1/trabajos/${trabajo.id}` };
  }
  private async procesarLote(trabajo: Trabajo, contexto: ContextoTrabajo) {
    const { solicitudes, identidad } = trabajo.parametros as unknown as { solicitudes: unknown[]; identidad: { id: string; administrador: boolean; permisos: string[]; aulas: string[]; bodegas: string[] } };
    const usuario: UsuarioCosmos = contexto.usuario ??
      { ...identidad, permisos: new Set(identidad.permisos), aulas: new Set(identidad.aulas), bodegas: new Set(identidad.bodegas) };
    type Resultado = { indice: number; generacion?: { id: string }; errorCodigo?: string };
    const actual = await this.jobs.conLease(trabajo, tx => tx.trabajo.findUniqueOrThrow({ where: { id: trabajo.id } }));
    const resultados = ((actual.resultado as unknown as { resultados: Resultado[] } | null)?.resultados ?? []);
    for (let indice = resultados.length; indice < solicitudes.length; indice++) {
      if (contexto.signal.aborted) throw new Error('LEASE_TRABAJO_PERDIDO');
      let resultado: Resultado;
      try {
        const generacion = await this.solicitar(solicitudes[indice], usuario) as { id: string };
        resultado = { indice, generacion: { id: generacion.id } };
      } catch (error: unknown) {
        if (!(error instanceof HttpException) || error.getStatus() >= 500) throw error;
        const respuesta = error.getResponse() as { codigo?: string; code?: string };
        resultado = { indice, errorCodigo: respuesta.codigo ?? respuesta.code ?? 'SOLICITUD_DOCUMENTAL_RECHAZADA' };
      }
      resultados.push(resultado);
      await this.jobs.conLease(trabajo, tx => tx.trabajo.update({ where: { id: trabajo.id }, data: { resultado: {
        aceptadas: resultados.filter(r => r.generacion).length, rechazadas: resultados.filter(r => r.errorCodigo).length, resultados,
      } } }));
      await contexto.progreso(Math.floor(100 * resultados.length / solicitudes.length));
    }
  }
  paquete(entrada: unknown, usuario: UsuarioCosmos) { return this.genericas.solicitarPaquete(entrada, usuario); }
}


