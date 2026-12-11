import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { StorageService } from '../../../platform/storage/storage.service';
import { ambitoFilaOficial, coberturaOriginalOficial } from '../../../platform/auth/ambito-fila-oficial';
import type { UsuarioCosmos } from '../../../platform/auth/auth.contract';
@Injectable()
export class ConsultaOficialDelegadaService {
  constructor(private readonly db: PrismaService, private readonly storage: StorageService) {}
  private autorizar(usuario?: UsuarioCosmos): asserts usuario is UsuarioCosmos {
    if (!usuario || (!usuario.administrador && !usuario.permisos.has('INVENTARIO_CONSULTAR'))) throw new ForbiddenException({ codigo: 'INVENTARIO_CONSULTAR_REQUERIDO' });
  }
  async consultar(id: string, pagina: number, tamano: number, usuario?: UsuarioCosmos) {
    this.autorizar(usuario);
    return this.db.$transaction(async tx => {
      const inventario = await tx.inventarioProfesor.findUnique({ where: { id }, select: { id: true, profesorResponsableId: true, version: true, fechaFuente: true, fechaCarga: true, vigenteHasta: true } });
      if (!inventario) throw new NotFoundException({ codigo: 'INVENTARIO_NO_ENCONTRADO' });
      const alcance = ambitoFilaOficial(usuario);
      const [conteo] = await tx.$queryRaw<Array<{ total: bigint; ocultas: bigint; cobertura: boolean }>>`SELECT COUNT(*) FILTER (WHERE ${alcance}) AS total, COUNT(*) FILTER (WHERE NOT (${alcance})) AS ocultas, ${usuario.administrador || usuario.aulas.has('*') ? Prisma.sql`TRUE` : coberturaOriginalOficial(Prisma.sql`(SELECT "archivoOriginalId" FROM "InventarioProfesor" WHERE id = ${id}::uuid)`)} AS cobertura FROM "FilaInventarioProfesor" f WHERE f."inventarioProfesorId" = ${id}::uuid`;
      if (!usuario.administrador && !usuario.aulas.has('*') && !Number(conteo.total)) throw new NotFoundException({ codigo: 'INVENTARIO_NO_ENCONTRADO' });
      const items = await tx.$queryRaw<Array<{ id: string; numeroFila: number; placa: string | null; placaNormalizada: string | null; descripcionLiteral: string }>>`SELECT f.id, f."numeroFila", f.placa, f."placaNormalizada", f."descripcionLiteral" FROM "FilaInventarioProfesor" f WHERE f."inventarioProfesorId" = ${id}::uuid AND (${alcance}) ORDER BY f."numeroFila", f.id LIMIT ${tamano} OFFSET ${(pagina - 1) * tamano}`;
      return { inventario, items, total: Number(conteo.total), pagina, tamano, originalDisponible: conteo.cobertura === true && Number(conteo.ocultas) === 0 && (Number(conteo.total) > 0 || usuario.administrador || usuario.aulas.has('*')) };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
  }
  async original(id: string, usuario?: UsuarioCosmos) {
    this.autorizar(usuario);
    const vista = await this.consultar(id, 1, 1, usuario);
    if (!vista.originalDisponible) throw new ForbiddenException({ codigo: 'ORIGINAL_CONTIENE_FILAS_FUERA_DE_AMBITO' });
    const original = await this.db.inventarioProfesor.findUnique({ where: { id }, select: { archivoOriginal: true } });
    if (!original?.archivoOriginal || original.archivoOriginal.tipo !== 'IMPORTACION') throw new NotFoundException({ codigo: 'ORIGINAL_INVENTARIO_NO_ENCONTRADO' });
    // Storage vuelve a comprobar permiso y ámbito vigente, incluidas todas las versiones enlazadas.
    return this.storage.leer(original.archivoOriginal.id, usuario.id, usuario);
  }
}
