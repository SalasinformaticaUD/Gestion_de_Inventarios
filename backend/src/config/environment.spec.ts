import { validateEnvironment } from './environment';

describe('validateEnvironment', () => {
  const base = { DATABASE_URL: 'postgresql://usuario:clave@localhost:5432/db' };

  it('normaliza valores seguros por defecto', () => {
    expect(validateEnvironment(base)).toMatchObject({ PORT: 3000, FRONTEND_URL: 'http://localhost:3001', MAX_FILE_SIZE_MB: 10 });
  });

  it('rechaza conexión, puerto y origen inválidos', () => {
    expect(() => validateEnvironment({ ...base, DATABASE_URL: 'sqlite://x' })).toThrow();
    expect(() => validateEnvironment({ ...base, PORT: 0 })).toThrow();
    expect(() => validateEnvironment({ ...base, FRONTEND_URL: 'https://ejemplo.com/ruta' })).toThrow();
  });

  it('normaliza equivalencias de aula de Cosmos a Inventarios', () => {
    const origen = 'AAAAAAAA-AAAA-4AAA-8AAA-AAAAAAAAAAAA';
    const destino = '22222222-2222-4222-8222-222222222222';
    expect(validateEnvironment({ ...base, COSMOS_AULAS_MAP: JSON.stringify({ [origen]: destino }) }).COSMOS_AULAS_MAP)
      .toEqual({ [origen.toLowerCase()]: destino });
    expect(() => validateEnvironment({ ...base, COSMOS_AULAS_MAP: '{"aula":"inventarios"}' })).toThrow('COSMOS_AULAS_MAP');
  });
});
