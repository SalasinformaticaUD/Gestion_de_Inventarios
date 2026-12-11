import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { Prisma, Trabajo } from '@prisma/client';
import { createHash, randomUUID } from 'node:crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { correlationContext } from '../correlation.middleware';
import { AlertasService } from '../alertas/alertas.service';

export interface EncolarTrabajo {
  readonly tipo: string;
  readonly parametros: Record<string, unknown>;
  readonly autorId: string;
  readonly claveIdempotencia: string;
  readonly maxIntentos?: number;
}

const SECRET = /token|secret|password|authorization|cookie|contrase[nñ]a|clavePrivada/i;

function validarParametros(value: unknown, depth = 0): void {
  if (depth > 8 || value instanceof Uint8Array || typeof value === 'function' || typeof value === 'bigint') throw new BadRequestException({ code: 'PARAMETROS_TRABAJO_INVALIDOS' });
  if (Array.isArray(value)) { for (const item of value) validarParametros(item, depth + 1); return; }
  if (value && typeof value === 'object') {
    if (Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null) throw new BadRequestException({ code: 'PARAMETROS_TRABAJO_INVALIDOS' });
    for (const [key, item] of Object.entries(value)) {
      if (SECRET.test(key)) throw new BadRequestException({ code: 'PARAMETROS_TRABAJO_SENSIBLES' });
      validarParametros(item, depth + 1);
    }
  }
}

@Injectable()
export class JobsService {
  constructor(private readonly prisma: PrismaService, private readonly alertas?: AlertasService) {}

  /** Serializa efectos de base de datos con el lease vigente del trabajo. */
  async conLease<T>(trabajo: Trabajo, ejecutar: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    return this.prisma.$transaction(async (tx) => {
      const vigentes = await tx.$queryRaw<{ id: string }[]>`
        SELECT "id" FROM "Trabajo" WHERE "id" = ${trabajo.id}::uuid
          AND "estado" = 'PROCESANDO' AND "leaseToken" = ${trabajo.leaseToken}::uuid
          AND "leaseHasta" > NOW() FOR UPDATE
      `;
      if (!vigentes.length) throw new ConflictException({ codigo: 'LEASE_TRABAJO_PERDIDO' });
      return ejecutar(tx);
    }, { timeout: 30_000 });
  }

  async encolar(entrada: EncolarTrabajo): Promise<Trabajo> {
    if (!entrada || typeof entrada.tipo !== 'string' || typeof entrada.autorId !== 'string' || typeof entrada.claveIdempotencia !== 'string' ||
      !entrada.tipo.trim() || !entrada.autorId.trim() || !entrada.claveIdempotencia.trim() ||
      !Number.isInteger(entrada.maxIntentos ?? 3) || (entrada.maxIntentos ?? 3) < 1 || (entrada.maxIntentos ?? 3) > 10) {
      throw new BadRequestException({ code: 'TRABAJO_INVALIDO' });
    }
    if (!entrada.parametros || Array.isArray(entrada.parametros) || typeof entrada.parametros !== 'object') throw new BadRequestException({ code: 'PARAMETROS_TRABAJO_INVALIDOS' });
    validarParametros(entrada.parametros);
    let parametros: Prisma.InputJsonObject;
    try {
      const serializado = JSON.stringify(entrada.parametros);
      if (!serializado || Buffer.byteLength(serializado, 'utf8') > 65_536) throw new Error('Tamaño excedido');
      parametros = JSON.parse(serializado) as Prisma.InputJsonObject;
    }
    catch { throw new BadRequestException({ code: 'PARAMETROS_TRABAJO_INVALIDOS' }); }
    const claveIdempotencia = createHash('sha256').update(`${entrada.tipo}\0${entrada.autorId}\0${entrada.claveIdempotencia}`).digest('hex');
    return this.prisma.trabajo.upsert({
      where: { claveIdempotencia }, update: {},
      create: { tipo: entrada.tipo, parametros, autorId: entrada.autorId, claveIdempotencia,
        maxIntentos: entrada.maxIntentos ?? 3,
        correlationId: correlationContext.getStore()?.id ?? randomUUID() },
    });
  }

  async listarPropios(autorId: string): Promise<Trabajo[]> {
    return this.prisma.trabajo.findMany({ where: { autorId }, orderBy: [{ creadoEn: 'desc' }, { id: 'desc' }] });
  }

