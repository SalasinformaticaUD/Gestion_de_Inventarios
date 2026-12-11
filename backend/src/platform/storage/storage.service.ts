import { BadRequestException, ConflictException, ForbiddenException, Inject, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ArchivoAlmacenado, TipoArchivo, Prisma } from '@prisma/client';
import { correlationContext } from '../correlation.middleware';
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { extname, relative, resolve, sep } from 'node:path';
import { PrismaService } from '../../prisma/prisma.service';
import { POLITICA_ACCESO_ARCHIVO } from './storage.contract';
import type { AlmacenamientoArchivos, GuardarArchivo, PoliticaAccesoArchivo } from './storage.contract';
import type { UsuarioCosmos } from '../auth/auth.contract';

const EXTENSIONES: Readonly<Record<string, readonly string[]>> = {
  'application/zip': ['.zip'],
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'application/pdf': ['.pdf'],
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'],
};

@Injectable()
export class StorageService implements AlmacenamientoArchivos {
  private readonly root: string;
  private readonly maxBytes: number;
  private readonly maxPackageBytes: number;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService,
    @Inject(POLITICA_ACCESO_ARCHIVO) private readonly policy: PoliticaAccesoArchivo,
  ) {
    this.root = resolve(config.get<string>('STORAGE_ROOT') ?? './storage');
    this.maxBytes = (config.get<number>('MAX_FILE_SIZE_MB') ?? 10) * 1024 * 1024;
    this.maxPackageBytes = (config.get<number>('MAX_PACKAGE_SIZE_MB') ?? 50) * 1024 * 1024;
  }

  /** Persiste la intención antes de tocar disco; Jobs recupera el lease tras un reinicio. */
  async conRecuperacion<T>(entrada: GuardarArchivo, operacion: (archivoId: string, confirmarReserva: () => Promise<void>) => Promise<T>): Promise<T> {
    const archivoId = randomUUID();
    const extension = extname(entrada.nombreOriginal.trim()).toLowerCase();
    if (!['EVIDENCIA', 'FOTOGRAFIA', 'DOCUMENTO', 'PAQUETE'].includes(entrada.tipo) || !Object.values(EXTENSIONES).some((exts) => exts.includes(extension))) {
      throw new BadRequestException({ code: 'FORMATO_ARCHIVO_INVALIDO' });
    }
    const leaseToken = randomUUID();
    const trabajo = await this.prisma.trabajo.create({ data: {
      tipo: 'ARCHIVO_ASOCIACION_RECUPERAR', autorId: entrada.autorId,
      claveIdempotencia: `archivo-asociado:${archivoId}`, correlationId: correlationContext.getStore()?.id ?? randomUUID(),
      parametros: { archivoId, autorId: entrada.autorId, rutaLogica: `${entrada.tipo.toLowerCase()}/${archivoId}${extension}` },
      estado: 'PROCESANDO', leaseToken, leaseHasta: new Date(Date.now() + 60_000), maxIntentos: 3,
    } });
    try {
      return await this.prisma.$transaction(async (tx) => {
        const filas = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "Trabajo" WHERE id = ${trabajo.id}::uuid
          AND "leaseToken" = ${leaseToken}::uuid AND estado = 'PROCESANDO' AND "leaseHasta" > NOW() FOR UPDATE`;
        if (!filas.length) throw new ServiceUnavailableException({ code: 'RESERVA_ARCHIVO_PERDIDA' });
        const resultado = await operacion(archivoId, async () => {
          // Impide asociar desde un callback tardío cuya transacción/lease ya venció.
          const vigente = await tx.trabajo.findFirst({ where: { id: trabajo.id, estado: 'PROCESANDO', leaseToken } });
          if (!vigente) throw new ServiceUnavailableException({ code: 'RESERVA_ARCHIVO_PERDIDA' });
        });
        await tx.trabajo.update({ where: { id: trabajo.id }, data: { estado: 'COMPLETADO', progreso: 100,
          terminadoEn: new Date(), leaseToken: null, leaseHasta: null } });
        return resultado;
      }, { timeout: 30_000 });
    } catch (error) {
      // Si la BD está inaccesible, el lease persistido permite recuperarlo más tarde.
      const preexistente = error instanceof ConflictException &&
        (error.getResponse() as { code?: string }).code === 'ARCHIVO_RESERVADO_PREEXISTENTE';
      await this.prisma.trabajo.updateMany({ where: { id: trabajo.id, estado: 'PROCESANDO', leaseToken },
        data: { estado: preexistente ? 'CANCELADO' : 'PENDIENTE', leaseToken: null, leaseHasta: null,
          ...(preexistente ? { errorCodigo: 'ARCHIVO_RESERVADO_PREEXISTENTE', terminadoEn: new Date() } : {}) } }).catch(() => undefined);
      throw error;
    }
  }

  async guardar(entrada: GuardarArchivo, idReservado?: string): Promise<ArchivoAlmacenado> {
    if (!Object.values(TipoArchivo).includes(entrada.tipo)) throw new BadRequestException({ code: 'TIPO_ARCHIVO_INVALIDO' });
    if (!entrada.autorId.trim()) throw new BadRequestException({ code: 'AUTOR_REQUERIDO' });
    const nombre = entrada.nombreOriginal.trim();
    if (!nombre || nombre.length > 255 || /[<>:"/\\|?*]/u.test(nombre) ||
      /[\p{Cc}\p{Cf}]/u.test(nombre) || /[. ]$/.test(nombre) ||
      /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(nombre)) {
      throw new BadRequestException({ code: 'NOMBRE_ARCHIVO_INVALIDO' });
    }
    if (entrada.contenido.byteLength < 1 || entrada.contenido.byteLength > (entrada.tipo === 'PAQUETE' ? this.maxPackageBytes : this.maxBytes)) {
      throw new BadRequestException({ code: 'TAMANO_ARCHIVO_INVALIDO' });
    }
    const { fileTypeFromBuffer } = await import('file-type');
    let detected: Awaited<ReturnType<typeof fileTypeFromBuffer>>;
    try { detected = await fileTypeFromBuffer(entrada.contenido); }
    catch { throw new BadRequestException({ code: 'FORMATO_ARCHIVO_INVALIDO' }); }
    const extension = extname(nombre).toLowerCase();
    if (!detected || !EXTENSIONES[detected.mime]?.includes(extension) || (extension === '.zip' && entrada.tipo !== 'PAQUETE') || (entrada.tipo === 'PAQUETE' && extension !== '.zip')) {
      throw new BadRequestException({ code: 'FORMATO_ARCHIVO_INVALIDO' });
    }
    const id = idReservado ?? randomUUID();
    if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) throw new BadRequestException({ code: 'ARCHIVO_ID_INVALIDO' });
    const rutaLogica = `${entrada.tipo.toLowerCase()}/${id}${extension}`;
    const path = this.safePath(rutaLogica);
    const sha256 = createHash('sha256').update(entrada.contenido).digest('hex');
    await mkdir(resolve(path, '..'), { recursive: true, mode: 0o700 });
    try { await writeFile(path, entrada.contenido, { flag: 'wx', mode: 0o600 }); }
    catch (error) {
      if (idReservado && (error as NodeJS.ErrnoException).code === 'EEXIST') {
        throw new ConflictException({ code: 'ARCHIVO_RESERVADO_PREEXISTENTE' });
      }
      throw error;
    }
    try {
      return await this.prisma.archivoAlmacenado.create({ data: {
        id, tipo: entrada.tipo, nombreOriginal: nombre, mime: detected.mime,
        extension, tamanoBytes: entrada.contenido.byteLength, sha256,
        rutaLogica, autorId: entrada.autorId.trim(),
      } });
    } catch (error) {
      await unlink(path).catch(() => undefined);
      throw error;
    }
  }

  async leer(id: string, actorId: string, usuario?: UsuarioCosmos): Promise<{ archivo: ArchivoAlmacenado; contenido: Buffer }> {
    const archivo = await this.prisma.archivoAlmacenado.findUnique({ where: { id } });
    if (!archivo) throw new NotFoundException({ code: 'ARCHIVO_NO_ENCONTRADO' });
    if (!await this.policy.puedeLeer(actorId, archivo, usuario)) {
      throw new ForbiddenException({ code: 'ARCHIVO_SIN_PERMISO' });
    }
    return this.leerContenido(archivo);
  }

  /** Compensación exclusiva de un archivo recién creado cuya asociación falló.
   * Las FK Restrict impiden retirar metadatos de un archivo que ya esté asociado.
   */
  async descartarNoAsociado(id: string, autorId: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const existente = await tx.archivoAlmacenado.findUnique({ where: { id } });
      if (!existente) return;
      if (existente.autorId !== autorId) throw new ForbiddenException({ code: 'ARCHIVO_SIN_PERMISO' });
      const archivo = await tx.archivoAlmacenado.delete({ where: { id, autorId } });
      try { await unlink(this.safePath(archivo.rutaLogica)); }
      catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; }
    });
  }

  /** Solo recibe la reserva interna del trabajo; nunca una ruta aportada por un cliente. */
  async recuperarAsociacion(parametros: Prisma.JsonValue): Promise<string> {
    if (!parametros || typeof parametros !== 'object' || Array.isArray(parametros)) throw new Error('Reserva inválida');
    const { archivoId, autorId, rutaLogica } = parametros;
    if (typeof archivoId !== 'string' || typeof autorId !== 'string' || typeof rutaLogica !== 'string' ||
      !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(archivoId) ||
      !/^(evidencia|fotografia|documento|paquete)\/[0-9a-f-]+\.(png|jpg|jpeg|pdf|docx|xlsx|zip)$/i.test(rutaLogica) ||
      rutaLogica.split('/')[1] !== `${archivoId}${extname(rutaLogica)}`) throw new Error('Reserva inválida');
    try {
      return await this.prisma.$transaction(async (tx) => {
        const archivo = await tx.archivoAlmacenado.findUnique({ where: { id: archivoId } });
        if (archivo && (archivo.autorId !== autorId || archivo.rutaLogica !== rutaLogica)) throw new Error('Reserva incongruente');
        // Delete + FK Restrict serializa frente a asociaciones concurrentes y conserva las confirmadas.
        if (archivo) await tx.archivoAlmacenado.delete({ where: { id: archivoId, autorId } });
        try { await unlink(this.safePath(rutaLogica)); }
        catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; }
        return archivo ? 'ELIMINADO' : 'AUSENTE_O_BINARIO_RECUPERADO';
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003') return 'ASOCIADO_CONSERVADO';
      throw error;
    }
  }

  /** Uso exclusivo de trabajos persistentes autorizados al encolarse. No se expone por HTTP. */
  async leerOriginalImportacion(id: string, autorId: string): Promise<{ archivo: ArchivoAlmacenado; contenido: Buffer }> {
    const archivo = await this.prisma.archivoAlmacenado.findFirst({ where: { id, autorId, tipo: 'IMPORTACION' } });
    if (!archivo) throw new NotFoundException({ code: 'ARCHIVO_IMPORTACION_NO_ENCONTRADO' });
    return this.leerContenido(archivo);
  }

  /** Solo servicios documentales internos, tras autorizar trabajo/modelo o capturar una fotografía del elemento. */
  async leerBinarioDocumental(id: string, fotografia = false): Promise<{ archivo: ArchivoAlmacenado; contenido: Buffer }> {
    const archivo = await this.prisma.archivoAlmacenado.findFirst({ where: { id, tipo: fotografia ? 'FOTOGRAFIA' : { in: ['DOCUMENTO', 'PAQUETE'] } } });
    if (!archivo) throw new NotFoundException({ codigo: 'RECURSO_DOCUMENTAL_NO_ENCONTRADO' });
    return this.leerContenido(archivo);
  }

  private async leerContenido(archivo: ArchivoAlmacenado): Promise<{ archivo: ArchivoAlmacenado; contenido: Buffer }> {
    try {
      const contenido = await readFile(this.safePath(archivo.rutaLogica));
      if (contenido.byteLength !== archivo.tamanoBytes || createHash('sha256').update(contenido).digest('hex') !== archivo.sha256) {
        throw new Error('Huella o tamaño incongruente');
      }
      return { archivo, contenido };
    } catch {
      throw new ServiceUnavailableException({ code: 'ARCHIVO_NO_DISPONIBLE' });
    }
  }

  private safePath(rutaLogica: string): string {
    const path = resolve(this.root, rutaLogica);
    const relativePath = relative(this.root, path);
    if (!relativePath || relativePath.startsWith('..') || relativePath.includes(`..${sep}`)) {
      throw new BadRequestException({ code: 'RUTA_ARCHIVO_INVALIDA' });
    }
    return path;
  }
}



