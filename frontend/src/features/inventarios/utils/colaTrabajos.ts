export type EstadoTrabajoCola = "PROCESANDO" | "COMPLETADO" | "PENDIENTE" | "FALLIDO";

export type TrabajoCola = {
  id: string;
  titulo: string;
  detalle: string;
  estado: EstadoTrabajoCola;
  archivoNombre?: string;
  contenido?: string;
  mimeType?: string;
  enlaceDetalle?: string;
  fecha?: string;
};

const TRABAJOS_INICIALES: TrabajoCola[] = [
  {
    id: "job-imp-01",
    titulo: "Importación · Inventario profesor Carlos Méndez",
    detalle: "39 conflictos pendientes de decisión",
    estado: "PROCESANDO",
    enlaceDetalle: "/inventarios/importaciones",
    fecha: "27 oct. 2026 · 08:14",
  },
  {
    id: "job-lai-01",
    titulo: "Exportación · LAI Sala 101",
    detalle: "Resultado disponible para descargar (GIF-PR-003-FR-004)",
    estado: "COMPLETADO",
    archivoNombre: "LAI-Sala-101-corte-2026-10-27.csv",
    contenido: "\uFEFFUNIVERSIDAD DISTRITAL FRANCISCO JOSÉ DE CALDAS\r\nLISTA DE ACTIVOS POR AULA (LAI) - GIF-PR-003-FR-004\r\nFECHA DE CORTE:;2026-10-27\r\n\r\nAULA;ITEM;PLACA;DESCRIPCIÓN OPERATIVA;DESCRIPCIÓN OFICIAL LAI;ESTADO;DATOS PENDIENTES\r\n\"Sala 101\";\"1\";\"UD-20451\";\"Equipo de prácticas de programación, puesto 01.\";\"Computador de escritorio Dell OptiPlex 7090\";\"AL DÍA\";\"Ninguno\"\r\n\"Sala 101\";\"2\";\"UD-20452\";\"Monitor principal del puesto 02 con base ajustable.\";\"Monitor LED 24 pulgadas\";\"CON PENDIENTES\";\"Fotografía\"\r\n\"Sala 101\";\"3\";\"UD-19421\";\"Silla asignada al puesto docente de Sala 101.\";\"Silla ergonómica\";\"AL DÍA\";\"Ninguno\"\r\n",
    mimeType: "text/csv;charset=utf-8;",
    fecha: "27 oct. 2026 · 08:18",
  },
  {
    id: "job-imp-02",
    titulo: "Importación · Bodega octubre.xlsx",
    detalle: "Error de validación recuperable en fila 14",
    estado: "FALLIDO",
    fecha: "26 oct. 2026 · 17:22",
  },
];

const STORAGE_KEY = "cosmos_cola_trabajos_v1";
let memoriaTrabajos: TrabajoCola[] = [...TRABAJOS_INICIALES];

export function obtenerTrabajosCola(): TrabajoCola[] {
  if (typeof window === "undefined" || typeof localStorage === "undefined") {
    return memoriaTrabajos;
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(memoriaTrabajos));
      return memoriaTrabajos;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      memoriaTrabajos = parsed;
      return parsed;
    }
    return memoriaTrabajos;
  } catch {
    return memoriaTrabajos;
  }
}

export function agregarTrabajoCola(nuevoTrabajo: TrabajoCola): void {
  const actuales = obtenerTrabajosCola();
  // Reemplazar si ya existe o colocar al inicio
  const filtrados = actuales.filter((t) => t.id !== nuevoTrabajo.id);
  const actualizados = [nuevoTrabajo, ...filtrados];
  memoriaTrabajos = actualizados;

  if (typeof window !== "undefined" && typeof localStorage !== "undefined") {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(actualizados));
      // Emitir evento custom para sincronización instantánea entre pestañas/vistas
      window.dispatchEvent(new CustomEvent("cosmos_trabajo_creado", { detail: nuevoTrabajo }));
    } catch {
      // Si falla localStorage (ej. cuota excedida), no romper ejecución
    }
  }
}

export function descargarContenidoArchivo(nombre: string, contenido: string, mime = "text/csv;charset=utf-8;"): void {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return;
  }
  const blob = new Blob([contenido], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = nombre;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
