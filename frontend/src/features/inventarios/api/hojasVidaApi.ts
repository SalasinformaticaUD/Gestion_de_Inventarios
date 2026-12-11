import { inventoryApiUrl } from "@/config/inventarios";
import { cosmosRequestHeaders } from "@/features/auth/lib/cosmosSession";
import { InventariosApiError } from "./inventariosApi";

export type EstadoGeneracionHojaVida =
  | "PENDIENTE"
  | "PROCESANDO"
  | "COMPLETADO"
  | "FALLIDO"
  | "CANCELADO";

export type GeneracionHojaVida = {
  id: string;
  tipo?: string;
  estado: EstadoGeneracionHojaVida;
  progreso?: number;
  errorCodigo?: string | null;
  resultadoArchivoId?: string | null;
  creadoEn?: string;
  terminadoEn?: string | null;
  metadatos?: { elementoId: string; plantilla?: unknown; actorId?: string; loteId?: string | null };
};

export type MantenimientoHojaVida = {
  id: string;
  tipo: string;
  descripcion: string;
  responsable: string;
  resultado: string | null;
  realizadoEn: string;
  estadoOperativoResultante?: string | null;
  evidencias?: { id: string; nombre: string; referenciaAlmacenamiento: string | null }[];
};

export type CorreccionMantenimiento = { descripcion?: string; resultado?: string };
export type ProcedenciaMantenimiento = { mantenimientoId: string; procedencia: null | {
  registroId: string; importacionId: string; archivoId: string; fuente: string;
  versionAdaptador: string; hoja: string; fila: number; consolidadoEn: string;
} };

export type ProcedenciaTecnica = {
  elementoId: string;
  procedencia: {
    campo: string; valorHistorico: unknown; registroId: string; importacionId: string;
    archivoId: string; versionAdaptador: string; hoja: string; fila: number;
    consolidadoEn: string; origenHistorico: Record<string, unknown> | null;
  }[];
};

export type ExpedienteHojaVida = {
  elementoId: string;
  evaluacion: { elegible: boolean; causas: string[]; fotografiaPendiente: boolean };
  documento: null | {
    placa: string;
    nombre: string;
    ubicacionActual: string;
    profesorResponsable: string;
    fotografia: string;
    mantenimientos: Array<Omit<MantenimientoHojaVida, "id"> & { mantenimientoId?: string }>;
  };
  datosTecnicos: Record<string, unknown>;
};

export type ElementoSeleccionable = { id: string; nombre: string; placa: string | null };
export type TrabajoReal = { id: string; tipo: string; estado: string; progreso: number; errorCodigo?: string | null; resultadoArchivoId?: string | null; creadoEn: string };

type RespuestaApi<T> = T | { data: T };

function contenido<T>(respuesta: RespuestaApi<T>): T {
  return typeof respuesta === "object" && respuesta !== null && "data" in respuesta
    ? respuesta.data
    : respuesta;
}

function nombreDescarga(header: string | null, id: string): string {
  if (!header) return `hoja-de-vida-${id}.pdf`;
  const utf8 = header.match(/filename\*=UTF-8''([^;]+)/i)?.[1];
  if (utf8) return decodeURIComponent(utf8);
  return header.match(/filename="?([^";]+)"?/i)?.[1] ?? `hoja-de-vida-${id}.pdf`;
}

async function solicitar<T>(path: string, init?: RequestInit): Promise<T> {
  const correlationId = crypto.randomUUID();
  const headers = new Headers({ ...cosmosRequestHeaders(), ...init?.headers });
  headers.set("Content-Type", "application/json");
  headers.set("x-correlation-id", correlationId);
  let response: Response;
  try {
    response = await fetch(`${inventoryApiUrl}${path}`, { ...init, headers });
  } catch {
    throw new InventariosApiError(
      0,
      "RED_NO_DISPONIBLE",
      "No fue posible conectar con el generador de hojas de vida.",
      correlationId,
    );
  }
  const body = (await response.json().catch(() => ({}))) as {
    data?: T;
    code?: string;
    codigo?: string;
    message?: string;
    mensaje?: string;
    correlationId?: string;
  };
  if (!response.ok) {
    throw new InventariosApiError(
      response.status,
      body.code ?? body.codigo ?? "ERROR_GENERACION",
      body.message ?? body.mensaje ?? `No fue posible completar la solicitud (${response.status}).`,
      body.correlationId ?? correlationId,
    );
  }
  return contenido(body as RespuestaApi<T>);
}

