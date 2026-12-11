import { Prisma } from '@prisma/client';
import { bloquearElemento, bloquearElementos } from './bloquear-elemento';

describe('bloqueo de elementos', () => {
  it('omite la consulta para listas vacías', async () => {
    const query = jest.fn();
    await bloquearElementos({ $queryRaw: query } as unknown as Prisma.TransactionClient, []);
    expect(query).not.toHaveBeenCalled();
  });
  it('ordena y deduplica antes de adquirir los bloqueos', async () => {
    const query = jest.fn().mockResolvedValue([{ id: 'x' }]);
    await bloquearElementos({ $queryRaw: query } as unknown as Prisma.TransactionClient, ['c', 'A', 'b', 'a']);
    expect(query.mock.calls.map((call) => call[1])).toEqual(['a', 'b', 'c']);
  });
  it('indica si se encontró el elemento', async () => {
    const query = jest.fn().mockResolvedValueOnce([]).mockResolvedValueOnce([{ id: 'x' }]);
    const tx = { $queryRaw: query } as unknown as Prisma.TransactionClient;
    await expect(bloquearElemento(tx, 'x')).resolves.toBe(false);
    await expect(bloquearElemento(tx, 'x')).resolves.toBe(true);
  });
});
