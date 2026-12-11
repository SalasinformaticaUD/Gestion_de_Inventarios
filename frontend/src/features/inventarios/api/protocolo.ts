import type { FiltrosElementos, ResultadoPaginado } from "../types";

export type ApiEnvelope<T> = { data: T; meta?: { pagina?: number; tamano?: number; total?: number }; correlationId?: string };
export type ApiFieldErrors = Record<string, string[]>;

export function serializarFiltros(filtros: FiltrosElementos) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filtros)) {
    if (value !== undefined && value !== null && value !== "") params.set(key, String(value));
  }
  return params.toString();
}

export function normalizarPaginacion<T>(body: unknown, fallback: Pick<FiltrosElementos, "pagina" | "tamano">): ResultadoPaginado<T> {
  const value = body as { items?: T[]; data?: T[]; total?: number; pagina?: number; tamano?: number; meta?: ApiEnvelope<T[]>["meta"] };
  const meta = value.meta ?? value;
  const items = value.items ?? value.data ?? [];
  return { items, total: meta.total ?? items.length, pagina: meta.pagina ?? fallback.pagina ?? 1, tamano: meta.tamano ?? fallback.tamano ?? 10 };
}

export function extraerRespuesta<T>(body: T | ApiEnvelope<T>) {
  return typeof body === "object" && body !== null && "data" in body ? (body as ApiEnvelope<T>).data : body as T;
}
