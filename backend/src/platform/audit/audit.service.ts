import { BadRequestException, Injectable } from '@nestjs/common';
import { AuditoriaEvento, Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { correlationContext } from '../correlation.middleware';
import { enteroPositivo, PaginaResultado } from '../pagination';

export const AUDIT_ACTIONS = [
  'CREATE', 'UPDATE', 'VERIFY', 'IMPORT', 'CONSOLIDATE', 'MOVE', 'CONFIRM',
  'RESOLVE', 'TRANSFER', 'APPLY', 'DISCHARGE', 'RESTOCK', 'OPEN', 'DELIVER',
  'ADJUST', 'EXPORT', 'PERMISSION_CHANGE',
] as const;

export type AuditAction = typeof AUDIT_ACTIONS[number];

export interface FiltroAuditoria {
  readonly actorId?: string;
  readonly accion?: string;
  readonly entidad?: string;
  readonly entidadId?: string;
  readonly correlationId?: string;
  readonly desde?: string;
  readonly hasta?: string;
  readonly pagina?: string;
  readonly tamano?: string;
}

export interface AuditEventInput {
  readonly actorId: string;
  readonly accion: AuditAction;
  readonly entidad: string;
  readonly entidadId: string;
  readonly fuente: string;
  readonly correlationId?: string;
  readonly creadoEn?: Date;
  readonly valoresAntes?: unknown;
  readonly valoresDespues?: unknown;
}

const SECRET_KEY = /token|secret|password|contrase[nñ]a|authorization|cookie|clave|binary|buffer/i;

function sanitize(value: unknown, depth = 0, seen = new WeakSet<object>()): unknown {
  if (depth > 6) return '[TRUNCADO]';
  if (Buffer.isBuffer(value) || value instanceof Uint8Array) return '[BINARIO]';
  if (value instanceof Date) return value.toISOString();
  if (value === null || typeof value === 'boolean') return value;
  if (typeof value === 'string') return value.slice(0, 2000);
  if (typeof value === 'number') return Number.isFinite(value) ? value : String(value);
  if (typeof value !== 'object') return '[NO_SERIALIZABLE]';
  if (seen.has(value)) return '[REFERENCIA_CIRCULAR]';
  seen.add(value);
  if (Array.isArray(value)) return value.slice(0, 100).map((item) => sanitize(item, depth + 1, seen));
  return Object.fromEntries(Object.entries(value).slice(0, 100).map(([key, item]) => [
    key, SECRET_KEY.test(key) ? '[REDACTADO]' : sanitize(item, depth + 1, seen),
  ]));
}

function jsonObject(value: unknown): Prisma.InputJsonObject | undefined {
  if (value === undefined) return undefined;
  const safe = sanitize(value);
  const root = safe !== null && typeof safe === 'object' && !Array.isArray(safe) ? safe : { valor: safe };
  return JSON.parse(JSON.stringify(root)) as Prisma.InputJsonObject;
}

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async listar(filtro: FiltroAuditoria = {}): Promise<PaginaResultado<AuditoriaEvento>> {
    const pagina = enteroPositivo(filtro.pagina, 'pagina', 1);
    const tamano = enteroPositivo(filtro.tamano, 'tamano', 50);
    const desde = this.fecha(filtro.desde, 'desde');
    const hasta = this.fecha(filtro.hasta, 'hasta');
    if (desde && hasta && desde > hasta) throw new BadRequestException({ codigo: 'RANGO_FECHAS_INVALIDO' });
    if (filtro.accion !== undefined && (typeof filtro.accion !== 'string' || !AUDIT_ACTIONS.includes(filtro.accion as AuditAction))) {
      throw new BadRequestException({ codigo: 'ACCION_AUDITORIA_INVALIDA' });
    }
    const filtroTexto = { actorId: filtro.actorId, entidad: filtro.entidad, entidadId: filtro.entidadId, correlationId: filtro.correlationId };
    for (const [campo, valor] of Object.entries(filtroTexto)) {
      if (valor !== undefined && (typeof valor !== 'string' || valor.trim().length === 0 || valor.length > 128)) {
        throw new BadRequestException({ codigo: 'FILTRO_AUDITORIA_INVALIDO', campo });
      }
    }
    const where: Prisma.AuditoriaEventoWhereInput = {
      actorId: filtro.actorId, accion: filtro.accion, entidad: filtro.entidad,
      entidadId: filtro.entidadId, correlationId: filtro.correlationId,
      creadoEn: desde || hasta ? { ...(desde ? { gte: desde } : {}), ...(hasta ? { lte: hasta } : {}) } : undefined,
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.auditoriaEvento.findMany({ where, orderBy: [{ creadoEn: 'desc' }, { id: 'desc' }], skip: (pagina - 1) * tamano, take: tamano }),
      this.prisma.auditoriaEvento.count({ where }),
    ]);
    return { items, total, pagina, tamano };
  }

  private fecha(value: string | undefined, campo: string): Date | undefined {
    if (value === undefined) return undefined;
    if (typeof value !== 'string' || value.length > 64) throw new BadRequestException({ codigo: 'FECHA_INVALIDA', campo });
    const result = new Date(value);
    if (!Number.isFinite(result.getTime())) throw new BadRequestException({ codigo: 'FECHA_INVALIDA', campo });
    return result;
  }

  async registrar(input: AuditEventInput, tx?: Prisma.TransactionClient): Promise<void> {
    if (!input.actorId || !input.entidad || !input.entidadId || !input.fuente || !AUDIT_ACTIONS.includes(input.accion)) {
      throw new BadRequestException({ code: 'AUDITORIA_INVALIDA' });
    }
    await (tx ?? this.prisma).auditoriaEvento.create({ data: {
      actorId: input.actorId, accion: input.accion, entidad: input.entidad,
      entidadId: input.entidadId, fuente: input.fuente,
      correlationId: input.correlationId ?? correlationContext.getStore()?.id ?? 'sin-correlacion',
      ...(input.creadoEn === undefined ? {} : { creadoEn: input.creadoEn }),
      valoresAntes: jsonObject(input.valoresAntes), valoresDespues: jsonObject(input.valoresDespues),
    } });
  }
}
