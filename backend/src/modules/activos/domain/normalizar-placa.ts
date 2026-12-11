/**
 * Produce una clave de comparación para una placa sin alterar su valor original.
 */
export function normalizarPlaca(placa?: string | null): string | null {
  if (placa == null) {
    return null;
  }

  const placaNormalizada = placa.replace(/[\s._-]/g, '').toUpperCase();

  return placaNormalizada.length === 0 ? null : placaNormalizada;
}
