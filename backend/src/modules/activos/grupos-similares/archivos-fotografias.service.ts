import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { StorageService } from '../../../platform/storage/storage.service';
import { guardarArchivoAsociado } from '../../../platform/storage/guardar-archivo-asociado';
import type { UsuarioCosmos } from '../../../platform/auth/auth.contract';
import { exigirAmbitoEscritura } from '../domain/autorizar-escritura';
import { GruposSimilaresService } from './grupos-similares.service';
import type { Prisma } from '@prisma/client';
import { fotografiaVisible } from './visibilidad-grupos';

@Injectable()
export class ArchivosFotografiasService {
  constructor(private readonly prisma: PrismaService, private readonly storage: StorageService,
    private readonly grupos: GruposSimilaresService) {}

  private async exigirGrupo(id: string, usuario: UsuarioCosmos, db: Prisma.TransactionClient = this.prisma) {
    const grupo = await db.grupoElementosSimilares.findUnique({ where: { id },
      select: { elementos: { select: { ubicacionActualId: true } } } });
    if (!grupo) throw new NotFoundException({ codigo: 'GRUPO_NO_ENCONTRADO' });
    if (grupo.elementos.length === 0) exigirAmbitoEscritura(usuario, null);
    for (const elemento of grupo.elementos) exigirAmbitoEscritura(usuario, elemento.ubicacionActualId);
  }

  async cargar(grupoId: string, archivo: { buffer: Buffer; originalname: string }, usuario: UsuarioCosmos) {
    await this.exigirGrupo(grupoId, usuario);
    return guardarArchivoAsociado(this.storage, { tipo: 'FOTOGRAFIA', contenido: archivo.buffer,
      nombreOriginal: archivo.originalname, autorId: usuario.id }, async (guardado) => {
      if (!guardado.mime.startsWith('image/')) throw new BadRequestException({ codigo: 'FOTOGRAFIA_DEBE_SER_IMAGEN' });
      // El servicio repite todos los ámbitos bajo el bloqueo ordenado del conjunto.
      return this.grupos.agregarFotografia(grupoId, { referenciaAlmacenamiento: guardado.id,
        nombre: guardado.nombreOriginal, mime: guardado.mime, actorId: usuario.id }, usuario);
    });
  }

  async metadatos(grupoId: string, fotoId: string, usuario: UsuarioCosmos) {
    return this.prisma.$transaction(async (tx) => {
    await this.exigirGrupo(grupoId, usuario, tx);
    const foto = await tx.fotografia.findFirst({ where: { id: fotoId, grupoElementosSimilaresId: grupoId, ...fotografiaVisible(usuario) },
      select: { id: true, archivoAlmacenado: { select: { id: true, tipo: true, nombreOriginal: true,
        mime: true, tamanoBytes: true, sha256: true, autorId: true, creadoEn: true } } } });
    if (!foto?.archivoAlmacenado || foto.archivoAlmacenado.tipo !== 'FOTOGRAFIA' ||
        (!usuario.administrador && foto.archivoAlmacenado.autorId !== usuario.id)) {
      throw new NotFoundException({ codigo: 'FOTOGRAFIA_ALMACENADA_NO_ENCONTRADA' });
    }
    return { fotografiaId: foto.id, ...foto.archivoAlmacenado };
    }, { isolationLevel: 'RepeatableRead' });
  }

  async listar(grupoId: string, pagina: number, tamano: number, usuario: UsuarioCosmos) {
    return this.prisma.$transaction(async (tx) => {
      await this.exigirGrupo(grupoId, usuario, tx);
      const where = { grupoElementosSimilaresId: grupoId, ...fotografiaVisible(usuario) };
      const items = await tx.fotografia.findMany({ where, skip: (pagina - 1) * tamano, take: tamano,
        orderBy: [{ creadaEn: 'desc' }, { id: 'asc' }],
        select: { id: true, nombre: true, mime: true, creadaEn: true } });
      const total = await tx.fotografia.count({ where });
      return { items, total, pagina, tamano };
    }, { isolationLevel: 'RepeatableRead' });
  }

  async descargar(grupoId: string, fotoId: string, usuario: UsuarioCosmos) {
    const archivo = await this.metadatos(grupoId, fotoId, usuario);
    return this.storage.leer(archivo.id, usuario.id, usuario);
  }
}