  async cancelarPendiente(id: string, autorId: string): Promise<boolean> {
    const result = await this.prisma.trabajo.updateMany({ where: { id, autorId, estado: 'PENDIENTE', tipo: { notIn: ['ARCHIVO_ASOCIACION_RECUPERAR', 'HOJAS_VIDA_AULA_GENERAR'] } },
      data: { estado: 'CANCELADO', terminadoEn: new Date() } });
    return result.count === 1;
  }

  async reclamar(tipos: readonly string[]): Promise<Trabajo | null> {
    if (tipos.length === 0) return null;
    await this.prisma.$transaction(async (tx) => {
      const agotados = await tx.$queryRaw<{ id: string }[]>`
        UPDATE "Trabajo" SET "estado" = 'FALLIDO', "errorCodigo" = 'INTENTOS_AGOTADOS',
          "terminadoEn" = NOW(), "leaseToken" = NULL, "leaseHasta" = NULL, "actualizadoEn" = NOW()
        WHERE "estado" = 'PROCESANDO' AND "leaseHasta" < NOW() AND "intentos" >= "maxIntentos"
        RETURNING "id"
      `;
      for (const agotado of agotados) await this.alertas?.publicar({
        clave: `trabajo-fallido:${agotado.id}`, tipo: 'TRABAJO_FALLIDO', severidad: 'ALTA',
        recursoTipo: 'Trabajo', recursoId: agotado.id, ambito: 'GLOBAL',
        detalle: { codigo: 'INTENTOS_AGOTADOS' },
      }, tx);
    });
    return this.prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<{ id: string }[]>(Prisma.sql`
        SELECT id FROM "Trabajo"
        WHERE "tipo" IN (${Prisma.join(tipos)}) AND "intentos" < "maxIntentos"
          AND ("estado" = 'PENDIENTE' OR ("estado" = 'PROCESANDO' AND "leaseHasta" < NOW()))
        ORDER BY "creadoEn" ASC FOR UPDATE SKIP LOCKED LIMIT 1
      `);
      if (!rows[0]) return null;
      return tx.trabajo.update({ where: { id: rows[0].id }, data: {
        estado: 'PROCESANDO', intentos: { increment: 1 }, leaseToken: randomUUID(),
        leaseHasta: new Date(Date.now() + 60_000), iniciadoEn: new Date(), terminadoEn: null, errorCodigo: null,
      } });
    });
  }

  async renovar(id: string, leaseToken: string): Promise<boolean> {
    const result = await this.prisma.trabajo.updateMany({ where: { id, leaseToken, estado: 'PROCESANDO' },
      data: { leaseHasta: new Date(Date.now() + 60_000) } });
    return result.count === 1;
  }

  async progreso(id: string, leaseToken: string, porcentaje: number): Promise<void> {
    if (!Number.isInteger(porcentaje) || porcentaje < 0 || porcentaje > 100) throw new BadRequestException({ code: 'PROGRESO_INVALIDO' });
    await this.prisma.trabajo.updateMany({ where: { id, leaseToken, estado: 'PROCESANDO' }, data: { progreso: porcentaje } });
  }

  async completar(trabajo: Trabajo, resultadoArchivoId?: string): Promise<void> {
    await this.prisma.trabajo.updateMany({ where: { id: trabajo.id, leaseToken: trabajo.leaseToken, estado: 'PROCESANDO' },
      data: { estado: 'COMPLETADO', progreso: 100, terminadoEn: new Date(), leaseToken: null, leaseHasta: null, resultadoArchivoId } });
  }

  async fallar(trabajo: Trabajo, codigo = 'TRABAJO_FALLIDO', definitivo = false): Promise<void> {
    if (!/^[A-Z_]{3,80}$/.test(codigo)) codigo = 'TRABAJO_FALLIDO';
    const terminal = definitivo || trabajo.intentos >= trabajo.maxIntentos;
    await this.prisma.$transaction(async (tx) => {
      const actualizado = await tx.trabajo.updateMany({ where: { id: trabajo.id, leaseToken: trabajo.leaseToken, estado: 'PROCESANDO' },
        data: { estado: terminal ? 'FALLIDO' : 'PENDIENTE',
          errorCodigo: codigo, terminadoEn: terminal ? new Date() : null,
          leaseToken: null, leaseHasta: null } });
      if (terminal && actualizado.count === 1) await this.alertas?.publicar({
        clave: `trabajo-fallido:${trabajo.id}`, tipo: 'TRABAJO_FALLIDO', severidad: 'ALTA',
        recursoTipo: 'Trabajo', recursoId: trabajo.id, ambito: 'GLOBAL',
        detalle: { codigo },
      }, tx);
    });
  }
}