export const hojasVidaApi = {
  listarTrabajos() {
    return solicitar<{ items: TrabajoReal[]; total: number }>("/trabajos?pagina=1&tamano=50");
  },

  async descargarTrabajo(trabajoId: string) {
    const response = await fetch(`${inventoryApiUrl}/trabajos/${encodeURIComponent(trabajoId)}/descarga`, { headers: cosmosRequestHeaders() });
    if (!response.ok) throw new InventariosApiError(response.status, "DESCARGA_FALLIDA", "El resultado del trabajo no está disponible.");
    return { nombre: nombreDescarga(response.headers.get("content-disposition"), trabajoId), contenido: await response.blob() };
  },

  async listarElementos(buscar = "", pagina = 1) {
    const query = new URLSearchParams({ pagina: String(pagina), tamano: "100" });
    if (buscar.trim()) query.set("buscar", buscar.trim());
    return solicitar<{ items: ElementoSeleccionable[]; total: number }>(`/elementos?${query}`);
  },

  detalleElemento(elementoId: string) {
    return solicitar<{ id: string; nombre: string; placa: string | null; ubicacionActual: { id: string; nombre: string } | null; responsableActual: { id: string; nombre: string } | null }>(`/elementos/${encodeURIComponent(elementoId)}`);
  },

  expediente(elementoId: string) {
    return solicitar<ExpedienteHojaVida>(`/hojas-vida/elementos/${encodeURIComponent(elementoId)}`);
  },

  procedenciaTecnica(elementoId: string, signal?: AbortSignal) {
    return solicitar<ProcedenciaTecnica>(`/hojas-vida/elementos/${encodeURIComponent(elementoId)}/procedencia`, { signal });
  },

  actualizarDatosTecnicos(elementoId: string, atributosTecnicos: Record<string, string | null>) {
    return solicitar(`/elementos/${encodeURIComponent(elementoId)}`, {
      method: "PATCH",
      body: JSON.stringify({ atributosTecnicos }),
    });
  },

  mantenimientos(elementoId: string) {
    return solicitar<MantenimientoHojaVida[]>(`/elementos/${encodeURIComponent(elementoId)}/mantenimientos`);
  },

  crearMantenimiento(elementoId: string, entrada: {
    tipo: string;
    descripcion: string;
    responsable: string;
    resultado?: string;
    realizadoEn: string;
    estadoOperativoResultante?: string;
    evidenciaIds?: string[];
  }) {
    return solicitar<MantenimientoHojaVida>(`/elementos/${encodeURIComponent(elementoId)}/mantenimientos`, {
      method: "POST",
      body: JSON.stringify({ ...entrada, evidenciaIds: entrada.evidenciaIds ?? [] }),
    });
  },

  corregirMantenimiento(id: string, cambios: CorreccionMantenimiento) {
    // Construye únicamente los dos campos publicados; nunca propaga identidad, estado o fechas.
    const cuerpo = {
      ...(cambios.descripcion === undefined ? {} : { descripcion: cambios.descripcion.trim() }),
      ...(cambios.resultado === undefined ? {} : { resultado: cambios.resultado.trim() }),
    };
    if (!Object.keys(cuerpo).length || Object.values(cuerpo).some((valor) => !valor)) {
      return Promise.reject(new Error('Indique una descripción o resultado corregido no vacío.'));
    }
    return solicitar<MantenimientoHojaVida>(`/mantenimientos/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(cuerpo) });
  },

  procedenciaMantenimiento(id: string) {
    return solicitar<ProcedenciaMantenimiento>(`/mantenimientos/${encodeURIComponent(id)}/procedencia`);
  },

  generarIndividual(elementoId: string, claveIdempotencia: string) {
    return solicitar<GeneracionHojaVida>("/documentos/generaciones", {
      method: "POST",
      body: JSON.stringify({ tipo: "HOJA_VIDA", solicitud: { elementoId, claveIdempotencia } }),
    });
  },

  consultar(generacionId: string, signal?: AbortSignal) {
    return solicitar<GeneracionHojaVida>(`/documentos/generaciones/${encodeURIComponent(generacionId)}`, { signal });
  },

  async descargar(generacionId: string) {
    const response = await fetch(
      `${inventoryApiUrl}/documentos/generaciones/${encodeURIComponent(generacionId)}/descarga`,
      { headers: cosmosRequestHeaders() },
    );
    if (!response.ok) {
      const error = (await response.json().catch(() => ({}))) as { codigo?: string; message?: string; mensaje?: string };
      throw new InventariosApiError(
        response.status,
        error.codigo ?? "DESCARGA_FALLIDA",
        error.message ?? error.mensaje ?? "El PDF todavía no está disponible.",
      );
    }
    return {
      nombre: nombreDescarga(response.headers.get("content-disposition"), generacionId),
      mimeType: response.headers.get("content-type") ?? "application/pdf",
      contenido: await response.blob(),
    };
  },
};
