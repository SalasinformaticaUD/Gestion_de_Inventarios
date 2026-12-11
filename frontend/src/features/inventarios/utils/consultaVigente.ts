/** Cancela y descarta incluso respuestas de transportes que no respeten AbortSignal. */
export function consultaVigente<T>(cargar: (signal: AbortSignal) => Promise<T>, recibir: (valor: T) => void, fallar: (error: unknown) => void) {
  const controlador = new AbortController();
  void (async () => {
    try { const valor = await cargar(controlador.signal); if (!controlador.signal.aborted) recibir(valor); }
    catch (error) { if (!controlador.signal.aborted) fallar(error); }
  })();
  return () => controlador.abort();
}
