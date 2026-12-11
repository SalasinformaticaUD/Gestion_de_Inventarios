import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from './audit.service';

describe('AuditService', () => {
  it('redacta secretos y binarios antes de persistir', async () => {
    const create = jest.fn().mockResolvedValue({});
    const service = new AuditService({ auditoriaEvento: { create } } as unknown as PrismaService);
    await service.registrar({
      actorId: 'actor', accion: 'UPDATE', entidad: 'Elemento', entidadId: 'id',
      fuente: 'api', correlationId: 'corr',
      valoresAntes: { token: 'secreto', archivo: Buffer.from('contenido'), nested: { password: 'clave', nombre: 'mesa' } },
    });
    expect(create).toHaveBeenCalledWith({ data: expect.objectContaining({
      correlationId: 'corr',
      valoresAntes: { token: '[REDACTADO]', archivo: '[BINARIO]', nested: { password: '[REDACTADO]', nombre: 'mesa' } },
    }) });
  });
});
