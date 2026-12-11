"use client";

import Link from "next/link";
import { BodegaReal } from "./BodegaReal";
import { ImportacionBodega } from "./ImportacionBodega";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { inventariosApi } from "../api/inventariosApi";
import type { RegistroBajaHistorica } from "../types";
import { descargarActaTraspasoWord } from "../utils/actaTraspasoWord";
import { descargarFormatoBajaWord } from "../utils/formatoBajaWord";
import { useInventoryPermission } from "@/features/auth/lib/cosmosSession";
import { InventoryTopbar } from "@/components/InventoryTopbar";

type View = "movimientos" | "traspasos" | "bodega";
const activeItems = ["Computador Dell OptiPlex · UD-20451", "Monitor LED 24 pulgadas · UD-20452", "Video beam Epson · Sin placa"];
const nav = [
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

export function OperacionesApp({ view, importacionBodega }: { view: View; importacionBodega?: { id?: string; trabajoId?: string } }) {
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
          {nav.slice(0, 6).map((item) => (
            <Link
              className={
                (view === "movimientos" && item.href.endsWith("movimientos")) ||
                (view === "traspasos" && item.href.endsWith("traspasos-bajas")) ||
                (view === "bodega" && item.href.endsWith("bodega"))
                  ? "active"
                  : ""
              }
              href={item.href}
              key={item.href}
            >
              • {item.label}
            </Link>
          ))}
          <p>SEGUIMIENTO</p>
          {nav.slice(6).map((item) => (
            <Link href={item.href} key={item.href}>• {item.label}</Link>
          ))}
        </nav>
        <footer>
          <button type="button">⇄ Cambiar aplicativo</button>
          <button type="button">↪ Salir</button>
        </footer>
      </aside>
      <section className="workspace">
        <InventoryTopbar onToggleNavigation={() => setCollapsed(!collapsed)} />
        <main id="contenido-principal">{view === "movimientos" ? <Movimientos /> : view === "traspasos" ? <TraspasosBajas /> : importacionBodega ? <ImportacionBodega importacionId={importacionBodega.id} trabajoId={importacionBodega.trabajoId} /> : <BodegaReal />}</main>
      </section>
    </div>
  );
}

interface MovimientoActivo {
  id: string;
  destino: string;
  estado: "EN TRÁNSITO" | "CONFIRMADO" | "CON NOVEDAD";
  elementos: string[];
}

interface ResolucionNovedad {
  tipoAccion: "subsanado" | "bodega" | "retorno" | "baja" | "otro";
  dictamen: string;
  badge: string;
  tecnico: string;
  fecha: string;
  nota: string;
}

interface NovedadReportada {
  id: string;
  movId: string;
  elemento: string;
  origen: string;
  observacion: string;
  resolucion?: ResolucionNovedad;
}

const FUNCIONARIOS_REGISTRADOS = [
  "Kevin Rincón",
  "Juan Bustos",
  "Juan Duarte",
  "Martha Rodríguez",
  "Andrés Ruiz",
  "Carlos Méndez",
  "Ing. Soporte Técnico (Administración)"
] as const;

