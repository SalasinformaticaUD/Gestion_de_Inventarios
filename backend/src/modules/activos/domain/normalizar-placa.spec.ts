import { normalizarPlaca } from './normalizar-placa';

declare const describe: (nombre: string, especificacion: () => void) => void;
declare const it: (nombre: string, especificacion: () => void) => void;
declare const expect: (valor: unknown) => { toBe(esperado: unknown): void };

describe('normalizarPlaca', () => {
  it('retorna null para null, undefined y contenido vacío', () => {
    expect(normalizarPlaca(null)).toBe(null);
    expect(normalizarPlaca(undefined)).toBe(null);
    expect(normalizarPlaca('   ')).toBe(null);
    expect(normalizarPlaca('.- _')).toBe(null);
  });

  it('elimina separadores y convierte a mayúsculas', () => {
    expect(normalizarPlaca(' ab-c_12. d ')).toBe('ABC12D');
  });

  it('conserva caracteres no definidos como separadores', () => {
    expect(normalizarPlaca('á-9._x/ñ')).toBe('Á9X/Ñ');
  });
});
