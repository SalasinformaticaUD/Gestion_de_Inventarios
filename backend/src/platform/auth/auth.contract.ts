export interface UsuarioCosmos {
  readonly id: string;
  readonly permisos: ReadonlySet<string>;
  readonly aulas: ReadonlySet<string>;
  readonly bodegas: ReadonlySet<string>;
  readonly administrador: boolean;
}

export const USUARIO_COSMOS = 'usuarioCosmos';
export const PERMISOS_REQUERIDOS = 'permisosRequeridos';
