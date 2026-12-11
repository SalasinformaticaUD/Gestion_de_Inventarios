import type { AccionAlerta, AlertaInventario, CargaArchivo, CrearElemento, Elemento, FiltrosElementos, NotificacionInventario, ResultadoAccionAlerta, ResultadoDescarga, ResultadoOperacionBodega, ResultadoPaginado, ResumenInventario, SolicitudOperacionBodega, TrabajoInventario, VistaBodega } from "../types";

export interface InventariosGateway {
  estadoIntegracion(): Promise<{ origen: "mock" | "api"; disponible: boolean; mensaje: string }>;
  resumen(): Promise<ResumenInventario>;
  listar(filtros: FiltrosElementos): Promise<ResultadoPaginado<Elemento>>;
  obtener(id: string): Promise<Elemento>;
  crear(input: CrearElemento): Promise<Elemento>;
  actualizar(id: string, input: CrearElemento): Promise<Elemento>;
  consultarBodega(): Promise<VistaBodega>;
  solicitarOperacionBodega(input: SolicitudOperacionBodega): Promise<ResultadoOperacionBodega>;
  cargarArchivo(input: CargaArchivo): Promise<TrabajoInventario>;
  adjuntarEvidencia(elementoId: string, archivo: File): Promise<void>;
  consultarTrabajo(id: string): Promise<TrabajoInventario>;
  descargarResultado(id: string): Promise<ResultadoDescarga>;
  listarAlertas(): Promise<AlertaInventario[]>;
  ejecutarAccionAlerta(id: string, accion: AccionAlerta): Promise<ResultadoAccionAlerta>;
  listarNotificaciones(): Promise<NotificacionInventario[]>;
  marcarNotificacionLeida(id: string): Promise<NotificacionInventario>;
}
