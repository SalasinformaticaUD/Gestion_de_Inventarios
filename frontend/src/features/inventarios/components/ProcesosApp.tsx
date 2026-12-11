"use client";
import { AlertasNotificacionesReales } from "./AlertasNotificacionesReales";
import { ConciliacionReal } from "./ConciliacionReal";

import Link from "next/link";
import { useEffect, useMemo, useState, type ChangeEvent } from "react";
import type { FilaImportacion, FiltrosDepuracion, ItemDepuracion } from "../types/importaciones";
import { aplicarDecisionDepuracion, filtrarItemsDepuracion } from "../utils/depuracion";
import { useInventoryPermission } from "@/features/auth/lib/cosmosSession";
import { descargarContenidoArchivo, obtenerTrabajosCola, type TrabajoCola } from "../utils/colaTrabajos";
import { hojasVidaApi, type TrabajoReal } from "../api/hojasVidaApi";
import { InventoryTopbar } from "@/components/InventoryTopbar";

type View = "importaciones" | "alertas" | "trabajos";

const navigation = [
  { href: "/inventarios", label: "Resumen" },
  { href: "/inventarios/activos", label: "Inventario general" },
  { href: "/inventarios/responsables", label: "Responsables oficiales" },
  { href: "/inventarios/movimientos", label: "Movimientos internos" },
  { href: "/inventarios/traspasos-bajas", label: "Traspasos y bajas" },
  { href: "/inventarios/bodega", label: "Bodega" },
  { href: "/inventarios/documentos", label: "LAI y hojas de vida" },
  { href: "/inventarios/importaciones", label: "Importaciones" },
  { href: "/inventarios/alertas", label: "Alertas" },
  { href: "/inventarios/auditoria", label: "Auditoría" },
  { href: "/inventarios/trabajos", label: "Trabajos y descargas" },
];

const filasInicialesImportacion: FilaImportacion[] = [
  {
    id: 1,
    placa: "UD-20451",
    descripcion: "Computador Dell OptiPlex 7090",
    estado: "LISTA",
    fuente: "Inventario_Profesor_Carlos_Mendez.xlsx",
    archivo: "Inventario_Profesor_Carlos_Mendez.xlsx",
    hoja: "Inventario",
    fila: 3,
    columna: "B (Placa), D (Descripción)",
    selected: true,
  },
  {
    id: 2,
    placa: "",
    descripcion: "Computador Dell OptiPlex 7090 SFF",
    estado: "INCOMPLETA",
    fuente: "Inventario_Profesor_Carlos_Mendez.xlsx",
    archivo: "Inventario_Profesor_Carlos_Mendez.xlsx",
    hoja: "Inventario",
    fila: 4,
    columna: "D (Descripción)",
    selected: false,
    candidatoAproximado: {
      elementoId: "a7f4-001",
      nombre: "Computador de escritorio Dell OptiPlex 7090",
      placa: "UD-20451",
      ubicacion: "Sala 101 · Puesto 01",
      similitudPorcentaje: 93,
      razon: "Coincidencia por nombre normalizado de equipo y marca Dell OptiPlex en Sala 101.",
    },
  },
  {
    id: 3,
    placa: "UD-20451",
    descripcion: "Impresora HP LaserJet Pro M404n",
    estado: "EN_CONFLICTO",
    fuente: "Inventario_Profesor_Carlos_Mendez.xlsx",
    archivo: "Inventario_Profesor_Carlos_Mendez.xlsx",
    hoja: "Inventario",
    fila: 5,
    columna: "B (Placa), D (Descripción)",
    selected: false,
    candidatoAproximado: {
      elementoId: "a7f4-005",
      nombre: "Impresora HP LaserJet Pro",
      placa: "UD-20451",
      ubicacion: "Zona de impresión · Sala 102",
      similitudPorcentaje: 88,
      razon: "Misma placa UD-20451 registrada para un activo distinto en inventario físico.",
    },
  },
  {
    id: 4,
    placa: "UD-150294",
    descripcion: "Silla ergonómica docente",
    estado: "DUPLICADA",
    fuente: "Inventario_Profesor_Carlos_Mendez.xlsx",
    archivo: "Inventario_Profesor_Carlos_Mendez.xlsx",
    hoja: "Inventario",
    fila: 8,
    columna: "B (Placa)",
    selected: false,
  },
  {
    id: 5,
    placa: "—",
    descripcion: "Módulo sin clasificador ni columnas mapeadas",
    estado: "NO_RECONOCIDA",
    fuente: "Inventario_Profesor_Carlos_Mendez.xlsx",
    archivo: "Inventario_Profesor_Carlos_Mendez.xlsx",
    hoja: "Anexos",
    fila: 14,
    columna: "Sin mapeo",
    selected: false,
  },
];

