import { Injectable, NotFoundException } from '@nestjs/common';
import type { UsuarioCosmos } from '../../../platform/auth/auth.contract';
import { StorageService } from '../../../platform/storage/storage.service';
import { guardarArchivoAsociado } from '../../../platform/storage/guardar-archivo-asociado';
import { PrismaService } from '../../../prisma/prisma.service';
import { ElementosService } from '../elementos/elementos.service';
import { exigirAmbitoEscritura } from '../domain/autorizar-escritura';

@Injectable()
export class ArchivosEvidenciasService {
  constructor(private readonly prisma: PrismaService, private readonly storage: StorageService,
    private readonly elementos: ElementosService) {}

  async cargar(elementoId: string, archivo: { buffer: Buffer; originalname: string }, usuario: UsuarioCosmos) {
    const elemento = await this.prisma.elemento.findUnique({ where: { id: elementoId }, select: { ubicacionActualId: true } });
    if (!elemento) throw new NotFoundException({ codigo: 'ELEMENTO_NO_ENCONTRADO' });
    exigirAmbitoEscritura(usuario, elemento.ubicacionActualId);
    return guardarArchivoAsociado(this.storage, { tipo: 'EVIDENCIA', contenido: archivo.buffer,
      nombreOriginal: archivo.originalname, autorId: usuario.id }, async (guardado) => {
      // El servicio vuelve a comprobar el ámbito bajo bloqueo antes de asociar y auditar.
      return await this.elementos.agregarEvidencia(elementoId, { referenciaAlmacenamiento: guardado.id,
        nombre: guardado.nombreOriginal, mime: guardado.mime, actorId: usuario.id }, usuario);
    });
  }

  async metadatos(elementoId: string, evidenciaId: string, usuario: UsuarioCosmos) {
    const evidencia = await this.prisma.evidencia.findFirst({ where: { id: evidenciaId, elementoId },
      select: { id: true, archivoAlmacenadoId: true, elemento: { select: { ubicacionActualId: true } },
        archivoAlmacenado: { select: { id: true, tipo: true, nombreOriginal: true, mime: true,
          tamanoBytes: true, sha256: true, autorId: true, creadoEn: true } } } });
    if (!evidencia?.archivoAlmacenado || evidencia.archivoAlmacenado.tipo !== 'EVIDENCIA') {
      throw new NotFoundException({ codigo: 'EVIDENCIA_ALMACENADA_NO_ENCONTRADA' });
    }
    exigirAmbitoEscritura(usuario, evidencia.elemento.ubicacionActualId);
    // La política de Storage exige además autoría (o administrador).
    const archivo = evidencia.archivoAlmacenado;
    if (!usuario.administrador && archivo.autorId !== usuario.id) {
      throw new NotFoundException({ codigo: 'EVIDENCIA_ALMACENADA_NO_ENCONTRADA' });
    }
    return { evidenciaId: evidencia.id, ...archivo };
  }

  async descargar(elementoId: string, evidenciaId: string, usuario: UsuarioCosmos) {
    const archivo = await this.metadatos(elementoId, evidenciaId, usuario);
    return this.storage.leer(archivo.id, usuario.id, usuario);
  }
}