function Movimientos() {
  const canOperate = useInventoryPermission("operar");
  const canResolve = useInventoryPermission("resolver");
  const [destino, setDestino] = useState("Sala 203");
  const [selected, setSelected] = useState<string[]>([]);
  const [mensajeNotice, setMensajeNotice] = useState<string>("");
  const [received, setReceived] = useState<Record<string, "confirmado" | "novedad" | "resuelto">>({
    "MOV-2026-013-Computador Dell OptiPlex · UD-20451": "confirmado",
    "MOV-2026-013-Monitor LED 24 pulgadas · UD-20452": "novedad",
    "MOV-2026-013-Video beam Epson · Sin placa": "novedad",
    "MOV-2026-012-Monitor LED 24 pulgadas · UD-20452": "novedad",
    "MOV-2026-012-Portátil Lenovo ThinkPad E14 · UD-20521": "confirmado",
    "MOV-2026-010-Video beam Epson · Sin placa": "novedad"
  });
  const [itemConNovedad, setItemConNovedad] = useState<string>();
  const [observaciones, setObservaciones] = useState<Record<string, string>>({
    "MOV-2026-013-Monitor LED 24 pulgadas · UD-20452": "Falla intermitente en puerto HDMI al encender en aula.",
    "MOV-2026-013-Video beam Epson · Sin placa": "Lámpara requiere reemplazo preventivo antes de clase.",
    "MOV-2026-012-Monitor LED 24 pulgadas · UD-20452": "El serial no coincide con el registro oficial.",
    "MOV-2026-010-Video beam Epson · Sin placa": "Falta evidencia fotográfica de entrega en bodega."
  });
  const [novedadesResueltas, setNovedadesResueltas] = useState<string[]>([]);
  const [filtroResolucionMovimiento, setFiltroResolucionMovimiento] = useState<string>("TODOS");
  const [filtroResolucionEstado, setFiltroResolucionEstado] = useState<"TODOS" | "PENDIENTES" | "RESUELTOS">("TODOS");
  const [novedadesColapsadas, setNovedadesColapsadas] = useState<Record<string, boolean>>({});

  const toggleColapsoNovedad = (id: string) => {
    setNovedadesColapsadas((prev) => ({
      ...prev,
      [id]: !prev[id]
    }));
  };

  // Estado para gestión y resolución técnica de novedades
  const [resolucionModalNov, setResolucionModalNov] = useState<NovedadReportada | null>(null);
  const [actaModalNov, setActaModalNov] = useState<NovedadReportada | null>(null);
  const [tipoAccionResolucion, setTipoAccionResolucion] = useState<"subsanado" | "bodega" | "retorno" | "baja" | "otro">("subsanado");
  const [otroDictamen, setOtroDictamen] = useState<string>("");
  const [tecnicoResolucion, setTecnicoResolucion] = useState<string>("Kevin Rincón");
  const [notaResolucion, setNotaResolucion] = useState<string>("");

  const sugerenciasNotas: Record<"subsanado" | "bodega" | "retorno" | "baja" | "otro", string> = {
    subsanado: "Se realizó intervención técnica in-situ y reemplazo de accesorios averiados. Equipo probado al 100% y recibido conforme en destino.",
    bodega: "El equipo requiere mantenimiento preventivo/correctivo mayor en taller. Se ingresa bajo custodia técnica a Bodega principal.",
    retorno: "Se rechaza la entrega física en destino por incompatibilidad física o discrepancia de serial. Se devuelve a origen para reposición.",
    baja: "Equipo presenta daño irreparable en componentes principales. Se formaliza inicio de expediente para baja técnica definitiva.",
    otro: "Resolución técnica documentada conforme al criterio especializado de soporte y administración."
  };

  // Listado dinámico de movimientos activos
  const [movimientos, setMovimientos] = useState<MovimientoActivo[]>([
    {
      id: "MOV-2026-013",
      destino: "Sala 203",
      estado: "CON NOVEDAD",
      elementos: [
        "Computador Dell OptiPlex · UD-20451",
        "Monitor LED 24 pulgadas · UD-20452",
        "Video beam Epson · Sin placa"
      ]
    },
    {
      id: "MOV-2026-012",
      destino: "Bodega principal",
      estado: "CON NOVEDAD",
      elementos: [
        "Monitor LED 24 pulgadas · UD-20452",
        "Portátil Lenovo ThinkPad E14 · UD-20521"
      ]
    },
    {
      id: "MOV-2026-010",
      destino: "Bodega principal",
      estado: "CON NOVEDAD",
      elementos: [
        "Video beam Epson · Sin placa"
      ]
    }
  ]);

  const [movimientoActivoId, setMovimientoActivoId] = useState<string>("");
  const [movimientoModal, setMovimientoModal] = useState<MovimientoActivo | null>(null);

  const [novedadesReportadas, setNovedadesReportadas] = useState<NovedadReportada[]>([
    {
      id: "NOV-001",
      movId: "MOV-2026-013",
      elemento: "Monitor LED 24 pulgadas · UD-20452",
      origen: "Sala 101",
      observacion: "Falla intermitente en puerto HDMI al encender en aula."
    },
    {
      id: "NOV-002",
      movId: "MOV-2026-013",
      elemento: "Video beam Epson · Sin placa",
      origen: "Bodega principal",
      observacion: "Lámpara requiere reemplazo preventivo antes de clase."
    },
    {
      id: "NOV-003",
      movId: "MOV-2026-012",
      elemento: "Monitor LED 24 pulgadas · UD-20452",
      origen: "Sala 101",
      observacion: "El serial no coincide con el registro oficial."
    },
    {
      id: "NOV-004",
      movId: "MOV-2026-010",
      elemento: "Video beam Epson · Sin placa",
      origen: "Bodega principal",
      observacion: "Falta evidencia fotográfica de entrega en bodega."
    }
  ]);

  const toggle = (name: string) => setSelected((all) => all.includes(name) ? all.filter((x) => x !== name) : [...all, name]);

  const movimientoActual = movimientos.find((m) => m.id === movimientoActivoId);
  const elementosEnRecepcion = movimientoActual?.elementos ?? [];
  const todosEvaluados = Boolean(
    movimientoActual &&
    elementosEnRecepcion.length > 0 &&
    elementosEnRecepcion.every((item) => Boolean(received[`${movimientoActual.id}-${item}`]))
  );

  const crearMovimiento = () => {
    if (!selected.length) return;
    const nuevoId = `MOV-2026-0${14 + (movimientos.length - 2)}`;
    const nuevo: MovimientoActivo = {
      id: nuevoId,
      destino,
      estado: "EN TRÁNSITO",
      elementos: [...selected]
    };
    setMovimientos((prev) => [nuevo, ...prev]);
    setMovimientoActivoId(nuevoId);
    setMensajeNotice(`Movimiento ${nuevoId} creado hacia ${destino} con ${selected.length === 1 ? '1 elemento' : `${selected.length} elementos`}. Ya está disponible en la bandeja de recepción.`);
    setSelected([]);
    setDestino("Sala 203");
  };

  const confirmarItem = (item: string) => {
    if (!movimientoActual) return;
    const key = `${movimientoActual.id}-${item}`;
    const nextState = { ...received, [key]: "confirmado" as const };
    setReceived(nextState);

    // Verificar si todos los elementos del movimiento actual están confirmados o resueltos
    const todosConfirmados = movimientoActual.elementos.every((el) => {
      const elKey = `${movimientoActual.id}-${el}`;
      const st = el === item ? "confirmado" : nextState[elKey];
      return st === "confirmado" || st === "resuelto";
    });

    if (todosConfirmados) {
      setMovimientos((prev) =>
        prev.map((m) => m.id === movimientoActual.id ? { ...m, estado: "CONFIRMADO" } : m)
      );
    }

    const todosTerminados = movimientoActual.elementos.every((el) => {
      const elKey = `${movimientoActual.id}-${el}`;
      return el === item || Boolean(nextState[elKey]);
    });

    if (todosTerminados) {
      setMensajeNotice(
        `✓ Recepción completada para ${movimientoActual.id}. Todos los elementos fueron evaluados y guardados en Movimientos activos. Limpiando interfaz...`
      );
      setTimeout(() => {
        setMovimientoActivoId("");
        setSelected([]);
      }, 1000);
    } else {
      setMensajeNotice(`Elemento "${item}" confirmado en ${movimientoActual.id}.`);
    }
  };

  const registrarNovedad = (item: string) => {
    if (!movimientoActual) return;
    const key = `${movimientoActual.id}-${item}`;
    const obs = observaciones[key]?.trim();
    if (!obs) return;

    const nextState = { ...received, [key]: "novedad" as const };
    setReceived(nextState);
    setItemConNovedad(undefined);

    // Actualizar movimiento a CON NOVEDAD
    setMovimientos((prev) =>
      prev.map((m) => m.id === movimientoActual.id ? { ...m, estado: "CON NOVEDAD" } : m)
    );

    // Agregar a la bandeja de novedades
    const novId = `NOV-00${novedadesReportadas.length + 1}`;
    setNovedadesReportadas((prev) => [
      {
        id: novId,
        movId: movimientoActual.id,
        elemento: item,
        origen: "Sala 101",
        observacion: obs
      },
      ...prev
    ]);

    const todosTerminados = movimientoActual.elementos.every((el) => {
      const elKey = `${movimientoActual.id}-${el}`;
      return el === item || Boolean(nextState[elKey]);
    });

    if (todosTerminados) {
      setMensajeNotice(
        `✓ Novedad registrada y recepción de ${movimientoActual.id} finalizada. Novedades enviadas a la Bandeja de resolución. Limpiando interfaz...`
      );
      setTimeout(() => {
        setMovimientoActivoId("");
        setSelected([]);
      }, 1000);
    } else {
      setMensajeNotice(`Novedad registrada para "${item}" en ${movimientoActual.id}. Agregada a la Bandeja de resolución.`);
    }
  };

  const abrirModalResolucion = (nov: NovedadReportada) => {
    setResolucionModalNov(nov);
    if (nov.resolucion) {
      setTipoAccionResolucion(nov.resolucion.tipoAccion);
      setOtroDictamen(nov.resolucion.tipoAccion === "otro" ? nov.resolucion.dictamen : "");
      setTecnicoResolucion(nov.resolucion.tecnico);
      setNotaResolucion(nov.resolucion.nota);
    } else {
      setTipoAccionResolucion("subsanado");
      setOtroDictamen("");
      setTecnicoResolucion("Kevin Rincón");
      setNotaResolucion(sugerenciasNotas.subsanado);
    }
  };

  const aplicarResolucion = (event: FormEvent) => {
    event.preventDefault();
    if (!resolucionModalNov) return;

    const nov = resolucionModalNov;
    const mapaDictamen: Record<"subsanado" | "bodega" | "retorno" | "baja" | "otro", { dictamen: string; badge: string }> = {
      subsanado: {
        dictamen: "Subsanado y aceptado en destino",
        badge: "RESUELTO: SUBSANADO"
      },
      bodega: {
        dictamen: "Custodia técnica en Bodega principal",
        badge: "RESUELTO: EN BODEGA"
      },
      retorno: {
        dictamen: "Devuelto al origen para reposición",
        badge: "RESUELTO: DEVUELTO"
      },
      baja: {
        dictamen: "Solicitud de baja técnica iniciada",
        badge: "RESUELTO: EN BAJA"
      },
      otro: {
        dictamen: otroDictamen.trim() || "Otro dictamen personalizado",
        badge: "RESUELTO: OTRO"
      }
    };

    const info: ResolucionNovedad = {
      tipoAccion: tipoAccionResolucion,
      dictamen: mapaDictamen[tipoAccionResolucion].dictamen,
      badge: mapaDictamen[tipoAccionResolucion].badge,
      tecnico: tecnicoResolucion.trim() || "Kevin Rincón",
      fecha: new Date().toLocaleDateString("es-CO", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
      }),
      nota: notaResolucion.trim() || "Resolución técnica autorizada en sistema de inventarios."
    };

    // 1. Guardar novedad resuelta
    setNovedadesReportadas((prev) =>
      prev.map((n) => (n.id === nov.id ? { ...n, resolucion: info } : n))
    );

    setNovedadesResueltas((prev) => (prev.includes(nov.id) ? prev : [...prev, nov.id]));

    // 2. Actualizar estado del elemento recibido
    const key = `${nov.movId}-${nov.elemento}`;
    const nuevoEstado = tipoAccionResolucion === "subsanado" ? ("confirmado" as const) : ("resuelto" as const);
    const nextReceived = { ...received, [key]: nuevoEstado };
    setReceived(nextReceived);

    // 3. Evaluar si todos los elementos del movimiento están confirmados o resueltos
    const movTarget = movimientos.find((m) => m.id === nov.movId);
    if (movTarget) {
      const todosCerrados = movTarget.elementos.every((el) => {
        const elKey = `${movTarget.id}-${el}`;
        const st = el === nov.elemento ? nuevoEstado : nextReceived[elKey];
        return st === "confirmado" || st === "resuelto";
      });

      if (todosCerrados) {
        setMovimientos((prev) =>
          prev.map((m) => (m.id === movTarget.id ? { ...m, estado: "CONFIRMADO" } : m))
        );
        setMensajeNotice(
          `Novedad ${nov.id} resuelta exitosamente (${info.dictamen}). Todos los elementos de ${nov.movId} están procesados: el movimiento pasa a estado CONFIRMADO.`
        );
      } else {
        setMensajeNotice(
          `Novedad ${nov.id} para ${nov.elemento} en ${nov.movId} resuelta como "${info.dictamen}".`
        );
      }
    }

    setResolucionModalNov(null);
  };

  return (
    <>
      <Heading eyebrow="MOVIMIENTOS INTERNOS" title="Movimientos internos" text="Cambios físicos entre ubicaciones; la responsabilidad no se modifica." />
      {mensajeNotice && <p className="notice" role="status" style={{ marginBottom: 18 }}>{mensajeNotice}</p>}

      <section className="operations-grid">
        <article className="card">
          <h2>Crear movimiento</h2>
          <p className="muted">Seleccione elementos de ubicaciones autorizadas y defina el destino.</p>
          <label className="field-label">
            Destino
            <select value={destino} disabled={!canOperate} onChange={(e) => setDestino(e.target.value)}>
              <option>Sala 203</option>
              <option>Sala 101</option>
              <option>Bodega principal</option>
            </select>
          </label>
          <div className="selection-list">
            {activeItems.map((item, index) => (
              <label key={item}>
                <input type="checkbox" disabled={!canOperate} checked={selected.includes(item)} onChange={() => toggle(item)} />
                <span><strong>{item}</strong><small>Origen: {index === 2 ? "Bodega principal" : "Sala 101"}</small></span>
              </label>
            ))}
          </div>
          <div className="action-row">
            <button
              className="primary"
              title={!canOperate ? "No tiene permiso para crear movimientos." : undefined}
              disabled={!canOperate || !selected.length}
              onClick={crearMovimiento}
            >
              Crear traslado físico
            </button>
            {selected.length > 0 && (
              <button
                type="button"
                className="secondary"
                onClick={() => setSelected([])}
                style={{ height: 38 }}
              >
                Limpiar selección
              </button>
            )}
          </div>
        </article>

        <article className="card" id="bandeja-recepcion">
          {movimientoActual ? (
            <>
              <div className="list-header" style={{ marginBottom: 8 }}>
                <div>
                  <h2>Bandeja de recepción · {movimientoActual.destino} ({movimientoActual.id})</h2>
                  <p className="muted">El encargado de destino confirma cada elemento o registra una novedad con observación obligatoria.</p>
                </div>
                <div className="reception-header-actions">
                  <Badge value={movimientoActual.estado} />
                  <button
                    className="secondary"
                    type="button"
                    onClick={() => {
                      setMovimientoActivoId("");
                      setSelected([]);
                    }}
                    title="Despejar bandeja de recepción"
                  >
                    Despejar
                  </button>
                </div>
              </div>

              {todosEvaluados ? (
                <div style={{
                  padding: "30px 16px",
                  textAlign: "center",
                  background: "var(--canvas)",
                  borderRadius: 8,
                  border: "1px dashed var(--line)",
                  margin: "12px 0"
                }}>
                  <div style={{
                    width: 44,
                    height: 44,
                    borderRadius: "50%",
                    background: "#effcf3",
                    color: "#176b36",
                    fontSize: 22,
                    fontWeight: "bold",
                    display: "inline-grid",
                    placeItems: "center",
                    border: "1px solid #b6e4c6",
                    margin: "0 auto 10px"
                  }}>
                    ✓
                  </div>
                  <h3 style={{ margin: "0 0 6px", fontSize: 16 }}>Recepción completada para {movimientoActual.id}</h3>
                  <p className="muted" style={{ fontSize: 13, margin: "0 0 16px", maxWidth: 440, marginInline: "auto" }}>
                    Todos los elementos han sido evaluados y guardados en <strong>Movimientos activos</strong>. Limpiando interfaz...
                  </p>
                  <button
                    className="primary"
                    type="button"
                    onClick={() => {
                      setMovimientoActivoId("");
                      setSelected([]);
                      setMensajeNotice("Bandeja de recepción despejada y lista para un nuevo traslado.");
                    }}
                    style={{ height: 36, padding: "0 18px", fontSize: 13 }}
                  >
                    Limpiar bandeja ahora
                  </button>
                </div>
              ) : (
                elementosEnRecepcion.map((item) => {
                  const itemKey = `${movimientoActual.id}-${item}`;
                  const estadoItem = received[itemKey];
                  const novAsociada = novedadesReportadas.find((n) => n.movId === movimientoActual.id && n.elemento === item);

                  return (
                    <div className="receive-row" key={item}>
                      <div>
                        <strong>{item}</strong>
                        <small>Origen individual visible en el movimiento</small>
                      </div>
                      {estadoItem ? (
                        <div className="receive-status">
                          <Badge value={
                            novAsociada?.resolucion
                              ? novAsociada.resolucion.badge
                              : estadoItem === "confirmado"
                              ? "CONFIRMADO"
                              : estadoItem === "resuelto"
                              ? "RESUELTO"
                              : "CON NOVEDAD"
                          } />
                          {novAsociada?.resolucion ? (
                            <small style={{ display: "block", marginTop: 4, color: "#176b36", fontWeight: "bold" }}>
                              ✓ {novAsociada.resolucion.dictamen}
                            </small>
                          ) : estadoItem === "novedad" ? (
                            <small className="helper" style={{ display: "block", marginTop: 4 }}>
                              Observación: {observaciones[itemKey]}
                            </small>
                          ) : null}
                        </div>
                      ) : itemConNovedad === item ? (
                        <form className="receive-observation" style={{ width: "100%", marginTop: 8 }} onSubmit={(event) => { event.preventDefault(); registrarNovedad(item); }}>
                          <label className="field-label" style={{ margin: "8px 0 10px" }}>
                            Observación obligatoria
                            <textarea
                              autoFocus
                              required
                              value={observaciones[itemKey] ?? ""}
                              onChange={(event) => setObservaciones((current) => ({ ...current, [itemKey]: event.target.value }))}
                              placeholder="Describa la novedad encontrada"
                              style={{ minHeight: 72, marginTop: 6 }}
                            />
                          </label>
                          <div className="receive-form-actions">
                            <button
                              className="primary"
                              type="submit"
                              disabled={!canOperate || !observaciones[itemKey]?.trim()}
                            >
                              Registrar novedad
                            </button>
                            <button
                              className="secondary"
                              type="button"
                              onClick={() => setItemConNovedad(undefined)}
                            >
                              Cancelar
                            </button>
                          </div>
                        </form>
                      ) : (
                        <div className="receive-row-actions">
                          <button className="mini ok" disabled={!canOperate} onClick={() => confirmarItem(item)}>Confirmar</button>
                          <button className="mini" disabled={!canOperate} onClick={() => setItemConNovedad(item)}>Registrar novedad</button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </>
          ) : (
            <>
              <div className="list-header" style={{ marginBottom: 12 }}>
                <div>
                  <h2>Bandeja de recepción</h2>
                  <p className="muted">Confirmación y registro de novedades de traslados físicos en destino.</p>
                </div>
                <Badge value="BANDEJA AL DÍA" />
              </div>

              <div style={{
                padding: "36px 20px",
                textAlign: "center",
                background: "var(--canvas)",
                borderRadius: 8,
                border: "1px dashed var(--line)",
                margin: "8px 0"
              }}>
                <div style={{
                  width: 44,
                  height: 44,
                  borderRadius: "50%",
                  background: "#effcf3",
                  color: "#176b36",
                  fontSize: 22,
                  fontWeight: "bold",
                  display: "inline-grid",
                  placeItems: "center",
                  border: "1px solid #b6e4c6",
                  margin: "0 auto 10px"
                }}>
                  ✓
                </div>
                <p style={{ margin: "0 0 6px", fontWeight: 700, fontSize: 15, color: "var(--ink)" }}>
                  Bandeja de recepción despejada y al día
                </p>
                <p className="muted" style={{ fontSize: 13, margin: 0, maxWidth: 440, marginInline: "auto" }}>
                  No hay elementos pendientes de recepción en este momento. Seleccione elementos en <strong>Crear movimiento</strong> para iniciar un nuevo traslado.
                </p>
              </div>
            </>
          )}
        </article>
      </section>

      <section className="card resolution-queue" id="bandeja-resolucion">
        {(() => {
          const totalNovedadesCount = novedadesReportadas.length;
          const countNovedadesPendientes = novedadesReportadas.filter((n) => !novedadesResueltas.includes(n.id) && !n.resolucion).length;
          const countNovedadesResueltas = novedadesReportadas.filter((n) => novedadesResueltas.includes(n.id) || Boolean(n.resolucion)).length;

          const todasColapsadas = totalNovedadesCount > 0 && novedadesReportadas.every((n) => Boolean(novedadesColapsadas[n.id]));
          const toggleColapsarTodas = () => {
            if (todasColapsadas) {
              setNovedadesColapsadas({});
            } else {
              const next: Record<string, boolean> = {};
              novedadesReportadas.forEach((n) => {
                next[n.id] = true;
              });
              setNovedadesColapsadas(next);
            }
          };

          const totalFilasVisibles = movimientos
            .filter((mov) => filtroResolucionMovimiento === "TODOS" || mov.id === filtroResolucionMovimiento)
            .reduce((acc, mov) => {
              const novedadesDelMovimiento = novedadesReportadas.filter((n) => n.movId === mov.id);
              if (novedadesDelMovimiento.length === 0) {
                return filtroResolucionEstado === "TODOS" ? acc + 1 : acc;
              }
              const matching = novedadesDelMovimiento.filter((nov) => {
                const resuelta = novedadesResueltas.includes(nov.id) || Boolean(nov.resolucion);
                if (filtroResolucionEstado === "PENDIENTES") return !resuelta;
                if (filtroResolucionEstado === "RESUELTOS") return resuelta;
                return true;
              });
              return acc + matching.length;
            }, 0);

          return (
            <>
              <div className="list-header" style={{ flexWrap: "wrap", gap: 12 }}>
                <div>
                  <h2>Bandeja de resolución de novedades</h2>
                  <p className="muted">
                    Atención técnica por activo individual reportado ({totalNovedadesCount} novedades registradas · {countNovedadesPendientes} pendientes, {countNovedadesResueltas} resueltas).
                  </p>
                </div>
                <div className="resolution-filters">
                  <label className="resolution-filter-field">
                    Movimiento:
                    <select
                      aria-label="Filtrar movimientos en bandeja de resolución"
                      value={filtroResolucionMovimiento}
                      onChange={(e) => setFiltroResolucionMovimiento(e.target.value)}
                    >
                      <option value="TODOS">Todos los movimientos ({movimientos.length} traslados)</option>
                      {movimientos.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.id} ({m.destino})
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="resolution-filter-field">
                    Estado:
                    <select
                      aria-label="Filtrar por estado en bandeja de resolución"
                      value={filtroResolucionEstado}
                      onChange={(e) => setFiltroResolucionEstado(e.target.value as "TODOS" | "PENDIENTES" | "RESUELTOS")}
                    >
                      <option value="TODOS">Todos los estados ({totalNovedadesCount})</option>
                      <option value="PENDIENTES">Solo pendientes ({countNovedadesPendientes})</option>
                      <option value="RESUELTOS">Solo resueltos ({countNovedadesResueltas})</option>
                    </select>
                  </label>

                  <button
                    type="button"
                    className="secondary"
                    onClick={toggleColapsarTodas}
                    style={{
                      height: 32,
                      padding: "0 10px",
                      fontSize: 12,
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 4
                    }}
                    title={todasColapsadas ? "Expandir todas las tarjetas de novedades" : "Colapsar todas las tarjetas de novedades"}
                  >
                    {todasColapsadas ? "▼ Expandir todas" : "▲ Colapsar todas"}
                  </button>

                  <Badge
                    value={
                      filtroResolucionEstado === "RESUELTOS"
                        ? `${countNovedadesResueltas} NOVEDADES RESUELTAS`
                        : `${countNovedadesPendientes} NOVEDADES PENDIENTES`
                    }
                  />
                </div>
              </div>

              {/* Listado dinámico con filtros de Movimiento y Estado (Resueltos / Pendientes) */}
              {totalFilasVisibles === 0 ? (
                <div style={{ padding: "36px 16px", textAlign: "center", background: "var(--canvas)", borderRadius: 8, margin: "16px 0", border: "1px dashed var(--line)" }}>
                  <p style={{ margin: "0 0 6px", fontWeight: "bold", color: "var(--ink)" }}>
                    No hay novedades que coincidan con los filtros seleccionados
                  </p>
                  <p className="muted" style={{ fontSize: 13, margin: "0 0 14px" }}>
                    Filtro actual: Movimiento {filtroResolucionMovimiento} · Estado {filtroResolucionEstado.toLowerCase()}.
                  </p>
                  <button
                    className="secondary"
                    type="button"
                    onClick={() => {
                      setFiltroResolucionMovimiento("TODOS");
                      setFiltroResolucionEstado("TODOS");
                    }}
                    style={{ height: 34, padding: "0 14px", fontSize: 13 }}
                  >
                    Restablecer filtros
                  </button>
                </div>
              ) : (
                movimientos
                  .filter((mov) => filtroResolucionMovimiento === "TODOS" || mov.id === filtroResolucionMovimiento)
                  .map((mov) => {
                    const novedadesDelMovimiento = novedadesReportadas.filter((n) => n.movId === mov.id);

                    if (novedadesDelMovimiento.length === 0) {
                      if (filtroResolucionEstado !== "TODOS") return null;
                      return (
                        <div
                          key={`${mov.id}-sin-novedad`}
                          className="mov-no-issue-row"
                        >
                          <div>
                            <strong style={{ fontSize: 13, color: "var(--ink)" }}>
                              {mov.id} · Destino: {mov.destino} ({mov.elementos.length} elementos)
                            </strong>
                            <small className="muted" style={{ display: "block", marginTop: 2 }}>
                              Sin novedades registradas · En curso normal de traslado o recepción conforme.
                            </small>
                          </div>
                          <div className="mov-no-issue-actions">
                            <Badge value={mov.estado === "CONFIRMADO" ? "RECEPCIÓN CONFORME" : "EN TRÁNSITO"} />
                            <button
                              className="secondary"
                              type="button"
                              style={{
                                height: 32,
                                padding: "0 12px",
                                fontSize: 12,
                                display: "inline-flex",
                                alignItems: "center",
                                justifyContent: "center"
                              }}
                              onClick={() => setMovimientoModal(mov)}
                            >
                              Ver detalle
                            </button>
                          </div>
                        </div>
                      );
                    }

                    const novedadesFiltradas = novedadesDelMovimiento.filter((nov) => {
                      const resuelta = novedadesResueltas.includes(nov.id) || Boolean(nov.resolucion);
                      if (filtroResolucionEstado === "PENDIENTES") return !resuelta;
                      if (filtroResolucionEstado === "RESUELTOS") return resuelta;
                      return true;
                    });

                    if (filtroResolucionEstado !== "TODOS" && novedadesFiltradas.length === 0) {
                      return null;
                    }

                    return novedadesFiltradas.map((nov) => {
                      const resuelta = novedadesResueltas.includes(nov.id) || Boolean(nov.resolucion);
                      const estaColapsada = Boolean(novedadesColapsadas[nov.id]);

                      return (
                        <div
                          className="resolution-card"
                          key={nov.id}
                          style={{
                            border: "1px solid var(--line, #e5e8ed)",
                            borderRadius: 8,
                            marginBottom: 12,
                            background: "var(--surface, #ffffff)",
                            boxShadow: estaColapsada ? "none" : "0 1px 3px rgba(0, 0, 0, 0.05)",
                            transition: "box-shadow 0.15s ease, border-color 0.15s ease",
                            overflow: "hidden"
                          }}
                        >
                          {/* Cabecera de la pestaña interactiva colapsable */}
                          <div
                            className="resolution-card-heading"
                            role="button"
                            tabIndex={0}
                            aria-expanded={!estaColapsada}
                            title={estaColapsada ? "Haga clic para expandir novedades técnicas" : "Haga clic para colapsar"}
                            onClick={() => toggleColapsoNovedad(nov.id)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                toggleColapsoNovedad(nov.id);
                              }
                            }}
                            style={{
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "space-between",
                              gap: 12,
                              padding: "12px 16px",
                              background: estaColapsada ? "var(--canvas, #fafbfc)" : "var(--surface, #ffffff)",
                              borderBottom: estaColapsada ? "none" : "1px solid var(--line, #edf0f3)",
                              cursor: "pointer",
                              userSelect: "none"
                            }}
                          >
                            <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", flex: 1, minWidth: 0 }}>
                              <span
                                style={{
                                  display: "inline-flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  width: 22,
                                  height: 22,
                                  borderRadius: 4,
                                  background: estaColapsada ? "#e9edf2" : "var(--canvas, #f3f4f6)",
                                  color: "var(--muted, #667085)",
                                  fontSize: 10,
                                  fontWeight: 700,
                                  flexShrink: 0,
                                  transition: "transform 0.15s ease"
                                }}
                                aria-hidden="true"
                              >
                                {estaColapsada ? "▶" : "▼"}
                              </span>
                              <strong style={{ fontSize: 14, color: "var(--ink)" }}>
                                {nov.id} · {nov.movId} · {nov.elemento}
                              </strong>
                              <Badge value={resuelta && nov.resolucion ? nov.resolucion.badge : "PENDIENTE DE RESOLUCIÓN"} />
                              {estaColapsada && (
                                <span
                                  style={{
                                    fontSize: 12,
                                    color: resuelta ? "#176b36" : "var(--muted)",
                                    fontWeight: resuelta ? 600 : 400,
                                    overflow: "hidden",
                                    textOverflow: "ellipsis",
                                    whiteSpace: "nowrap",
                                    maxWidth: "min(340px, 100%)",
                                    minWidth: 0
                                  }}
                                  title={resuelta && nov.resolucion ? `Dictamen: ${nov.resolucion.dictamen}` : `Novedad: ${nov.observacion}`}
                                >
                                  {resuelta && nov.resolucion
                                    ? `✓ ${nov.resolucion.dictamen}`
                                    : `• Obs: ${nov.observacion}`}
                                </span>
                              )}
                            </div>

                            <div
                              className="resolution-card-actions"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                className="secondary"
                                type="button"
                                style={{
                                  height: 34,
                                  padding: "0 12px",
                                  fontSize: 13,
                                  display: "inline-flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  whiteSpace: "nowrap"
                                }}
                                onClick={() => setMovimientoModal(mov)}
                              >
                                Ver detalle
                              </button>

                              {resuelta ? (
                                <button
                                  className="secondary resolution-acta-button"
                                  type="button"
                                  style={{
                                    height: 34,
                                    padding: "0 12px",
                                    fontSize: 13,
                                    display: "inline-flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    whiteSpace: "nowrap"
                                  }}
                                  onClick={() => setActaModalNov(nov)}
                                >
                                  Ver acta técnica
                                </button>
                              ) : (
                                <button
                                  className="primary"
                                  type="button"
                                  title={!canResolve ? "No tiene permiso para resolver novedades." : undefined}
                                  disabled={!canResolve}
                                  style={{
                                    height: 34,
                                    minWidth: 130,
                                    padding: "0 14px",
                                    fontSize: 13,
                                    display: "inline-flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    whiteSpace: "nowrap"
                                  }}
                                  onClick={() => abrirModalResolucion(nov)}
                                >
                                  Resolver novedad
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Cuerpo detallado colapsable */}
                          {!estaColapsada && (
                            <div style={{ padding: "14px 16px", background: "var(--surface, #ffffff)" }}>
                              <small style={{ color: "var(--muted)", display: "block" }}>
                                <strong>Destino:</strong> {mov.destino} · <strong>Origen:</strong> {nov.origen}
                              </small>

                              <div
                                style={{
                                  marginTop: 8,
                                  padding: "8px 12px",
                                  background: "var(--canvas)",
                                  borderLeft: "3px solid #dc8a00",
                                  borderRadius: "0 6px 6px 0",
                                  fontSize: 13
                                }}
                              >
                                <span style={{ fontWeight: 600, color: "var(--ink)" }}>Novedad reportada:</span> {nov.observacion}
                              </div>

                              {/* Resumen técnico detallado al resolver */}
                              {resuelta && nov.resolucion && (
                                <div
                                  style={{
                                    marginTop: 10,
                                    padding: "10px 14px",
                                    background: "#f1fbf4",
                                    border: "1px solid #b6e4c6",
                                    borderRadius: 6,
                                    fontSize: 13
                                  }}
                                >
                                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4, flexWrap: "wrap", gap: 6 }}>
                                    <span style={{ fontWeight: 700, color: "#176b36" }}>
                                      ✓ Dictamen: {nov.resolucion.dictamen}
                                    </span>
                                    <span style={{ color: "var(--muted)", fontSize: 11 }}>{nov.resolucion.fecha}</span>
                                  </div>
                                  <p style={{ margin: "4px 0 6px", color: "var(--ink)" }}>
                                    {nov.resolucion.nota}
                                  </p>
                                  <small style={{ color: "var(--muted)" }}>
                                    Responsable técnico: <strong>{nov.resolucion.tecnico}</strong>
                                  </small>
                                </div>
                              )}

                              <div style={{ display: "flex", gap: 12, marginTop: 10, alignItems: "center", justifyContent: "flex-end" }}>
                                {resuelta && (
                                  <button
                                    className="text-button"
                                    type="button"
                                    style={{ fontSize: 12 }}
                                    onClick={() => abrirModalResolucion(nov)}
                                  >
                                    Modificar resolución
                                  </button>
                                )}
                                {resuelta && <span style={{ color: "var(--line)" }}>|</span>}
                                <button
                                  className="text-button"
                                  type="button"
                                  style={{ fontSize: 12, color: "var(--muted)" }}
                                  onClick={() => toggleColapsoNovedad(nov.id)}
                                >
                                  ▲ Colapsar
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    });
                  })
              )}
            </>
          );
        })()}
        {!canResolve && <p className="helper">Su sesión puede consultar las novedades, pero no tiene permiso para resolverlas.</p>}
      </section>

      {/* Modal de Detalle Completo del Movimiento */}
      {movimientoModal && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={`Detalle del movimiento ${movimientoModal.id}`}
        >
          <div
            className="card modal-card"
            style={{
              maxWidth: 640,
              width: "100%"
            }}
          >
            <div className="list-header" style={{ marginBottom: 12 }}>
              <div>
                <h2>Detalle del movimiento: {movimientoModal.id}</h2>
                <p className="muted">Destino: {movimientoModal.destino} · Trazabilidad de elementos trasladados</p>
              </div>
              <Badge value={movimientoModal.estado} />
            </div>

            <div style={{ margin: "14px 0" }}>
              <div className="info"><small>Código del traslado</small><strong>{movimientoModal.id}</strong></div>
              <div className="info"><small>Ubicación de destino</small><strong>{movimientoModal.destino}</strong></div>
              <div className="info"><small>Estado actual</small><strong>{movimientoModal.estado}</strong></div>
            </div>

            <h3 style={{ margin: "18px 0 8px", fontSize: 15 }}>Elementos incluidos en el movimiento</h3>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Elemento</th>
                    <th>Estado de recepción</th>
                    <th>Observación / Novedad</th>
                  </tr>
                </thead>
                <tbody>
                  {movimientoModal.elementos.map((el) => {
                    const elKey = `${movimientoModal.id}-${el}`;
                    const est = received[elKey] ?? "en tránsito";
                    const obs = observaciones[elKey];
                    const novAsociada = novedadesReportadas.find((n) => n.movId === movimientoModal.id && n.elemento === el);
                    return (
                      <tr key={el}>
                        <td><strong>{el}</strong></td>
                        <td>
                          <Badge value={
                            novAsociada?.resolucion
                              ? novAsociada.resolucion.badge
                              : est === "confirmado"
                              ? "CONFIRMADO"
                              : est === "resuelto"
                              ? "RESUELTO"
                              : est === "novedad"
                              ? "CON NOVEDAD"
                              : "EN TRÁNSITO"
                          } />
                        </td>
                        <td>
                          {novAsociada?.resolucion ? (
                            <div>
                              <small style={{ color: "#176b36", fontWeight: "bold", display: "block" }}>
                                ✓ {novAsociada.resolucion.dictamen}
                              </small>
                              <small className="muted">{novAsociada.resolucion.nota}</small>
                            </div>
                          ) : obs ? (
                            <small className="helper">{obs}</small>
                          ) : (
                            <small className="muted">Sin novedades registradas</small>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="list-footer modal-footer">
              {movimientoModal.elementos.some((el) => !received[`${movimientoModal.id}-${el}`]) && (
                <button
                  className="primary"
                  type="button"
                  onClick={() => {
                    setMovimientoActivoId(movimientoModal.id);
                    setMovimientoModal(null);
                    setMensajeNotice(`Movimiento ${movimientoModal.id} cargado en la bandeja de recepción.`);
                  }}
                >
                  Cargar en recepción
                </button>
              )}
              <button
                className="secondary"
                type="button"
                onClick={() => setMovimientoModal(null)}
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal interactivo de Resolución de Novedad Técnica */}
      {resolucionModalNov && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={`Gestionar resolución técnica para novedad ${resolucionModalNov.id}`}
        >
          <div
            className="card modal-card"
            style={{
              maxWidth: 640,
              width: "100%"
            }}
          >
            <div className="list-header" style={{ marginBottom: 12 }}>
              <div>
                <h2>Gestionar resolución de novedad</h2>
                <p className="muted">{resolucionModalNov.id} · Movimiento {resolucionModalNov.movId}</p>
              </div>
              <Badge value={resolucionModalNov.resolucion ? "MODIFICANDO RESOLUCIÓN" : "PENDIENTE"} />
            </div>

            <div style={{
              background: "var(--canvas)",
              padding: "12px 14px",
              borderRadius: 8,
              border: "1px solid var(--line)",
              marginBottom: 16
            }}>
              <div style={{ fontSize: 14, fontWeight: "bold", color: "var(--ink)", marginBottom: 4 }}>
                {resolucionModalNov.elemento}
              </div>
              <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 6 }}>
                Origen: <strong>{resolucionModalNov.origen}</strong>
              </div>
              <div style={{ fontSize: 13, color: "#8a5000", background: "#fff8e8", padding: "6px 10px", borderRadius: 6, borderLeft: "3px solid #dc8a00" }}>
                <strong>Novedad registrada:</strong> {resolucionModalNov.observacion}
              </div>
            </div>

            <form onSubmit={aplicarResolucion}>
              <label className="field-label" style={{ marginTop: 0 }}>
                Dictamen / Acción técnica a ejecutar
                <select
                  value={tipoAccionResolucion}
                  onChange={(e) => {
                    const tipo = e.target.value as "subsanado" | "bodega" | "retorno" | "baja" | "otro";
                    setTipoAccionResolucion(tipo);
                    setNotaResolucion(sugerenciasNotas[tipo]);
                  }}
                  style={{ marginTop: 6 }}
                >
                  <option value="subsanado">Subsanado y aceptado en destino (reparado/calibrado in-situ)</option>
                  <option value="bodega">Custodia y reingreso a Bodega principal (mantenimiento mayor)</option>
                  <option value="retorno">Devuelto formalmente al origen para reposición</option>
                  <option value="baja">Iniciar solicitud de baja técnica por daño irreparable</option>
                  <option value="otro">Otro dictamen personalizado…</option>
                </select>
              </label>

              {tipoAccionResolucion === "otro" && (
                <label className="field-label" style={{ marginTop: 12 }}>
                  Especifique el dictamen personalizado *
                  <input
                    type="text"
                    required
                    value={otroDictamen}
                    onChange={(e) => setOtroDictamen(e.target.value)}
                    placeholder="Ej. Custodia temporal en Laboratorio, En espera de repuesto o garantía…"
                    style={{ marginTop: 6 }}
                  />
                </label>
              )}

              <label className="field-label" style={{ marginTop: 12 }}>
                Técnico o funcionario responsable
                <select
                  value={
                    FUNCIONARIOS_REGISTRADOS.includes(tecnicoResolucion as (typeof FUNCIONARIOS_REGISTRADOS)[number])
                      ? tecnicoResolucion
                      : "OTRO"
                  }
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === "OTRO") {
                      setTecnicoResolucion("");
                    } else {
                      setTecnicoResolucion(val);
                    }
                  }}
                  style={{ marginTop: 6 }}
                >
                  <option value="Kevin Rincón">Kevin Rincón · Soporte Técnico / Laboratorios</option>
                  <option value="Juan Bustos">Juan Bustos · Administrador de Inventarios</option>
                  <option value="Juan Duarte">Juan Duarte · Técnico de Infraestructura</option>
                  <option value="Martha Rodríguez">Martha Rodríguez · Docente / Responsable Oficial</option>
                  <option value="Andrés Ruiz">Andrés Ruiz · Docente / Responsable Oficial</option>
                  <option value="Carlos Méndez">Carlos Méndez · Docente / Responsable Oficial</option>
                  <option value="Ing. Soporte Técnico (Administración)">Ing. Soporte Técnico (Administración)</option>
                  <option value="OTRO">Otro funcionario (escribir nombre personalizado)…</option>
                </select>
              </label>

              {(!FUNCIONARIOS_REGISTRADOS.includes(tecnicoResolucion as (typeof FUNCIONARIOS_REGISTRADOS)[number]) ||
                tecnicoResolucion === "") && (
                <label className="field-label" style={{ marginTop: 8 }}>
                  Nombre del funcionario o técnico responsable *
                  <input
                    type="text"
                    required
                    value={tecnicoResolucion}
                    onChange={(e) => setTecnicoResolucion(e.target.value)}
                    placeholder="Escriba el nombre completo del funcionario"
                    style={{ marginTop: 6 }}
                  />
                </label>
              )}

              <label className="field-label" style={{ marginTop: 12 }}>
                Justificación técnica oficial / Detalle de la solución
                <textarea
                  required
                  rows={3}
                  value={notaResolucion}
                  onChange={(e) => setNotaResolucion(e.target.value)}
                  placeholder="Describa el trabajo técnico efectuado o la justificación del dictamen"
                  style={{ marginTop: 6, minHeight: 74 }}
                />
              </label>

              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 16 }}>
                <small style={{ width: "100%", color: "var(--muted)", fontSize: 11, marginBottom: 2 }}>
                  Sugerencias rápidas para nota técnica:
                </small>
                <button
                  type="button"
                  className="mini"
                  onClick={() => setNotaResolucion("Se sustituyó cable de conexión defectuoso y se verificó funcionamiento al 100% en aula.")}
                >
                  Cable/puerto reparado
                </button>
                <button
                  type="button"
                  className="mini"
                  onClick={() => setNotaResolucion("Se ajustó configuración y serial físico contra base de datos oficial. Operativo.")}
                >
                  Ajuste de serial y config
                </button>
                <button
                  type="button"
                  className="mini"
                  onClick={() => setNotaResolucion("Equipo trasladado a custodia en bodega técnica para revisión especializada.")}
                >
                  Custodia bodega
                </button>
                <button
                  type="button"
                  className="mini"
                  onClick={() => setNotaResolucion("Se devuelve a la sala de origen por no cumplir especificaciones de la solicitud.")}
                >
                  Devolución a origen
                </button>
                <button
                  type="button"
                  className="mini"
                  onClick={() => setNotaResolucion("Resolución técnica especial acordada y documentada.")}
                >
                  Resolución especial / Otro
                </button>
              </div>

              <div className="list-footer modal-footer">
                <button
                  className="secondary"
                  type="button"
                  onClick={() => setResolucionModalNov(null)}
                >
                  Cancelar
                </button>
                <button
                  className="primary"
                  type="submit"
                >
                  Confirmar resolución
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de Acta Formal de Resolución Técnica */}
      {actaModalNov && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={`Acta oficial de resolución técnica ${actaModalNov.id}`}
        >
          <div
            className="card modal-card"
            style={{
              maxWidth: 600,
              width: "100%"
            }}
          >
            <div className="list-header" style={{ marginBottom: 12 }}>
              <div>
                <h2>Acta de resolución técnica de novedad</h2>
                <p className="muted">Constancia oficial de cierre técnico en sistema de inventarios</p>
              </div>
              <Badge value={actaModalNov.resolucion?.badge ?? "RESUELTO"} />
            </div>

            <div style={{ margin: "14px 0" }}>
              <div className="info"><small>Código de novedad</small><strong>{actaModalNov.id}</strong></div>
              <div className="info"><small>Movimiento asociado</small><strong>{actaModalNov.movId}</strong></div>
              <div className="info"><small>Elemento / Activo</small><strong>{actaModalNov.elemento}</strong></div>
              <div className="info"><small>Ubicación de origen</small><strong>{actaModalNov.origen}</strong></div>
              <div className="info"><small>Novedad reportada en recepción</small><strong>{actaModalNov.observacion}</strong></div>
              <div className="info"><small>Dictamen técnico oficial</small><strong style={{ color: "var(--primary)" }}>{actaModalNov.resolucion?.dictamen}</strong></div>
              <div className="info"><small>Funcionario técnico responsable</small><strong>{actaModalNov.resolucion?.tecnico}</strong></div>
              <div className="info"><small>Fecha y hora de resolución</small><strong>{actaModalNov.resolucion?.fecha}</strong></div>
              <div className="info"><small>Detalle / Justificación técnica</small><span>{actaModalNov.resolucion?.nota}</span></div>
            </div>

            <div className="list-footer modal-footer">
              <button
                className="secondary"
                type="button"
                onClick={() => setActaModalNov(null)}
              >
                Cerrar acta
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function TraspasosBajas() {
  const canOperate = useInventoryPermission("operar");
  const [tab, setTab] = useState<"traspasos" | "bajas">("traspasos");
  const [bajaSubTab, setBajaSubTab] = useState<"solicitud" | "historico">("solicitud");
  const [notice, setNotice] = useState("");
  const [avisoCamposObligatorios, setAvisoCamposObligatorios] = useState("");

  // Traspasos State - Formato Oficial GIF-PR-005-FR-008
  const PROFESORES_TRASPASO = [
    "Martha Rodríguez",
    "Andrés Ruiz",
    "Camilo Torres",
    "Laura Gómez",
    "Carlos Méndez",
    "Kevin Rincón",
    "Juan Bustos",
  ];

  interface TraspasoTramite {
    id: string;
    codigo: string;
    entrega: string;
    recibe: string;
    elementos: string[];
    fecha: string;
    estado: "PENDIENTE_DE_FIRMA" | "DOCUMENTO_ADJUNTO" | "APLICADO";
    archivoAdjunto?: string;
  }

  const [traspasosPendientes, setTraspasosPendientes] = useState<TraspasoTramite[]>([
    {
      id: "tr-007",
      codigo: "TR-2026-007",
      entrega: "Martha Rodríguez",
      recibe: "Camilo Torres",
      elementos: ["Computador Dell OptiPlex · UD-20451", "Monitor LED 24 pulgadas · UD-20452"],
      fecha: "2026/11/06",
      estado: "PENDIENTE_DE_FIRMA",
    },
  ]);
  const [traspasoSeleccionadoId, setTraspasoSeleccionadoId] = useState<string>("tr-007");

  const traspasoActual = traspasosPendientes.find((t) => t.id === traspasoSeleccionadoId) ?? traspasosPendientes[0];

  const adjuntarDocumentoTraspaso = (nombreArchivo: string) => {
    if (!traspasoActual) return;
    setTraspasosPendientes((prev) =>
      prev.map((t) =>
        t.id === traspasoActual.id
          ? { ...t, archivoAdjunto: nombreArchivo, estado: "DOCUMENTO_ADJUNTO" }
          : t
      )
    );
    setNotice(`Acta firmada "${nombreArchivo}" adjuntada con éxito al trámite ${traspasoActual.codigo}. Ya puede aplicar el traspaso.`);
  };

  const removerDocumentoTraspaso = () => {
    if (!traspasoActual) return;
    setTraspasosPendientes((prev) =>
      prev.map((t) =>
        t.id === traspasoActual.id
          ? { ...t, archivoAdjunto: undefined, estado: "PENDIENTE_DE_FIRMA" }
          : t
      )
    );
    setConfirmandoTraspaso(false);
  };

  const [elementosTraspaso, setElementosTraspaso] = useState<string[]>(["ud-20451", "ud-20452"]);
  const [fechaTraspaso, setFechaTraspaso] = useState(() => new Date().toISOString().slice(0, 10));

  // Responsable que entrega (el usuario ingresa todos los datos requeridos por el formato Word)
  const [entrega, setEntrega] = useState("Martha Rodríguez");
  const [entregaPersonalizado, setEntregaPersonalizado] = useState("");
  const [entregaIdentificacion, setEntregaIdentificacion] = useState("");
  const [entregaCorreo, setEntregaCorreo] = useState("");
  const [entregaSede, setEntregaSede] = useState("");
  const [entregaCargo, setEntregaCargo] = useState("");

  // Destinatario que recibe (el usuario ingresa todos los datos requeridos por el formato Word)
  const [recibe, setRecibe] = useState("Camilo Torres");
  const [recibePersonalizado, setRecibePersonalizado] = useState("");
  const [recibeIdentificacion, setRecibeIdentificacion] = useState("");
  const [recibeCorreo, setRecibeCorreo] = useState("");
  const [recibeSede, setRecibeSede] = useState("");
  const [recibeCargo, setRecibeCargo] = useState("");

  const [observacionesTraspaso, setObservacionesTraspaso] = useState("");

  const [generandoActa, setGenerandoActa] = useState(false);
  const [confirmandoTraspaso, setConfirmandoTraspaso] = useState(false);
  const [aplicandoTraspaso, setAplicandoTraspaso] = useState(false);

  const elementosDisponiblesTraspaso = [
    {
      id: "ud-20451",
      placaBase: "UD-20451",
      nombreBase: "Computador Dell OptiPlex",
      nombre: "Computador Dell OptiPlex · UD-20451",
      ubicacion: "Sala 101 · Puesto 01",
    },
    {
      id: "ud-20452",
      placaBase: "UD-20452",
      nombreBase: "Monitor LED 24 pulgadas",
      nombre: "Monitor LED 24 pulgadas · UD-20452",
      ubicacion: "Sala 101 · Puesto 02",
    },
    {
      id: "ud-19421",
      placaBase: "UD-19421",
      nombreBase: "Silla ergonómica",
      nombre: "Silla ergonómica · UD-19421",
      ubicacion: "Sala 203 · Puesto docente",
    },
    {
      id: "ud-150294",
      placaBase: "UD-150294",
      nombreBase: "Impresora HP LaserJet",
      nombre: "Impresora HP LaserJet · UD-150294",
      ubicacion: "Bodega principal · Zona de impresión",
    },
  ];

  // Campos de cada bien para la tabla del formato Word (el usuario los digita directamente)
  const [datosBienesTraspaso, setDatosBienesTraspaso] = useState<
    Record<string, { placa: string; descripcionDetallada: string; sede: string; dependencia: string }>
  >({
    "ud-20451": { placa: "UD-20451", descripcionDetallada: "Computador Dell OptiPlex", sede: "", dependencia: "" },
    "ud-20452": { placa: "UD-20452", descripcionDetallada: "Monitor LED 24 pulgadas", sede: "", dependencia: "" },
    "ud-19421": { placa: "UD-19421", descripcionDetallada: "Silla ergonómica", sede: "", dependencia: "" },
    "ud-150294": { placa: "UD-150294", descripcionDetallada: "Impresora HP LaserJet", sede: "", dependencia: "" },
  });

  const actualizarDatoBienTraspaso = (
    id: string,
    campo: "placa" | "descripcionDetallada" | "sede" | "dependencia",
    valor: string
  ) => {
    setDatosBienesTraspaso((prev) => ({
      ...prev,
      [id]: {
        ...(prev[id] ?? { placa: "", descripcionDetallada: "", sede: "", dependencia: "" }),
        [campo]: valor,
      },
    }));
  };

  const toggleTraspaso = (id: string) => setElementosTraspaso((curr) => curr.includes(id) ? curr.filter((x) => x !== id) : [...curr, id]);
  const datosObligatoriosTraspasoCompletos = Boolean(
    (entrega === "Personalizado / Otro" ? entregaPersonalizado.trim() : entrega) &&
    entregaIdentificacion.trim() && entregaSede.trim() && entregaCargo.trim() &&
    (recibe === "Personalizado / Otro" ? recibePersonalizado.trim() : recibe) &&
    recibeIdentificacion.trim() && recibeSede.trim() && recibeCargo.trim() &&
    elementosTraspaso.length &&
    elementosTraspaso.every((id) => {
      const datos = datosBienesTraspaso[id];
      return datos?.placa.trim() && datos?.descripcionDetallada.trim() && datos?.sede.trim() && datos?.dependencia.trim();
    })
  );

  const generarActa = async () => {
    if (generandoActa) return;
    const avisarCamposObligatorios = (mensaje: string) => {
      setAvisoCamposObligatorios(mensaje);
      setNotice(mensaje);
    };
    const entregaNombreFinal = entrega === "Personalizado / Otro" ? entregaPersonalizado.trim() : entrega;
    const recibeNombreFinal = recibe === "Personalizado / Otro" ? recibePersonalizado.trim() : recibe;
    if (!entregaNombreFinal || !recibeNombreFinal) {
      avisarCamposObligatorios("Faltan datos obligatorios: diligencie los nombres del responsable que entrega y de quien recibe.");
      return;
    }
    const seleccionados = elementosDisponiblesTraspaso.filter((elemento) => elementosTraspaso.includes(elemento.id));
    if (!seleccionados.length) {
      avisarCamposObligatorios("Faltan datos obligatorios: seleccione al menos un bien para el traslado.");
      return;
    }
    if (!datosObligatoriosTraspasoCompletos) {
      avisarCamposObligatorios("Faltan datos obligatorios: complete todos los campos marcados con * antes de generar la solicitud de traslado.");
      return;
    }
    const nuevoTraspaso = { codigo: "TR-2026-008", entrega: entregaNombreFinal, recibe: recibeNombreFinal, cantidad: seleccionados.length };
    setGenerandoActa(true);
    setAvisoCamposObligatorios("");
    try {
      await descargarActaTraspasoWord({
        codigo: nuevoTraspaso.codigo,
        fecha: fechaTraspaso.replace(/-/g, "/"),
        entrega: entregaNombreFinal,
        entregaIdentificacion,
        entregaCorreo,
        entregaSede,
        entregaCargo,
        recibe: recibeNombreFinal,
        recibeIdentificacion,
        recibeCorreo,
        recibeSede,
        recibeCargo,
        observaciones: observacionesTraspaso,
        elementos: seleccionados.map((item) => {
          const datosUsuario = datosBienesTraspaso[item.id];
          return {
            nombre: item.nombre,
            placa: datosUsuario?.placa ?? item.placaBase,
            descripcionDetallada: datosUsuario?.descripcionDetallada ?? item.nombreBase,
            sede: datosUsuario?.sede ?? "",
            dependencia: datosUsuario?.dependencia ?? "",
            ubicacion: item.ubicacion,
          };
        }),
      });
      const nuevoTramite: TraspasoTramite = {
        id: `tr-${nuevoTraspaso.codigo.toLowerCase()}-${traspasosPendientes.length + 1}`,
        codigo: nuevoTraspaso.codigo,
        entrega: entregaNombreFinal,
        recibe: recibeNombreFinal,
        elementos: seleccionados.map((item) => {
          const datosUsuario = datosBienesTraspaso[item.id];
          return `${datosUsuario?.placa || item.placaBase} · ${datosUsuario?.descripcionDetallada || item.nombreBase}`;
        }),
        fecha: fechaTraspaso.replace(/-/g, "/"),
        estado: "PENDIENTE_DE_FIRMA",
      };
      setTraspasosPendientes((prev) => [nuevoTramite, ...prev]);
      setTraspasoSeleccionadoId(nuevoTramite.id);
      setConfirmandoTraspaso(false);
      setNotice(`Solicitud de traslado ${nuevoTraspaso.codigo} creada y pendiente de firma. Se descargó el documento Word para ${seleccionados.length === 1 ? '1 elemento' : `${seleccionados.length} elementos`}.`);
    } catch {
      setNotice("No fue posible generar el acta Word oficial. Intente nuevamente.");
    } finally {
      setGenerandoActa(false);
    }
  };

  const ejecutarTraspasoCompleto = async () => {
    if (aplicandoTraspaso || !traspasoActual) return;
    setAplicandoTraspaso(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 350));
      setTraspasosPendientes((prev) =>
        prev.map((t) =>
          t.id === traspasoActual.id
            ? { ...t, estado: "APLICADO" }
            : t
        )
      );
      setNotice(`Traspaso ${traspasoActual.codigo} aplicado correctamente. La responsabilidad fue transferida formalmente a ${traspasoActual.recibe}.`);
      setConfirmandoTraspaso(false);
    } finally {
      setAplicandoTraspaso(false);
    }
  };

  // Bajas State
  const [elementosBajaDisponibles, setElementosBajaDisponibles] = useState([
    { id: "ud-150294", nombre: "Impresora HP LaserJet Pro", placa: "UD-150294", ubicacion: "Bodega principal · Zona de impresión", responsable: "Sin asignar", estadoOperativo: "FUERA_DE_SERVICIO" },
    { id: "ud-18890", nombre: "Mesa de trabajo laboratorio dañada", placa: "UD-18890", ubicacion: "Sala 203 · Lateral norte", responsable: "Andrés Ruiz", estadoOperativo: "NO_REPARABLE" },
    { id: "ud-beam-03", nombre: "Video beam Epson lámpara fundida", placa: undefined, ubicacion: "Bodega principal · Gabinete técnico", responsable: "Sin asignar", estadoOperativo: "DAÑADO" },
  ]);

  const [elementosSeleccionadosBaja, setElementosSeleccionadosBaja] = useState<string[]>(["ud-150294"]);
  const [motivoBaja, setMotivoBaja] = useState<"Daño irreparable" | "Obsolescencia técnica" | "Pérdida o hurto" | "Otro">("Daño irreparable");
  const [observacionBaja, setObservacionBaja] = useState("Tarjeta lógica quemada y fusor desgastado. Costo de reparación supera el 75% del valor comercial.");
  const [bajaEstadoTramite, setBajaEstadoTramite] = useState<"BORRADOR" | "SOLICITADA" | "PENDIENTE_DE_EVIDENCIA" | "AUTORIZADA" | "APLICADA">("BORRADOR");
  const [archivoEvidenciaBaja, setArchivoEvidenciaBaja] = useState<string>();
  const [radicadoBajaActual, setRadicadoBajaActual] = useState("BAJA-2026-004");

  const [historicoBajas, setHistoricoBajas] = useState<RegistroBajaHistorica[]>([
    {
      id: "hist-01",
      codigo: "BAJA-2026-001",
      elementoId: "old-crt-01",
      nombreElemento: "Monitor CRT 17 pulgadas SyncMaster",
      placa: "UD-10492",
      ubicacionPrevia: "Sala 102 · Depósito",
      responsablePrevio: "Camilo Torres",
      motivo: "Obsolescencia técnica",
      observacion: "Tecnología CRT obsoleta e ineficiente energéticamente.",
      evidenciaNombre: "concepto-tecnico-crt-2026.pdf",
      fechaBaja: "14 oct. 2026",
      autorizadoPor: "Comité de Activos Fijos",
      estado: "APLICADA",
    },
    {
      id: "hist-02",
      codigo: "BAJA-2026-002",
      elementoId: "old-sw-02",
      nombreElemento: "Switch FastEthernet 24 puertos Catalyst 2950",
      placa: "UD-08912",
      ubicacionPrevia: "Rack Comunicaciones Sabio Caldas",
      responsablePrevio: "Andrés Ruiz",
      motivo: "Daño irreparable",
      observacion: "Puertos 1-16 quemados tras sobretensión eléctrica.",
      evidenciaNombre: "informe-siniestro-redes.pdf",
      fechaBaja: "18 oct. 2026",
      autorizadoPor: "Comité de Activos Fijos",
      estado: "APLICADA",
    },
  ]);

  const [generandoFormatoBaja, setGenerandoFormatoBaja] = useState(false);
  const [confirmandoBaja, setConfirmandoBaja] = useState(false);
  const [aplicandoBaja, setAplicandoBaja] = useState(false);

  const toggleBaja = (id: string) => {
    setElementosSeleccionadosBaja((curr) => curr.includes(id) ? curr.filter((x) => x !== id) : [...curr, id]);
  };

  const generarFormatoBaja = async () => {
    if (generandoFormatoBaja) return;
    const seleccionados = elementosBajaDisponibles.filter((el) => elementosSeleccionadosBaja.includes(el.id));
    if (!seleccionados.length) return;
    setGenerandoFormatoBaja(true);
    try {
      await descargarFormatoBajaWord({
        codigo: radicadoBajaActual,
        solicitante: "Administrador de inventarios",
        motivo: motivoBaja,
        observaciones: observacionBaja,
        elementos: seleccionados.map((x) => ({
          id: x.id,
          nombre: x.nombre,
          placa: x.placa,
          ubicacion: x.ubicacion,
          estadoOperativo: x.estadoOperativo,
        })),
      });
      setBajaEstadoTramite("PENDIENTE_DE_EVIDENCIA");
      setNotice(`Formato institucional Word generado y descargado para ${radicadoBajaActual}. Estado: PENDIENTE DE EVIDENCIA.`);
    } catch {
      setNotice("Error al generar el formato institucional de baja.");
    } finally {
      setGenerandoFormatoBaja(false);
    }
  };

  const adjuntarEvidenciaBaja = (nombreArchivo: string) => {
    setArchivoEvidenciaBaja(nombreArchivo);
    setBajaEstadoTramite("AUTORIZADA");
    setNotice(`Evidencia "${nombreArchivo}" adjuntada. Trámite ${radicadoBajaActual} AUTORIZADO para aplicación definitiva.`);
  };

  const ejecutarBajaDefinitiva = async () => {
    if (aplicandoBaja) return;
    setAplicandoBaja(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 300));
      const elementosRetirados = elementosBajaDisponibles.filter((el) => elementosSeleccionadosBaja.includes(el.id));
      const nuevosRegistros: RegistroBajaHistorica[] = elementosRetirados.map((el, idx) => ({
        id: `hist-${Date.now()}-${idx}`,
        codigo: radicadoBajaActual,
        elementoId: el.id,
        nombreElemento: el.nombre,
        placa: el.placa,
        ubicacionPrevia: el.ubicacion,
        responsablePrevio: el.responsable,
        motivo: motivoBaja,
        observacion: observacionBaja,
        evidenciaNombre: archivoEvidenciaBaja ?? "formato-firmado.pdf",
        fechaBaja: new Date().toLocaleDateString("es-CO", { day: "2-digit", month: "short", year: "numeric" }),
        autorizadoPor: "Administrador (Cosmos)",
        estado: "APLICADA",
      }));

      setHistoricoBajas((curr) => [...nuevosRegistros, ...curr]);
      setElementosBajaDisponibles((curr) => curr.filter((el) => !elementosSeleccionadosBaja.includes(el.id)));
      setElementosSeleccionadosBaja([]);
      setBajaEstadoTramite("APLICADA");
      setRadicadoBajaActual(`BAJA-2026-00${historicoBajas.length + 3}`);
      setConfirmandoBaja(false);
      const resumenBaja = elementosRetirados.length === 1
        ? '1 elemento fue retirado del inventario activo y quedó registrado en el inventario histórico.'
        : `${elementosRetirados.length} elementos fueron retirados del inventario activo y quedaron registrados en el inventario histórico.`;
      setNotice(`Baja ${radicadoBajaActual} aplicada correctamente. ${resumenBaja}`);
    } finally {
      setAplicandoBaja(false);
    }
  };

  return (
    <>
      <Heading eyebrow="OPERACIONES DE RESPONSABILIDAD Y SALIDA" title="Traspasos y bajas" text="Cada flujo comunica el atributo que cambia y conserva permanentemente la historia institucional." />
      <div className="tabs">
        <button className={tab === "traspasos" ? "tab-active" : ""} onClick={() => setTab("traspasos")}>Traspasos de responsabilidad</button>
        <button className={tab === "bajas" ? "tab-active" : ""} onClick={() => setTab("bajas")}>Bajas institucionales</button>
      </div>

      {notice && <p className="notice" role="status">{notice}</p>}

      {tab === "traspasos" ? (
        <section className="operations-grid">
          <article className="card" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <h2 style={{ margin: 0 }}>Nuevo traspaso de responsabilidad</h2>

            {/* FECHA DE SOLICITUD */}
            <label className="field-label" style={{ margin: 0 }}>
              Fecha de solicitud
              <input
                type="date"
                disabled={!canOperate}
                value={fechaTraspaso}
                onChange={(e) => setFechaTraspaso(e.target.value)}
                style={{ width: "100%", padding: "7px 10px", borderRadius: 4, border: "1px solid var(--border-default, #ced4da)" }}
              />
            </label>

            {/* RESPONSABLE DEL BIEN (quien entrega) */}
            <div
              style={{
                padding: 12,
                borderRadius: 6,
                border: "1px solid var(--border-default, #e9ecef)",
                background: "var(--surface-subtle, #f8f9fa)",
              }}
            >
              <div className="section-split-header" style={{ marginBottom: 8 }}>
                <strong style={{ fontSize: "0.85rem", textTransform: "uppercase", letterSpacing: "0.5px" }}>
                  Responsable del bien (quien entrega)
                </strong>
                <span style={{ fontSize: "0.75rem", color: "var(--foreground-muted, #6c757d)" }}>Funcionario actual</span>
              </div>
              <label className="field-label" style={{ marginTop: 0 }}>
                Nombres y apellidos *
                <select
                  disabled={!canOperate}
                  required
                  value={entrega}
                  onChange={(event) => setEntrega(event.target.value)}
                  style={{ width: "100%" }}
                >
                  {PROFESORES_TRASPASO.map((nombre) => (
                    <option key={nombre} value={nombre}>{nombre}</option>
                  ))}
                  <option value="Personalizado / Otro">Personalizado / Otro...</option>
                </select>
                {entrega === "Personalizado / Otro" && (
                  <input
                    type="text"
                    disabled={!canOperate}
                    required
                    placeholder="Escriba el nombre y apellido completo..."
                    value={entregaPersonalizado}
                    onChange={(e) => setEntregaPersonalizado(e.target.value)}
                    style={{ width: "100%", marginTop: 6, padding: "5px 8px", fontSize: "0.85rem" }}
                  />
                )}
              </label>
              <div className="compact-form-grid">
                <label style={{ fontSize: "0.8rem", fontWeight: 600 }}>
                  Identificación (C.C.) *
                  <input
                    type="text"
                    disabled={!canOperate}
                    required
                    value={entregaIdentificacion}
                    onChange={(e) => setEntregaIdentificacion(e.target.value)}
                    placeholder="Digite la identificación..."
                    style={{ width: "100%", marginTop: 4, padding: "5px 8px", fontSize: "0.8rem" }}
                  />
                </label>
                <label style={{ fontSize: "0.8rem", fontWeight: 600 }}>
                  Correo electrónico:
                  <input
                    type="email"
                    disabled={!canOperate}
                    value={entregaCorreo}
                    onChange={(e) => setEntregaCorreo(e.target.value)}
                    placeholder="Digite el correo electrónico..."
                    style={{ width: "100%", marginTop: 4, padding: "5px 8px", fontSize: "0.8rem" }}
                  />
                </label>
                <label style={{ fontSize: "0.8rem", fontWeight: 600 }}>
                  Sede *
                  <input
                    type="text"
                    disabled={!canOperate}
                    required
                    value={entregaSede}
                    onChange={(e) => setEntregaSede(e.target.value)}
                    placeholder="Digite la sede..."
                    style={{ width: "100%", marginTop: 4, padding: "5px 8px", fontSize: "0.8rem" }}
                  />
                </label>
                <label style={{ fontSize: "0.8rem", fontWeight: 600 }}>
                  Cargo *
                  <input
                    type="text"
                    disabled={!canOperate}
                    required
                    value={entregaCargo}
                    onChange={(e) => setEntregaCargo(e.target.value)}
                    placeholder="Digite el cargo..."
                    style={{ width: "100%", marginTop: 4, padding: "5px 8px", fontSize: "0.8rem" }}
                  />
                </label>
              </div>
            </div>

            {/* DESTINATARIO DEL BIEN (quien recibe) */}
            <div
              style={{
                padding: 12,
                borderRadius: 6,
                border: "1px solid var(--border-default, #e9ecef)",
                background: "var(--surface-subtle, #f8f9fa)",
              }}
            >
              <div className="section-split-header" style={{ marginBottom: 8 }}>
                <strong style={{ fontSize: "0.85rem", textTransform: "uppercase", letterSpacing: "0.5px" }}>
                  Destinatario del bien (quien recibe)
                </strong>
                <span style={{ fontSize: "0.75rem", color: "var(--foreground-muted, #6c757d)" }}>Nuevo responsable</span>
              </div>
              <label className="field-label" style={{ marginTop: 0 }}>
                Nombres y apellidos *
                <select
                  disabled={!canOperate}
                  required
                  value={recibe}
                  onChange={(event) => setRecibe(event.target.value)}
                  style={{ width: "100%" }}
                >
                  {PROFESORES_TRASPASO.map((nombre) => (
                    <option key={nombre} value={nombre}>{nombre}</option>
                  ))}
                  <option value="Personalizado / Otro">Personalizado / Otro...</option>
                </select>
                {recibe === "Personalizado / Otro" && (
                  <input
                    type="text"
                    disabled={!canOperate}
                    required
                    placeholder="Escriba el nombre y apellido completo..."
                    value={recibePersonalizado}
                    onChange={(e) => setRecibePersonalizado(e.target.value)}
                    style={{ width: "100%", marginTop: 6, padding: "5px 8px", fontSize: "0.85rem" }}
                  />
                )}
              </label>
              <div className="compact-form-grid">
                <label style={{ fontSize: "0.8rem", fontWeight: 600 }}>
                  Identificación (C.C.) *
                  <input
                    type="text"
                    disabled={!canOperate}
                    required
                    value={recibeIdentificacion}
                    onChange={(e) => setRecibeIdentificacion(e.target.value)}
                    placeholder="Digite la identificación..."
                    style={{ width: "100%", marginTop: 4, padding: "5px 8px", fontSize: "0.8rem" }}
                  />
                </label>
                <label style={{ fontSize: "0.8rem", fontWeight: 600 }}>
                  Correo electrónico:
                  <input
                    type="email"
                    disabled={!canOperate}
                    value={recibeCorreo}
                    onChange={(e) => setRecibeCorreo(e.target.value)}
                    placeholder="Digite el correo electrónico..."
                    style={{ width: "100%", marginTop: 4, padding: "5px 8px", fontSize: "0.8rem" }}
                  />
                </label>
                <label style={{ fontSize: "0.8rem", fontWeight: 600 }}>
                  Sede *
                  <input
                    type="text"
                    disabled={!canOperate}
                    required
                    value={recibeSede}
                    onChange={(e) => setRecibeSede(e.target.value)}
                    placeholder="Digite la sede..."
                    style={{ width: "100%", marginTop: 4, padding: "5px 8px", fontSize: "0.8rem" }}
                  />
                </label>
                <label style={{ fontSize: "0.8rem", fontWeight: 600 }}>
                  Cargo *
                  <input
                    type="text"
                    disabled={!canOperate}
                    required
                    value={recibeCargo}
                    onChange={(e) => setRecibeCargo(e.target.value)}
                    placeholder="Digite el cargo..."
                    style={{ width: "100%", marginTop: 4, padding: "5px 8px", fontSize: "0.8rem" }}
                  />
                </label>
              </div>
            </div>

            {/* TABLA INFERIOR: Elementos a transferir */}
            <div>
              <div className="section-split-header" style={{ marginBottom: 6 }}>
                <strong style={{ fontSize: "0.9rem" }}>Elementos a transferir ({elementosTraspaso.length} {elementosTraspaso.length === 1 ? 'seleccionado' : 'seleccionados'})</strong>
                <span style={{ fontSize: "0.75rem", color: "var(--foreground-muted, #6c757d)" }}>Tabla inferior del formato Word</span>
              </div>
              <div className="selection-list" style={{ margin: "6px 0 10px" }}>
                {elementosDisponiblesTraspaso.map((elemento) => {
                  const isChecked = elementosTraspaso.includes(elemento.id);
                  const datosBien = datosBienesTraspaso[elemento.id] ?? {
                    placa: elemento.placaBase,
                    descripcionDetallada: elemento.nombreBase,
                    sede: "",
                    dependencia: "",
                  };
                  return (
                    <div
                      key={elemento.id}
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: 8,
                        padding: 10,
                        borderRadius: 6,
                        border: isChecked ? "1px solid var(--accent-blue, #228be6)" : "1px solid var(--border-default, #dee2e6)",
                        background: isChecked ? "var(--accent-blue-subtle, #f0f7ff)" : "transparent",
                      }}
                    >
                      <label style={{ display: "flex", alignItems: "flex-start", gap: 10, cursor: canOperate ? "pointer" : "default" }}>
                        <input
                          type="checkbox"
                          disabled={!canOperate}
                          checked={isChecked}
                          onChange={() => toggleTraspaso(elemento.id)}
                          style={{ marginTop: 3 }}
                        />
                        <span style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                          <span style={{ fontWeight: 700, fontSize: "0.9rem" }}>{elemento.nombre}</span>
                          <small className="muted" style={{ fontSize: "0.8rem" }}>
                            {elemento.ubicacion} <em style={{ opacity: 0.75 }}>(Ubicación actual)</em>
                          </small>
                        </span>
                      </label>

                      {isChecked && (
                        <div
                          className="compact-form-grid"
                          style={{
                            paddingTop: 8,
                            borderTop: "1px dashed var(--border-default, #ced4da)",
                          }}
                        >
                          <label style={{ fontSize: "0.78rem", fontWeight: 600 }}>
                            Placa (formato Word) *
                            <input
                              type="text"
                              disabled={!canOperate}
                              required
                              value={datosBien.placa}
                              onChange={(e) => actualizarDatoBienTraspaso(elemento.id, "placa", e.target.value)}
                              placeholder="Digite la placa..."
                              style={{ width: "100%", marginTop: 3, padding: "4px 7px", fontSize: "0.8rem" }}
                            />
                          </label>
                          <label style={{ fontSize: "0.78rem", fontWeight: 600 }}>
                            Descripción detallada del bien *
                            <input
                              type="text"
                              disabled={!canOperate}
                              required
                              value={datosBien.descripcionDetallada}
                              onChange={(e) => actualizarDatoBienTraspaso(elemento.id, "descripcionDetallada", e.target.value)}
                              placeholder="Digite la descripción detallada del bien..."
                              style={{ width: "100%", marginTop: 3, padding: "4px 7px", fontSize: "0.8rem" }}
                            />
                          </label>
                          <label style={{ fontSize: "0.78rem", fontWeight: 600 }}>
                            Sede (tabla inferior) *
                            <input
                              type="text"
                              disabled={!canOperate}
                              required
                              value={datosBien.sede}
                              onChange={(e) => actualizarDatoBienTraspaso(elemento.id, "sede", e.target.value)}
                              placeholder="Digite la sede del bien..."
                              style={{ width: "100%", marginTop: 3, padding: "4px 7px", fontSize: "0.8rem" }}
                            />
                          </label>
                          <label style={{ fontSize: "0.78rem", fontWeight: 600 }}>
                            Dependencia (tabla inferior) *
                            <input
                              type="text"
                              disabled={!canOperate}
                              required
                              value={datosBien.dependencia}
                              onChange={(e) => actualizarDatoBienTraspaso(elemento.id, "dependencia", e.target.value)}
                              placeholder="Digite la dependencia del bien..."
                              style={{ width: "100%", marginTop: 3, padding: "4px 7px", fontSize: "0.8rem" }}
                            />
                          </label>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* OBSERVACIONES */}
            <label className="field-label" style={{ margin: 0 }}>
              Observaciones institucionales
              <textarea
                rows={3}
                disabled={!canOperate}
                value={observacionesTraspaso}
                onChange={(e) => setObservacionesTraspaso(e.target.value)}
                placeholder="Indique las observaciones institucionales del traslado de bienes..."
                style={{ width: "100%", padding: "8px 10px", borderRadius: 4, border: "1px solid var(--border-default, #ced4da)", marginTop: 6 }}
              />
            </label>

            <button
              className="primary"
              disabled={!canOperate || generandoActa}
              onClick={generarActa}
              style={{ marginTop: 4 }}
            >
              {generandoActa ? "Generando formato Word oficial…" : "Generar y descargar solicitud de traslado Word (GIF-PR-005-FR-008)"}
            </button>
            {avisoCamposObligatorios && <p className="helper" role="alert" style={{ margin: "0", color: "#9f1239" }}>{avisoCamposObligatorios}</p>}
          </article>

          <article className="card">
            <h2>Legalizar traspaso pendiente</h2>

            {traspasosPendientes.length > 1 && (
              <div style={{ margin: "4px 0 8px" }}>
                <label style={{ fontSize: "0.8rem", fontWeight: 600, display: "block", marginBottom: 4 }}>
                  Seleccionar trámite:
                </label>
                <select
                  value={traspasoActual?.id}
                  onChange={(e) => {
                    setTraspasoSeleccionadoId(e.target.value);
                    setConfirmandoTraspaso(false);
                  }}
                  style={{ width: "100%", padding: "6px 8px", fontSize: "0.85rem" }}
                >
                  {traspasosPendientes.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.codigo} · {t.entrega} ➔ {t.recibe} ({t.estado === "APLICADO" ? "APLICADO" : t.archivoAdjunto ? "ACTA ADJUNTA" : "PENDIENTE"})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="transfer" style={{ margin: "10px 0" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <strong>{traspasoActual?.codigo}</strong>
                <Badge
                  value={
                    traspasoActual?.estado === "APLICADO"
                      ? "APLICADO"
                      : traspasoActual?.archivoAdjunto
                      ? "LISTO PARA APLICAR"
                      : "PENDIENTE DE FIRMA"
                  }
                />
              </div>
              <span><strong>Entrega:</strong> {traspasoActual?.entrega}</span>
              <span><strong>Recibe:</strong> {traspasoActual?.recibe}</span>
              <small style={{ color: "var(--foreground-muted, #6c757d)", marginTop: 2 }}>
                <strong>Bienes a trasladar:</strong> {traspasoActual?.elementos.join(", ")}
              </small>
            </div>

            {traspasoActual?.estado === "APLICADO" ? (
              <div
                style={{
                  padding: 12,
                  borderRadius: 6,
                  background: "var(--accent-green-subtle, #effcf3)",
                  border: "1px solid #b6e4c6",
                  color: "#176b36",
                  marginTop: 8,
                }}
              >
                <strong style={{ display: "block", fontSize: "0.9rem" }}>✓ Traspaso legalizado y aplicado</strong>
                <p style={{ margin: "4px 0 0", fontSize: "0.82rem" }}>
                  La custodia y responsabilidad institucional sobre los bienes fueron transferidas formalmente a <strong>{traspasoActual.recibe}</strong>.
                </p>
                {traspasoActual.archivoAdjunto && (
                  <small style={{ display: "block", marginTop: 6, opacity: 0.85 }}>
                    Documento soporte legal: {traspasoActual.archivoAdjunto}
                  </small>
                )}
              </div>
            ) : (
              <>
                <p className="helper" style={{ margin: "0 0 10px" }}>
                  La responsabilidad actual se mantiene hasta adjuntar el documento firmado. Al confirmar, el cambio se realizará para todos los bienes seleccionados.
                </p>

                {traspasoActual?.archivoAdjunto ? (
                  <div className="attached-file-row">
                    <div className="attached-file-info">
                      <span style={{ fontSize: "1.2rem" }}>📄</span>
                      <div>
                        <strong style={{ fontSize: "0.85rem", display: "block" }}>{traspasoActual.archivoAdjunto}</strong>
                        <small style={{ color: "#176b36", fontSize: "0.75rem" }}>Acta firmada adjunta y verificada</small>
                      </div>
                    </div>
                    <div className="attached-file-actions">
                      <label
                        className="mini"
                        style={{ cursor: "pointer", display: "inline-block", margin: 0 }}
                        title="Cambiar archivo adjunto"
                      >
                        Cambiar
                        <input
                          type="file"
                          hidden
                          accept=".pdf,.doc,.docx,.png,.jpg,.jpeg"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) adjuntarDocumentoTraspaso(file.name);
                          }}
                        />
                      </label>
                      <button
                        type="button"
                        className="mini"
                        onClick={removerDocumentoTraspaso}
                        style={{ color: "var(--primary, #a51022)" }}
                      >
                        Quitar
                      </button>
                    </div>
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: 6, marginBottom: 10 }}>
                    <label
                      className="upload"
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: 8,
                        padding: "12px 14px",
                        cursor: "pointer",
                        textAlign: "center",
                      }}
                    >
                      <span>📁 Adjuntar acta firmada (PDF / DOCX)</span>
                      <input
                        type="file"
                        hidden
                        accept=".pdf,.doc,.docx,.png,.jpg,.jpeg"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) adjuntarDocumentoTraspaso(file.name);
                        }}
                      />
                    </label>
                    <button
                      type="button"
                      className="mini"
                      style={{ alignSelf: "center", color: "var(--foreground-muted, #6c757d)" }}
                      onClick={() => adjuntarDocumentoTraspaso(`acta-firmada-${traspasoActual?.codigo.toLowerCase() || "tr-2026-007"}.pdf`)}
                    >
                      O adjuntar acta de muestra (prueba)
                    </button>
                  </div>
                )}

                {confirmandoTraspaso ? (
                  <div
                    className="confirmation-box"
                    style={{
                      marginTop: 10,
                      padding: 12,
                      background: "var(--surface-sunken, #f8f9fa)",
                      border: "1px solid var(--accent-blue, #228be6)",
                      borderRadius: 6,
                    }}
                  >
                    <strong style={{ display: "block", marginBottom: 6 }}>¿Confirmar el traspaso firmado?</strong>
                    <p className="helper" style={{ margin: "0 0 10px" }}>
                      La responsabilidad de los bienes seleccionados se transferirá formalmente a <strong>{traspasoActual?.recibe}</strong>. El traspaso se aplica completo y no puede deshacerse desde esta pantalla.
                    </p>
                    <div className="action-row">
                      <button
                        className="primary"
                        type="button"
                        disabled={aplicandoTraspaso}
                        onClick={ejecutarTraspasoCompleto}
                      >
                        {aplicandoTraspaso ? "Confirmando…" : "Confirmar traspaso"}
                      </button>
                      <button
                        className="secondary"
                        type="button"
                        disabled={aplicandoTraspaso}
                        onClick={() => setConfirmandoTraspaso(false)}
                      >
                        Cancelar
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    className="secondary"
                    type="button"
                    disabled={!traspasoActual?.archivoAdjunto || aplicandoTraspaso}
                    onClick={() => setConfirmandoTraspaso(true)}
                    style={{ width: "100%", marginTop: 4 }}
                  >
                    Aplicar traspaso completo
                  </button>
                )}
              </>
            )}
          </article>
        </section>
      ) : (
        <>
          <div className="scope-tabs" style={{ marginBottom: 16 }}>
            <button className={bajaSubTab === "solicitud" ? "scope-active" : ""} onClick={() => setBajaSubTab("solicitud")}>
              1. Solicitar y tramitar baja
            </button>
            <button className={bajaSubTab === "historico" ? "scope-active" : ""} onClick={() => setBajaSubTab("historico")}>
              2. Inventario histórico ({historicoBajas.length} desincorporados)
            </button>
          </div>

          {bajaSubTab === "solicitud" ? (
            <section className="operations-grid">
              <article className="card">
                <h2>1. Solicitud de baja institucional · {radicadoBajaActual}</h2>
                <p className="muted">Seleccione elementos con datos disponibles y justifique el motivo de retiro.</p>
                <p className="field-label">Activos candidatos a baja</p>
                <div className="selection-list">
                  {elementosBajaDisponibles.map((el) => (
                    <label key={el.id}>
                      <input type="checkbox" disabled={!canOperate} checked={elementosSeleccionadosBaja.includes(el.id)} onChange={() => toggleBaja(el.id)} />
                      <span>
                        <strong>{el.nombre} {el.placa ? `· ${el.placa}` : "· Sin placa"}</strong>
                        <small>{el.ubicacion} · Estado: {el.estadoOperativo.replaceAll("_", " ")}</small>
                      </span>
                    </label>
                  ))}
                  {!elementosBajaDisponibles.length && <p className="state compact">No hay elementos pendientes para trámite de baja.</p>}
                </div>

                <label className="field-label">
                  Motivo institucional de la baja
                  <select disabled={!canOperate} value={motivoBaja} onChange={(e) => setMotivoBaja(e.target.value as typeof motivoBaja)}>
                    <option value="Daño irreparable">Daño irreparable</option>
                    <option value="Obsolescencia técnica">Obsolescencia técnica</option>
                    <option value="Pérdida o hurto">Pérdida o hurto</option>
                    <option value="Otro">Otro concepto técnico</option>
                  </select>
                </label>

                <label className="field-label">
                  Concepto técnico y justificación obligatoria
                  <textarea disabled={!canOperate} rows={3} value={observacionBaja} onChange={(e) => setObservacionBaja(e.target.value)} placeholder="Describa el diagnóstico, número de informe técnico o acta de siniestro..." />
                </label>

                <button className="primary" disabled={!canOperate || !elementosSeleccionadosBaja.length || !observacionBaja.trim() || generandoFormatoBaja} onClick={generarFormatoBaja}>
                  {generandoFormatoBaja ? "Generando formato Word…" : "Generar y descargar formato de baja (Word)"}
                </button>
                <p className="helper">Generar el formato prepara la solicitud. La baja solo se aplicará cuando esté autorizada y tenga la evidencia requerida.</p>
              </article>

              <article className="card">
                <h2>2. Evidencia y autorización requerida</h2>
                <p className="muted">La baja definitiva exige evidencia técnica antes de mover el activo al histórico.</p>

                <div className="transfer" style={{ flexDirection: "column", alignItems: "flex-start", gap: 6 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", width: "100%", alignItems: "center" }}>
                    <strong>{radicadoBajaActual}</strong>
                    <Badge value={bajaEstadoTramite === "BORRADOR" ? "SOLICITADA" : bajaEstadoTramite} />
                  </div>
                  <span>Motivo: {motivoBaja}</span>
                  <span>Elementos: {elementosSeleccionadosBaja.length} {elementosSeleccionadosBaja.length === 1 ? 'activo seleccionado' : 'activos seleccionados'}</span>
                  {archivoEvidenciaBaja && <small className="helper">Evidencia adjunta: {archivoEvidenciaBaja}</small>}
                </div>

                <label className="upload" style={{ marginTop: 12 }}>
                  {archivoEvidenciaBaja ? `Reemplazar evidencia (${archivoEvidenciaBaja})` : "Adjuntar concepto técnico / evidencia (PDF)"}
                  <input hidden type="file" disabled={!canOperate || aplicandoBaja} onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) adjuntarEvidenciaBaja(f.name);
                  }} />
                </label>

                {confirmandoBaja ? (
                  <div className="confirmation-box" style={{ marginTop: 12, padding: 12, background: "var(--surface-sunken, #f8f9fa)", border: "1px solid var(--accent-amber, #f59f00)", borderRadius: 6 }}>
                    <strong style={{ display: "block", marginBottom: 6 }}>¿Confirmar baja definitiva?</strong>
                    <p className="helper" style={{ margin: "0 0 10px" }}>
                      {elementosSeleccionadosBaja.length === 1 ? 'El elemento seleccionado se retirará' : `Los ${elementosSeleccionadosBaja.length} elementos seleccionados se retirarán`} del inventario activo y quedarán registrados en el inventario histórico. Sus documentos y actas seguirán disponibles.
                    </p>
                    <div className="action-row">
                      <button className="primary" type="button" disabled={aplicandoBaja} onClick={ejecutarBajaDefinitiva}>
                        {aplicandoBaja ? "Aplicando baja…" : "Confirmar baja definitiva"}
                      </button>
                      <button className="secondary" type="button" disabled={aplicandoBaja} onClick={() => setConfirmandoBaja(false)}>
                        Cancelar
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    className="secondary"
                    style={{ marginTop: 10, width: "100%" }}
                    disabled={!canOperate || bajaEstadoTramite !== "AUTORIZADA" || !elementosSeleccionadosBaja.length || aplicandoBaja}
                    onClick={() => setConfirmandoBaja(true)}
                  >
                    Aplicar baja definitiva
                  </button>
                )}

                <p className="helper">
                  Al confirmar la baja, los elementos seleccionados se retirarán del inventario activo y quedarán registrados en el histórico. Sus hojas de vida y documentos seguirán disponibles.
                </p>
              </article>
            </section>
          ) : (
            <section className="card">
              <div className="list-header">
                <div>
                  <h2>Inventario histórico de bajas</h2>
                  <p className="muted">Elementos retirados del inventario activo. Consulte aquí sus actas, documentos e historial.</p>
                </div>
                <Badge value={`${historicoBajas.length} ACTIVOS EN HISTÓRICO`} />
              </div>

              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Código / Fecha</th>
                      <th>Elemento</th>
                      <th>Placa</th>
                      <th>Última ubicación / Responsable</th>
                      <th>Motivo y justificación</th>
                      <th>Estado</th>
                      <th>Soporte</th>
                    </tr>
                  </thead>
                  <tbody>
                    {historicoBajas.map((b) => (
                      <tr key={b.id}>
                        <td>
                          <strong>{b.codigo}</strong>
                          <small>{b.fechaBaja}</small>
                        </td>
                        <td>
                          <strong>{b.nombreElemento}</strong>
                          <small>ID: {b.elementoId}</small>
                        </td>
                        <td>{b.placa ?? <em>Sin placa</em>}</td>
                        <td>
                          <span>{b.ubicacionPrevia}</span>
                          <small>{b.responsablePrevio}</small>
                        </td>
                        <td>
                          <strong>{b.motivo}</strong>
                          <small>{b.observacion}</small>
                        </td>
                        <td><Badge value={b.estado} /></td>
                        <td>
                          <button
                            type="button"
                            className="text-button"
                            onClick={async () => {
                              await descargarFormatoBajaWord({
                                codigo: b.codigo,
                                fecha: b.fechaBaja,
                                solicitante: b.autorizadoPor,
                                motivo: b.motivo,
                                observaciones: b.observacion,
                                elementos: [{ id: b.elementoId, nombre: b.nombreElemento, placa: b.placa, ubicacion: b.ubicacionPrevia, estadoOperativo: "DADO_DE_BAJA" }],
                              });
                            }}
                          >
                            Descargar acta
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      )}
    </>
  );
}

function Heading({ eyebrow, title, text }: { eyebrow: string; title: string; text: string }) {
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

function Metric({ value, label, detail, color }: { value: string | number; label: string; detail: string; color: string }) {
  return (
    <article className={`metric ${color}`}>
      <strong>{value}</strong>
      <span>{label}</span>
      <small>{detail}</small>
    </article>
  );
}

function Badge({ value }: { value: string }) {
  return <span className={`badge ${value.toLowerCase().replaceAll(" ", "-").replaceAll("_", "-")}`}>{value.replaceAll("_", " ")}</span>;
}
