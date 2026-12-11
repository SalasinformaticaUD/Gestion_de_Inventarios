import { AuditService } from '../../../platform/audit/audit.service';
import { PrismaService } from '../../../prisma/prisma.service';
import { ProfesoresResponsablesService } from './profesores-responsables.service';

describe('ProfesoresResponsablesService', () => {
  it('crea un profesor sin requerir usuario Cosmos', async () => {
    const tx = { profesorResponsable: { create: jest.fn().mockResolvedValue({ id: 'profesor-1', nombre: 'Ada Lovelace' }) } };
    const prisma = { $transaction: (op: (cliente: typeof tx) => Promise<unknown>) => op(tx) } as unknown as PrismaService;
    await expect(new ProfesoresResponsablesService(prisma, {} as AuditService).crear({ nombre: 'Ada Lovelace' }))
      .resolves.toEqual({ id: 'profesor-1', nombre: 'Ada Lovelace' });
  });
});