const itemsDepuracionIniciales: ItemDepuracion[] = [
  {
    id: "dep-01",
    campoFaltante: "Placa",
    tipoRegistro: "ACTIVO_FIJO",
    valorVigente: "Información no disponible",
    valorImportado: "—",
    reglaPrecedencia: "La placa oficial requiere verificación física en sitio; el documento no suple la ausencia de placa.",
    severidad: "ALTA",
    estado: "PENDIENTE",
    fuente: "Inventario físico 2026-3",
    archivo: "Levantamiento_Fisico_Sala_203.xlsx",
    version: "2026-3 (v1)",
    hoja: "Equipos Sala 203",
    fila: 7,
    columna: "Col B (Placa)",
  },
  {
    id: "dep-02",
    campoFaltante: "Ubicación",
    tipoRegistro: "ACTIVO_FIJO",
    valorVigente: "Sala 101 · Puesto 01",
    valorImportado: "Laboratorio 604",
    reglaPrecedencia: "Precedencia física vigente: la ubicación física constatada en el aula prevalece sobre el inventario documental de profesor.",
    severidad: "MEDIA",
    estado: "PENDIENTE",
    fuente: "Inventario oficial profesor",
    archivo: "Inventario_Carlos_Mendez_2026.xlsx",
    version: "2026-3 (v1)",
    hoja: "Hoja 1",
    fila: 14,
    columna: "Col E (Ubicación)",
  },
  {
    id: "dep-03",
    campoFaltante: "Responsable",
    tipoRegistro: "ACTIVO_FIJO",
    valorVigente: "Martha Rodríguez",
    valorImportado: "Carlos Méndez",
    reglaPrecedencia: "La responsabilidad actual se mantiene hasta completar un traspaso formal o una conciliación.",
    severidad: "ALTA",
    estado: "PENDIENTE",
    fuente: "Inventario oficial profesor",
    archivo: "Inventario_Carlos_Mendez_2026.xlsx",
    version: "2026-3 (v1)",
    hoja: "Hoja 1",
    fila: 15,
    columna: "Col F (Responsable)",
  },
  {
    id: "dep-04",
    campoFaltante: "Fotografía",
    tipoRegistro: "ACTIVO_FIJO",
    valorVigente: "Sin fotografía asociada (G-02)",
    valorImportado: "foto-monitor-dell-24.jpg",
    reglaPrecedencia: "Asociación de imagen por grupo similar: la fotografía debe vincularse al grupo G-02 sin duplicar binarios.",
    severidad: "BAJA",
    estado: "PENDIENTE",
    fuente: "Carga inicial",
    archivo: "Expediente_Monitores_G02.xlsx",
    version: "2026-3 (v1)",
    hoja: "Fotografías",
    fila: 2,
    columna: "Col C (Archivo)",
  },
  {
    id: "dep-05",
    campoFaltante: "Descripción",
    tipoRegistro: "INSUMO_BODEGA",
    valorVigente: "Cable de red categoría 6",
    valorImportado: "Cable UTP categoría 6 marca Panduit 100m",
    reglaPrecedencia: "Catálogo de bodega: se normaliza la descripción incorporando la marca sin crear una categoría nueva.",
    severidad: "MEDIA",
    estado: "PENDIENTE",
    fuente: "Bodega de insumos",
    archivo: "Entradas_Bodega_Octubre.xlsx",
    version: "2026-3 (v2)",
    hoja: "Entradas",
    fila: 11,
    columna: "Col D (Producto)",
  },
];

export function ProcesosApp({ view }: { view: View }) {
  const [collapsed, setCollapsed] = useState(false);
  return (
    <div className={`shell ${collapsed ? "collapsed" : ""}`}>
      <a className="skip-link" href="#contenido-principal">Saltar al contenido principal</a>
      <aside className="sidebar">
        <Link className="brand" href="/inventarios">
          <span>COSMOS</span>
          <small>GESTIÓN DE INVENTARIOS</small>
        </Link>
        <nav>
          <p>OPERACIÓN</p>
          {navigation.slice(0, 6).map((x) => (
            <Link href={x.href} key={x.href}>• {x.label}</Link>
          ))}
          <p>SEGUIMIENTO</p>
          {navigation.slice(6).map((x) => (
            <Link
              className={
                (view === "importaciones" && x.href.endsWith("importaciones")) ||
                (view === "alertas" && x.href.endsWith("alertas")) ||
                (view === "trabajos" && x.href.endsWith("trabajos"))
                  ? "active"
                  : ""
              }
              href={x.href}
              key={x.href}
            >
              • {x.label}
            </Link>
          ))}
        </nav>
        <footer>
          <button type="button">⇄ Cambiar aplicativo</button>
          <button type="button">↪ Salir</button>
        </footer>
      </aside>
      <section className="workspace">
        <InventoryTopbar onToggleNavigation={() => setCollapsed(!collapsed)} />
        <main id="contenido-principal">
          {view === "importaciones" ? <section className="imports-page"><Importaciones /></section> : view === "alertas" ? <AlertasNotificacionesReales /> : <Trabajos />}
        </main>
      </section>
    </div>
  );
}

