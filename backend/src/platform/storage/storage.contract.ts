export type TipoRecursoArchivo =
  | 'IMPORTACION' | 'EVIDENCIA' | 'FOTOGRAFIA' | 'TRASPASO'
  | 'BAJA' | 'DOCUMENTO' | 'PAQUETE';

export interface ArchivoMeta {
  readonly id: string;
  readonly tipo: TipoRecursoArchivo;
  readonly nombreOriginal: string;
  readonly mime: string;
  readonly extension: string;
  readonly tamanoBytes: number;
  readonly sha256: string;
  readonly autorId: string;
  readonly creadoEn: Date;
}

export interface GuardarArchivo {
  readonly tipo: TipoRecursoArchivo;
  readonly contenido: Uint8Array;
  readonly nombreOriginal: string;
  readonly autorId: string;
}

export interface PoliticaAccesoArchivo {
  puedeLeer(actorId: string, archivo: ArchivoMeta, usuario?: import('../auth/auth.contract').UsuarioCosmos): Promise<boolean>;
}

export interface AlmacenamientoArchivos {
  guardar(entrada: GuardarArchivo): Promise<ArchivoMeta>;
  leer(id: string, actorId: string, usuario?: import('../auth/auth.contract').UsuarioCosmos): Promise<{ archivo: ArchivoMeta; contenido: Buffer }>;
}

export const POLITICA_ACCESO_ARCHIVO = Symbol('POLITICA_ACCESO_ARCHIVO');
