/** Contratos internos v1. No exponen modelos ni clientes Prisma. */
export interface CrearInsumoInicial {
  readonly categoriaId: string;
  readonly nombre: string;
  readonly marca?: string;
  readonly presentacion: string;
  readonly factorUnidades: number;
  readonly existenciasCerradas: number;
  readonly unidadesSueltas: number;
  readonly actorId: string;
}
export interface InsumoInicialCreado { readonly id: string; readonly saldoNormalizado: number }
export type TransaccionBodega = unknown;
export interface BodegaApi {
  /** El coordinador aporta una transacción abierta; el proveedor nunca confirma por su cuenta. */
  registrarInicial(comando: CrearInsumoInicial, tx: TransaccionBodega): Promise<InsumoInicialCreado>;
}
export const BODEGA_API = Symbol('BODEGA_API');

export type NivelBodega = 'DISPONIBLE' | 'BAJO' | 'CRITICO' | 'AGOTADO';
export interface ResumenMovimientos {
  readonly enTransito: number;
  readonly novedades: number;
  readonly traspasosPendientes: number;
}
export interface ResumenBodega {
  readonly insumos: number;
  readonly saldoNormalizado: number;
  readonly entregasPendientes: number;
  readonly alertasCategoria: ReadonlyArray<{
    readonly categoriaId: string;
    readonly categoria: string;
    readonly saldoNormalizado: number;
    readonly nivel: NivelBodega;
  }>;
}
export interface ConsultasOperativasApi {
  movimientos(): Promise<ResumenMovimientos>;
  bodega(): Promise<ResumenBodega>;
}
export const CONSULTAS_OPERATIVAS_API = Symbol('CONSULTAS_OPERATIVAS_API');
