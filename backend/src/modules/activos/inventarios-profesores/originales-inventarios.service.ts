import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { StorageService } from '../../../platform/storage/storage.service';
import type { UsuarioCosmos } from '../../../platform/auth/auth.contract';

@Injectable()
export class OriginalesInventariosService {
  constructor(private readonly prisma: PrismaService, private readonly storage: StorageService) {}

  async metadatos(id: string, usuario: UsuarioCosmos) {
    // Incluye versiones anteriores: su original permanece vinculado e inmutable.
    const inventario = await this.prisma.inventarioProfesor.findUnique({ where: { id }, select: {
      id: true, version: true, fechaFuente: true, fechaCarga: true, vigenteHasta: true,
      archivoOriginal: { select: { id: true, tipo: true, autorId: true, nombreOriginal: true,
        mime: true, tamanoBytes: true, sha256: true, creadoEn: true } },
    } });
    if (!inventario?.archivoOriginal || inventario.archivoOriginal.tipo !== 'IMPORTACION' ||
        (!usuario.administrador && inventario.archivoOriginal.autorId !== usuario.id)) {
      throw new NotFoundException({ codigo: 'ORIGINAL_INVENTARIO_NO_ENCONTRADO' });
    }
    return inventario;
  }

  async descargar(id: string, usuario: UsuarioCosmos) {
    const inventario = await this.metadatos(id, usuario);
    return this.storage.leer(inventario.archivoOriginal!.id, usuario.id, usuario);
  }
}
