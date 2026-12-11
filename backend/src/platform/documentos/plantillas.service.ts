import { abrirOffice } from './office-validation';
import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { StorageService } from '../storage/storage.service';
import { Prisma } from '@prisma/client';
@Injectable()
export class PlantillasService {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService, private readonly storage: StorageService) {}
  listar(tipo?: string) {
    return this.prisma.plantillaDocumento.findMany({ where: { tipo }, orderBy: [{ tipo: 'asc' }, { vigenteDesde: 'desc' }],
      include: { archivo: { select: { sha256: true, nombreOriginal: true, tamanoBytes: true } } } });
  }
  async registrar(cuerpo: Record<string, unknown>, archivo: { buffer: Buffer; originalname: string } | undefined, actorId: string) {
    if (!cuerpo || Object.keys(cuerpo).some(k => !['tipo','version','codigoInstitucional','vigenteDesde','vigenteHasta'].includes(k))) throw new BadRequestException({ codigo: 'METADATOS_PLANTILLA_INVALIDOS' });
    for (const campo of ['tipo','version','codigoInstitucional']) if (typeof cuerpo[campo] !== 'string' || !/^[A-Za-z0-9._-]{1,100}$/.test(cuerpo[campo] as string)) throw new BadRequestException({ codigo: 'METADATOS_PLANTILLA_INVALIDOS' });
    if (typeof cuerpo.vigenteDesde !== 'string' || (cuerpo.vigenteHasta !== undefined && typeof cuerpo.vigenteHasta !== 'string')) throw new BadRequestException({ codigo: 'VIGENCIA_PLANTILLA_INVALIDA' });
    const fechaConZona = /^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/;
    if (!fechaConZona.test(cuerpo.vigenteDesde) || (cuerpo.vigenteHasta && !fechaConZona.test(cuerpo.vigenteHasta as string))) throw new BadRequestException({ codigo: 'VIGENCIA_PLANTILLA_INVALIDA' });
    const desde = new Date(cuerpo.vigenteDesde);
    const hasta = cuerpo.vigenteHasta ? new Date(cuerpo.vigenteHasta as string) : null;
    if (!Number.isFinite(desde.getTime()) || (hasta && (!Number.isFinite(hasta.getTime()) || hasta <= desde))) throw new BadRequestException({ codigo: 'VIGENCIA_PLANTILLA_INVALIDA' });
    if (!archivo?.buffer || !/\.(xlsx|docx)$/i.test(archivo.originalname)) throw new BadRequestException({ codigo: 'PLANTILLA_ARCHIVO_REQUERIDO' });
    await abrirOffice(archivo.buffer, archivo.originalname.toLowerCase().endsWith('.xlsx') ? 'XLSX' : 'DOCX');
    const guardado = await this.storage.guardar({ tipo: 'DOCUMENTO', autorId: actorId, nombreOriginal: archivo.originalname, contenido: archivo.buffer });
    try {
      return await this.prisma.$transaction(async tx => {
        const creada = await tx.plantillaDocumento.create({ data: { tipo: cuerpo.tipo as string, version: cuerpo.version as string,
          codigoInstitucional: cuerpo.codigoInstitucional as string, formato: guardado.extension === '.xlsx' ? 'XLSX' : 'DOCX',
          vigenteDesde: desde, vigenteHasta: hasta, archivoId: guardado.id, creadoPor: actorId } });
        await this.audit.registrar({ actorId, accion: 'CREATE', entidad: 'PlantillaDocumento', entidadId: creada.id, fuente: 'DOCUMENTOS',
          valoresDespues: { tipo: creada.tipo, version: creada.version, sha256: guardado.sha256, vigenteDesde: desde, vigenteHasta: hasta } }, tx);
        return creada;
      });
    } catch (error) {
      await this.storage.descartarNoAsociado(guardado.id, actorId);
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') throw new ConflictException({ codigo: 'VERSION_PLANTILLA_EXISTENTE' });
      throw error;
    }
  }
  async aprobar(id: string, cuerpo: Record<string, unknown>, actorId: string) {
    if (!cuerpo || Object.keys(cuerpo).some(k => !['aprobada','referencia'].includes(k)) || typeof cuerpo.aprobada !== 'boolean' || typeof cuerpo.referencia !== 'string' || !cuerpo.referencia.trim() || cuerpo.referencia.length > 500) throw new BadRequestException({ codigo: 'APROBACION_PLANTILLA_INVALIDA' });
    return this.prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM "PlantillaDocumento" WHERE id = ${id}::uuid FOR UPDATE`;
      const anterior = await tx.plantillaDocumento.findUnique({ where: { id } });
      if (!anterior) throw new NotFoundException({ codigo: 'PLANTILLA_NO_ENCONTRADA' });
      const actual = await tx.plantillaDocumento.update({ where: { id }, data: { aprobacionInstitucional: cuerpo.aprobada as boolean } });
      await this.audit.registrar({ actorId, accion: 'UPDATE', entidad: 'PlantillaDocumento', entidadId: id, fuente: 'DOCUMENTOS',
        valoresAntes: { aprobacionInstitucional: anterior.aprobacionInstitucional }, valoresDespues: { aprobacionInstitucional: actual.aprobacionInstitucional, referencia: cuerpo.referencia } }, tx);
      return actual;
    });
  }
  async retirar(id: string, actorId: string) {
    return this.prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM "PlantillaDocumento" WHERE id = ${id}::uuid FOR UPDATE`;
      const anterior = await tx.plantillaDocumento.findUnique({ where: { id } });
      if (!anterior) throw new NotFoundException({ codigo: 'PLANTILLA_NO_ENCONTRADA' });
      const ahora = new Date();
      if (anterior.vigenteDesde >= ahora) throw new ConflictException({ codigo: 'PLANTILLA_FUTURA_NO_RETIRABLE' });
      if (anterior.vigenteHasta && anterior.vigenteHasta <= ahora) return anterior;
      const actual = await tx.plantillaDocumento.update({ where: { id }, data: { vigenteHasta: ahora } });
      await this.audit.registrar({ actorId, accion: 'UPDATE', entidad: 'PlantillaDocumento', entidadId: id, fuente: 'DOCUMENTOS',
        valoresAntes: { vigenteHasta: anterior.vigenteHasta }, valoresDespues: { vigenteHasta: actual.vigenteHasta } }, tx);
      return actual;
    });
  }
  async descargar(id: string, usuario: import('../auth/auth.contract').UsuarioCosmos) {
    const plantilla = await this.prisma.plantillaDocumento.findUnique({ where: { id } });
    if (!plantilla) throw new NotFoundException({ codigo: 'PLANTILLA_NO_ENCONTRADA' });
    return this.storage.leer(plantilla.archivoId, usuario.id, usuario);
  }
}