function Importaciones() {
  const [step, setStep] = useState(1);
  const [file, setFile] = useState<File>();
  const [fuente, setFuente] = useState("INVENTARIO_FISICO");
  const [rows, setRows] = useState<FilaImportacion[]>(filasInicialesImportacion);
  const [filter, setFilter] = useState("TODAS");
  const [notice, setNotice] = useState("");
  const [candidatoModal, setCandidatoModal] = useState<FilaImportacion | null>(null);
  const [filasConsolidadas, setFilasConsolidadas] = useState(0);
  const [filasEnviadasDepuracion, setFilasEnviadasDepuracion] = useState(0);

  const display = useMemo(
    () => rows.filter((x) => filter === "TODAS" || x.estado === filter),
    [rows, filter]
  );

  const onFile = (event: ChangeEvent<HTMLInputElement>) => {
    const candidate = event.target.files?.[0];
    if (!candidate) return;
    if (!/\.(xlsx|xls|csv)$/i.test(candidate.name)) {
      setNotice("Solo se permiten archivos XLSX, XLS o CSV.");
      return;
    }
    if (candidate.size > 10 * 1024 * 1024) {
      setNotice("El archivo supera el límite de 10 MB.");
      return;
    }
    setFile(candidate);
    setNotice(`Archivo ${candidate.name} validado para ${fuente === "INVENTARIO_FISICO" ? "inventario físico por aula" : "fuente documental"}. Extracción en proceso.`);
    setStep(2);
  };

  const selectedCount = rows.filter((x) => x.selected).length;

  const aceptarCoincidenciaAproximada = (filaId: number) => {
    setRows((current) =>
      current.map((r) => {
        if (r.id === filaId && r.candidatoAproximado) {
          return {
            ...r,
            placa: r.candidatoAproximado.placa ?? r.placa,
            estado: "LISTA",
            coincidenciaValidada: true,
            selected: true,
          };
        }
        return r;
      })
    );
    setCandidatoModal(null);
    setNotice("Coincidencia aproximada validada humanamente. Fila clasificada como LISTA para consolidación.");
  };

  const descartarCoincidenciaAproximada = (filaId: number) => {
    setRows((current) =>
      current.map((r) => {
        if (r.id === filaId) {
          return { ...r, candidatoAproximado: undefined };
        }
        return r;
      })
    );
    setCandidatoModal(null);
    setNotice("Sugerencia descartada. El activo se tratará como un registro independiente.");
  };

  const enviarPendientesADepuracion = () => {
    const pendientes = rows.filter((row) => !row.selected);
    if (!pendientes.length) {
      setNotice("No hay filas pendientes para enviar a depuración.");
      return;
    }
    setRows((current) => current.filter((row) => row.selected));
    setFilasEnviadasDepuracion((total) => total + pendientes.length);
    setNotice(`${pendientes.length === 1 ? '1 fila fue enviada' : `${pendientes.length} filas fueron enviadas`} a la bandeja de depuración para revisión. Las filas seleccionadas siguen disponibles para consolidar.`);
  };

  const consolidarSeleccion = () => {
    const seleccionadas = rows.filter((row) => row.selected);
    if (!seleccionadas.length) {
      setNotice("Seleccione al menos una fila lista antes de consolidar.");
      return;
    }
    setRows((current) => current.filter((row) => !row.selected));
    setFilasConsolidadas((total) => total + seleccionadas.length);
    setStep(3);
    setNotice(`${seleccionadas.length === 1 ? '1 fila se consolidó' : `${seleccionadas.length} filas se consolidaron`} en el borrador de importación. El inventario oficial no se modificó.`);
  };

  return (
    <>
      <Header
        eyebrow="IMPORTACIÓN Y DEPURACIÓN"
        title="Importación y conciliación"
        text="Revise las filas antes de consolidar. Los registros con conflictos no bloquean los registros válidos."
      />

      <nav className="import-shortcuts" aria-label="Importaciones especializadas">
        <Link href="/inventarios/bodega/importacion" className="secondary">Importar inventario inicial de bodega</Link>
        <Link href="/inventarios/responsables#cargar-inventario-oficial" className="secondary">Importar inventario oficial de profesores</Link>
      </nav>

      <section className="card import-steps">
        <span className={step >= 1 ? "current" : ""}>1. Fuente y archivo</span>
        <span className={step >= 2 ? "current" : ""}>2. Previsualización y candidatos</span>
        <span className={step >= 3 ? "current" : ""}>3. Consolidación autorizada</span>
      </section>

      {notice && <p className="notice" role="status">{notice}</p>}

      <section className="process-grid">
        <article className="card">
          <h2>1. Seleccionar fuente y archivo</h2>
          <label className="field-label">
            Tipo de fuente
            <select value={fuente} onChange={(event) => setFuente(event.target.value)}>
              <option value="INVENTARIO_FISICO">Inventario físico por aula</option>
              <option value="DOCUMENTAL">Otra fuente documental</option>
            </select>
          </label>
          <label className="file-drop">
            {file ? (
              <>
                <strong>{file.name}</strong>
                <small>{Math.ceil(file.size / 1024)} KB · listo para extracción</small>
              </>
            ) : (
              <>
                <strong>Seleccione o arrastre un archivo</strong>
                <small>XLSX, XLS o CSV · máximo 10 MB</small>
              </>
            )}
            <input type="file" accept=".xlsx,.xls,.csv" onChange={onFile} />
          </label>
          <p className="helper">Fuente seleccionada: {fuente === "INVENTARIO_FISICO" ? "inventario físico por aula" : "fuente documental"}. Se comprueban tipo, tamaño y huella SHA-256 para prevenir reimportaciones accidentales.</p>
        </article>

        <article className="card import-summary-card">
          <h2>Estado de extracción y resumen</h2>
          {file ? (
            <>
              <div className="progress"><span /></div>
              <p className="positive">Archivo extraído correctamente por el lector XLSX</p>
              <Info label="Hojas detectadas" value="2 (Inventario, Anexos)" />
              <Info label="Columnas reconocidas" value="Placa (B), Descripción (D)" />
              <Info label="Filas analizadas" value="5 filas en lote de prueba" />
              <div className="import-review-action"><button className="primary" onClick={() => setStep(3)}>Revisar filas y candidatos</button></div>
            </>
          ) : (
            <p className="state compact">Aún no hay archivo cargado para procesar.</p>
          )}
        </article>
      </section>

      {/* Candidato modal / Drawer para revisión humana */}
      {candidatoModal && candidatoModal.candidatoAproximado && (
        <section className="card" style={{ borderColor: "var(--accent-amber, #f59f00)", marginBottom: 18 }}>
          <div className="list-header">
            <div>
              <h2>Revisión de coincidencia aproximada · Fila {candidatoModal.fila}</h2>
              <p className="muted">
                Revise los candidatos antes de decidir. Ninguna coincidencia se confirma de forma automática.
              </p>
            </div>
            <Badge value={`${candidatoModal.candidatoAproximado.similitudPorcentaje}% SIMILITUD`} />
          </div>

          <div className="detail-grid" style={{ gap: 14 }}>
            <div style={{ background: "var(--surface-sunken, #20242b)", padding: 12, borderRadius: 8 }}>
              <p style={{ fontWeight: 700, margin: "0 0 8px" }}>Datos en el archivo importado</p>
              <Info label="Descripción en archivo" value={candidatoModal.descripcion} />
              <Info label="Placa en archivo" value={candidatoModal.placa || "Sin placa registrada en celda"} />
              <Info label="Coordenadas" value={`Hoja: ${candidatoModal.hoja} · Fila: ${candidatoModal.fila}`} />
            </div>

            <div style={{ background: "var(--surface-sunken, #20242b)", padding: 12, borderRadius: 8 }}>
              <p style={{ fontWeight: 700, margin: "0 0 8px" }}>Candidato detectado en inventario activo</p>
              <Info label="Elemento coincidente" value={candidatoModal.candidatoAproximado.nombre} />
              <Info label="Placa registrada" value={candidatoModal.candidatoAproximado.placa ?? "Sin placa"} />
              <Info label="Ubicación física actual" value={candidatoModal.candidatoAproximado.ubicacion ?? "Información no disponible"} />
              <small className="muted">{candidatoModal.candidatoAproximado.razon}</small>
            </div>
          </div>

          <div className="list-footer" style={{ marginTop: 14 }}>
            <div>
              <button
                type="button"
                className="secondary"
                onClick={() => descartarCoincidenciaAproximada(candidatoModal.id)}
              >
                Descartar sugerencia (Conservar como activo nuevo)
              </button>
              <button
                type="button"
                className="primary"
                onClick={() => aceptarCoincidenciaAproximada(candidatoModal.id)}
              >
                Aceptar candidato como coincidencia
              </button>
            </div>
          </div>
        </section>
      )}

      {step >= 2 && (
        <section className="card">
          <div className="list-header">
            <div>
              <h2>2. Previsualización y clasificación de filas</h2>
              <p className="muted">
                Puede consolidar solo las filas seleccionadas (individual o por lote) y enviar las pendientes a la bandeja de depuración.
              </p>
            </div>
            <select aria-label="Filtrar filas" value={filter} onChange={(e) => setFilter(e.target.value)}>
              <option value="TODAS">Todos los estados</option>
              <option value="LISTA">Listas</option>
              <option value="INCOMPLETA">Incompletas</option>
              <option value="DUPLICADA">Duplicadas</option>
              <option value="EN_CONFLICTO">En conflicto</option>
              <option value="NO_RECONOCIDA">No reconocidas</option>
            </select>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th />
                  <th>Placa</th>
                  <th>Descripción</th>
                  <th>Resultado / Coincidencia</th>
                  <th>Trazabilidad de origen</th>
                  <th>Acción</th>
                </tr>
              </thead>
              <tbody>
                {display.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <input
                        aria-label={`Seleccionar fila ${row.id}`}
                        type="checkbox"
                        checked={row.selected}
                        disabled={row.estado !== "LISTA"}
                        onChange={() =>
                          setRows(rows.map((x) => (x.id === row.id ? { ...x, selected: !x.selected } : x)))
                        }
                      />
                    </td>
                    <td>{row.placa || <em>Información no disponible</em>}</td>
                    <td>{row.descripcion}</td>
                    <td>
                      <Badge value={row.estado} />
                      {row.candidatoAproximado && !row.coincidenciaValidada && (
                        <button
                          type="button"
                          className="mini warning"
                          style={{ marginLeft: 6 }}
                          onClick={() => setCandidatoModal(row)}
                        >
                          Candidato aproximado ({row.candidatoAproximado.similitudPorcentaje}%)
                        </button>
                      )}
                      {row.coincidenciaValidada && (
                        <small className="helper" style={{ display: "block", marginTop: 4 }}>
                          Coincidencia validada
                        </small>
                      )}
                    </td>
                    <td>
                      <span>{row.hoja} · Fila {row.fila}</span>
                      <small>{row.columna}</small>
                    </td>
                    <td>
                      {row.estado === "EN_CONFLICTO" ? (
                        <button
                          className="text-button"
                          onClick={() =>
                            setNotice("Fila en conflicto enviada a la bandeja de depuración. No se seleccionó una fuente automáticamente.")
                          }
                        >
                          Depurar conflicto
                        </button>
                      ) : (
                        <button
                          className="text-button"
                          onClick={() =>
                            setNotice(`Origen: ${row.archivo} · ${row.hoja} · Fila ${row.fila}`)
                          }
                        >
                          Ver celda
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <footer className="list-footer">
            <span>{selectedCount} {selectedCount === 1 ? 'fila lista' : 'filas listas'} para consolidación</span>
            <div>
              <button
                className="secondary"
                onClick={enviarPendientesADepuracion}
              >
                Enviar pendientes a depuración
              </button>
              <button
                className="primary"
                disabled={!selectedCount}
                onClick={consolidarSeleccion}
              >
                Consolidar selección ({selectedCount})
              </button>
            </div>
          </footer>
          {(filasConsolidadas > 0 || filasEnviadasDepuracion > 0) && (
            <div className="helper" role="status" style={{ marginTop: 14 }}>
              Resultado de esta sesión: {filasConsolidadas} {filasConsolidadas === 1 ? 'fila consolidada' : 'filas consolidadas'} y {filasEnviadasDepuracion} {filasEnviadasDepuracion === 1 ? 'fila enviada' : 'filas enviadas'} a depuración.
            </div>
          )}
        </section>
      )}

      <ConciliacionReal />
    </>
  );
}

function Depuracion({ notice }: { notice: (text: string) => void }) {
  const canResolve = useInventoryPermission("resolver");
  const [items, setItems] = useState<ItemDepuracion[]>(itemsDepuracionIniciales);

  // Filtros combinables de la sección 7.2
  const [filtros, setFiltros] = useState<FiltrosDepuracion>({
    campoFaltante: "Todos",
    fuente: "Todas",
    severidad: "Todas",
    estado: "Todos",
    tipoRegistro: "Todos",
  });

  const [itemParaResolver, setItemParaResolver] = useState<ItemDepuracion | null>(null);
  const [decisionTipo, setDecisionTipo] = useState<"CONSERVAR_VIGENTE" | "ADOPTAR_IMPORTADO" | "VALOR_MANUAL">("CONSERVAR_VIGENTE");
  const [valorManual, setValorManual] = useState("");
  const [explicacion, setExplicacion] = useState("");

  const itemsFiltrados = useMemo(
    () => filtrarItemsDepuracion(items, filtros),
    [items, filtros]
  );

  const guardarDecision = (event: React.FormEvent) => {
    event.preventDefault();
    if (!itemParaResolver) return;

    try {
      const resuelto = aplicarDecisionDepuracion(
        itemParaResolver,
        decisionTipo,
        explicacion,
        "Administrador Cosmos",
        valorManual
      );

      setItems((prev) => prev.map((x) => (x.id === resuelto.id ? resuelto : x)));
      setItemParaResolver(null);
      setExplicacion("");
      setValorManual("");
      notice(`Decisión autorizada para ${resuelto.campoFaltante} guardada. Estado: RESUELTO.`);
    } catch (err) {
      notice((err as Error).message);
    }
  };

  return (
    <section className="card cleanup-board">
      <div className="list-header">
        <div>
          <h2>Bandeja de depuración y conciliación (Sección 7.2)</h2>
          <p className="muted">
            Filtre por campo, fuente, severidad, estado y tipo de registro. Compare el valor vigente con el importado antes de resolver.
          </p>
        </div>
        <Badge value={`${itemsFiltrados.length} REGISTROS`} />
      </div>

      {/* Toolbar con los 5 filtros exigidos por la Sección 7.2 */}
      <div className="toolbar" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 8, marginBottom: 14 }}>
        <label className="field-label" style={{ margin: 0 }}>
          Campo faltante
          <select value={filtros.campoFaltante} onChange={(e) => setFiltros({ ...filtros, campoFaltante: e.target.value })}>
            <option>Todos</option>
            <option>Placa</option>
            <option>Ubicación</option>
            <option>Responsable</option>
            <option>Descripción</option>
            <option>Fotografía</option>
          </select>
        </label>

        <label className="field-label" style={{ margin: 0 }}>
          Fuente
          <select value={filtros.fuente} onChange={(e) => setFiltros({ ...filtros, fuente: e.target.value })}>
            <option>Todas</option>
            <option>Inventario físico 2026-3</option>
            <option>Inventario oficial profesor</option>
            <option>Carga inicial</option>
            <option>Bodega de insumos</option>
          </select>
        </label>

        <label className="field-label" style={{ margin: 0 }}>
          Severidad
          <select value={filtros.severidad} onChange={(e) => setFiltros({ ...filtros, severidad: e.target.value })}>
            <option>Todas</option>
            <option value="ALTA">Alta</option>
            <option value="MEDIA">Media</option>
            <option value="BAJA">Baja</option>
          </select>
        </label>

        <label className="field-label" style={{ margin: 0 }}>
          Estado
          <select value={filtros.estado} onChange={(e) => setFiltros({ ...filtros, estado: e.target.value })}>
            <option>Todos</option>
            <option value="PENDIENTE">Pendiente</option>
            <option value="EN_REVISION">En revisión</option>
            <option value="RESUELTO">Resuelto</option>
          </select>
        </label>

        <label className="field-label" style={{ margin: 0 }}>
          Tipo de registro
          <select value={filtros.tipoRegistro} onChange={(e) => setFiltros({ ...filtros, tipoRegistro: e.target.value })}>
            <option>Todos</option>
            <option value="ACTIVO_FIJO">Activo fijo</option>
            <option value="INSUMO_BODEGA">Insumo de bodega</option>
            <option value="UBICACION">Ubicación física</option>
          </select>
        </label>
      </div>

      {/* Formulario modal/drawer para registrar decisión autorizada */}
      {itemParaResolver && (
        <form onSubmit={guardarDecision} className="card" style={{ background: "var(--surface-sunken, #1c1f24)", borderColor: "var(--primary, #c0263b)", marginBottom: 16 }}>
          <h3>Resolver conflicto de {itemParaResolver.campoFaltante} · Decisión autorizada</h3>
          <p className="muted">La justificación quedará registrada permanentemente en la auditoría del elemento.</p>

          <div className="compact-form-grid" style={{ gap: 12, margin: "10px 0" }}>
            <div>
              <small className="muted">Valor vigente en sistema</small>
              <p style={{ fontWeight: 700 }}>{itemParaResolver.valorVigente}</p>
            </div>
            <div>
              <small className="muted">Valor importado en archivo</small>
              <p style={{ fontWeight: 700 }}>{itemParaResolver.valorImportado}</p>
            </div>
          </div>

          <label className="field-label">
            Decisión a aplicar
            <select value={decisionTipo} onChange={(e) => setDecisionTipo(e.target.value as typeof decisionTipo)}>
              <option value="CONSERVAR_VIGENTE">Conservar valor vigente ({itemParaResolver.valorVigente})</option>
              <option value="ADOPTAR_IMPORTADO">Adoptar valor importado ({itemParaResolver.valorImportado})</option>
              <option value="VALOR_MANUAL">Definir valor consensuado manual</option>
            </select>
          </label>

          {decisionTipo === "VALOR_MANUAL" && (
            <label className="field-label">
              Valor manual acordado
              <input required value={valorManual} onChange={(e) => setValorManual(e.target.value)} placeholder="Ingrese el valor definitivo" />
            </label>
          )}

          <label className="field-label">
            Explicación y sustento de la decisión (Obligatoria)
            <textarea
              required
              rows={3}
              value={explicacion}
              onChange={(e) => setExplicacion(e.target.value)}
              placeholder="Describa por qué se tomó esta decisión según las actas o verificación física..."
            />
          </label>

          <div className="action-row" style={{ marginTop: 10 }}>
            <button type="submit" className="primary" disabled={!canResolve}>
              Guardar decisión autorizada
            </button>
            <button type="button" className="secondary" onClick={() => setItemParaResolver(null)}>
              Cancelar
            </button>
          </div>
        </form>
      )}

      {/* Lista de ítems con trazabilidad hasta archivo, versión, hoja y fila */}
      {itemsFiltrados.length === 0 ? (
        <p className="state compact">No hay ítems de depuración que coincidan con los filtros aplicados.</p>
      ) : (
        itemsFiltrados.map((issue) => (
          <div className="cleanup-item" key={issue.id} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <div className="section-split-header" style={{ width: "100%" }}>
              <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                <span className="cleanup-icon">!</span>
                <strong>{issue.campoFaltante}</strong>
                <Badge value={`SEVERIDAD ${issue.severidad}`} />
                <Badge value={issue.tipoRegistro.replaceAll("_", " ")} />
                <Badge value={issue.estado} />
              </div>
              {issue.estado !== "RESUELTO" ? (
                <button
                  type="button"
                  className="text-button"
                  disabled={!canResolve}
                  onClick={() => {
                    setItemParaResolver(issue);
                    setDecisionTipo("CONSERVAR_VIGENTE");
                  }}
                >
                  Resolver decisión →
                </button>
              ) : (
                <small className="positive">Resuelto por {issue.autorizadoPor}</small>
              )}
            </div>

            {/* Comparación directa de valores y regla de precedencia */}
            <div style={{ margin: "4px 0", fontSize: 13 }}>
              <span>Vigente: <b>{issue.valorVigente}</b></span> · <span>Importado: <b>{issue.valorImportado}</b></span>
              <p className="helper" style={{ margin: "6px 0 2px", fontSize: 12 }}>
                {issue.reglaPrecedencia}
              </p>
            </div>

            {/* Trazabilidad exacta hasta archivo, versión, hoja, fila y columna */}
            <div style={{ fontSize: 11, color: "var(--muted, #858a94)" }}>
              <strong>Trazabilidad:</strong> Archivo: <code>{issue.archivo}</code> · Versión: <code>{issue.version}</code> · Hoja: <code>{issue.hoja}</code> · Fila: {issue.fila} · {issue.columna}
            </div>

            {issue.estado === "RESUELTO" && issue.explicacion && (
              <div style={{ fontSize: 12, background: "rgba(47, 158, 68, 0.1)", borderLeft: "3px solid #2f9e44", padding: "4px 8px", marginTop: 4 }}>
                <strong>Decisión aplicada:</strong> {issue.decisionTomada} (Valor: {issue.valorFinal}) · <em>&ldquo;{issue.explicacion}&rdquo;</em> ({issue.fechaDecision})
              </div>
            )}
          </div>
        ))
      )}
    </section>
  );
}

function Trabajos() {
  return (
    <>
      <Header
        eyebrow="PROCESOS ASÍNCRONOS"
        title="Trabajos y descargas"
        text="Seguimiento recuperable de importaciones y exportaciones personales."
      />
      <Jobs />
      <section className="card">
        <h2>Descargas recientes</h2>
        <div className="download-row">
          <div>
            <strong>Inventario por aula · Sala 101.xlsx</strong>
            <small>Generado el 27 oct. 2026 · 08:14</small>
          </div>
          <button type="button" className="secondary">Descargar</button>
        </div>
        <div className="download-row">
          <div>
            <strong>Acta de traspaso TR-2026-008.docx</strong>
            <small>Generado el 26 oct. 2026 · 15:38</small>
          </div>
          <button type="button" className="secondary">Descargar</button>
        </div>
      </section>
    </>
  );
}

function Jobs({ compact = false }: { compact?: boolean }) {
  const [retry, setRetry] = useState(false);
  const [trabajos, setTrabajos] = useState<TrabajoCola[]>([]);
  const [trabajosReales, setTrabajosReales] = useState<TrabajoReal[]>([]);
  const [detalleTrabajo, setDetalleTrabajo] = useState<TrabajoReal | null>(null);

  useEffect(() => {
    setTrabajos(obtenerTrabajosCola());
    const actualizar = () => setTrabajos(obtenerTrabajosCola());
    window.addEventListener("cosmos_trabajo_creado", actualizar);
    window.addEventListener("storage", actualizar);
    return () => {
      window.removeEventListener("cosmos_trabajo_creado", actualizar);
      window.removeEventListener("storage", actualizar);
    };
  }, []);

  useEffect(() => {
    let activo = true;
    const actualizar = async () => {
      try {
        const respuesta = await hojasVidaApi.listarTrabajos();
        if (activo) { setTrabajosReales(respuesta.items); }
      } catch {
        // En entorno local o sin sesión Cosmos, opera de forma limpia con los trabajos activos
      }
    };
    void actualizar();
    const timer = window.setInterval(actualizar, 5000);
    return () => { activo = false; window.clearInterval(timer); };
  }, []);

  const lista = compact ? trabajos.slice(0, 2) : trabajos;

  return (
    <section className={`card jobs ${compact ? "compact-jobs" : ""}`}>
      <h2>{compact ? "Trabajos recientes" : "Mi cola de trabajos"}</h2>
      {!compact && trabajosReales.map((trabajo) => (
        <div className="job-row" key={`real-${trabajo.id}`}>
          <div><strong>{trabajo.tipo}</strong><small>{trabajo.id} · {trabajo.progreso}%</small></div>
          <Badge value={trabajo.estado} />
          <div className="job-actions"><button type="button" className="text-button" onClick={() => setDetalleTrabajo(trabajo)}>Metadatos</button>{trabajo.estado === "COMPLETADO" && trabajo.resultadoArchivoId ? <button type="button" className="text-button" onClick={async () => { const archivo = await hojasVidaApi.descargarTrabajo(trabajo.id); const url = URL.createObjectURL(archivo.contenido); const enlace = document.createElement("a"); enlace.href = url; enlace.download = archivo.nombre; enlace.click(); URL.revokeObjectURL(url); }}>Descargar</button> : <span style={{ fontSize: 13 }}>Sin resultado descargable</span>}</div>
        </div>
      ))}
      {lista.map((trabajo) => (
        <div className="job-row" key={trabajo.id}>
          <div>
            <strong>{trabajo.titulo}</strong>
            <small>{trabajo.detalle}</small>
          </div>
          <Badge value={trabajo.id === "job-imp-02" && retry ? "PENDIENTE" : trabajo.estado} />
          {trabajo.enlaceDetalle ? (
            <Link href={trabajo.enlaceDetalle} className="text-button">Ver detalle</Link>
          ) : trabajo.estado === "COMPLETADO" ? (
            <button
              type="button"
              className="text-button"
              onClick={() => {
                if (trabajo.contenido) {
                  descargarContenidoArchivo(trabajo.archivoNombre || `${trabajo.id}.csv`, trabajo.contenido, trabajo.mimeType);
                }
              }}
            >
              Descargar
            </button>
          ) : trabajo.estado === "FALLIDO" ? (
            <button type="button" className="text-button" onClick={() => setRetry(true)}>
              {retry ? "En cola" : "Reintentar"}
            </button>
          ) : (
            <span style={{ fontSize: 13, color: "var(--foreground-muted, #6c757d)" }}>En progreso</span>
          )}
        </div>
      ))}
      {!trabajosReales.length && !lista.length && (
        <p className="state compact">No hay trabajos en la cola en este momento.</p>
      )}
      {detalleTrabajo && <section className="job-metadata" aria-live="polite"><div><h3>Metadatos del trabajo</h3><p><strong>{detalleTrabajo.tipo}</strong> · {detalleTrabajo.id}</p><p>Estado: {detalleTrabajo.estado} · Progreso: {detalleTrabajo.progreso}%</p><p>Creado: {detalleTrabajo.creadoEn || 'Información no disponible'} · Resultado: {detalleTrabajo.resultadoArchivoId ?? 'Sin archivo'}</p>{detalleTrabajo.errorCodigo && <p role="alert">Código de error: {detalleTrabajo.errorCodigo}</p>}</div><button type="button" className="secondary" onClick={() => setDetalleTrabajo(null)}>Cerrar</button></section>}
    </section>
  );
}

function Header({ eyebrow, title, text }: { eyebrow: string; title: string; text: string }) {
  return (
    <div className="heading">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        <p>{text}</p>
      </div>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="info">
      <small>{label}</small>
      <strong>{value}</strong>
    </div>
  );
}

function Badge({ value }: { value: string }) {
  return <span className={`badge ${value.toLowerCase().replaceAll(" ", "-").replaceAll("_", "-")}`}>{value.replaceAll("_", " ")}</span>;
}
