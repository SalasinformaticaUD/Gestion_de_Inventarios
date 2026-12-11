import type { Prisma } from '@prisma/client';

export interface CondicionAlerta {
  readonly clave: string;
  readonly tipo: string;
  readonly severidad: string;
  readonly recursoTipo: string;
  readonly recursoId: string;
  readonly ambito: string;
  readonly detalle?: Prisma.InputJsonObject;
}

export interface FiltroAlertas {
  readonly estado?: 'ABIERTA' | 'RESUELTA';
  readonly tipo?: string;
  readonly severidad?: string;
  readonly ambito?: string;
}
