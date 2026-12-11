"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { GeneracionesIndividualesPanel } from "./GeneracionesIndividualesPanel";
import { conservarGeneracion } from "../utils/generacionesIndividuales";
import { ProcedenciaTecnicaPanel } from "./ProcedenciaTecnicaPanel";
import { MantenimientoAcciones } from "./MantenimientoAcciones";
import { evidenciasParaMantenimiento } from "../utils/mantenimientos";
import { archivosTecnicosApi, type EventoTecnico } from "../api/archivosTecnicosApi";
import { guardarDescarga } from "./FotografiasReales";
import { HistorialTecnicoReal } from "./HistorialTecnicoReal";
import { InventariosApiError } from "../api/inventariosApi";
import { hojasVidaApi, type ElementoSeleccionable, type ExpedienteHojaVida, type GeneracionHojaVida, type MantenimientoHojaVida } from "../api/hojasVidaApi";


const camposTecnicos = [["serie", "Número de serie"], ["marca", "Marca"], ["modelo", "Modelo / referencia"], ["tipoUso", "Tipo de uso"]] as const;
function mensajeError(error: unknown) { if (error instanceof InventariosApiError) { if (/COSMOS_NO_CONFIGURADO|Service Unavailable|\b503\b/i.test(error.message)) return "El servicio de documentos no está disponible en este momento. Intente nuevamente más tarde."; return `${error.message}${error.correlationId ? ` Referencia: ${error.correlationId}.` : ""}`; } return "No fue posible completar la operación."; }
function texto(valor: unknown) { return typeof valor === "string" ? valor : valor == null ? "" : String(valor); }

export function GeneracionHojaVidaPanel() {
  const [elementos, setElementos] = useState<ElementoSeleccionable[]>([]);
  const [elementoId, setElementoId] = useState("");
  const [expediente, setExpediente] = useState<ExpedienteHojaVida | null>(null);
  const [actual, setActual] = useState<Awaited<ReturnType<typeof hojasVidaApi.detalleElemento>> | null>(null);
  const [tecnicos, setTecnicos] = useState<Record<string, string>>({});
  const [mantenimientos, setMantenimientos] = useState<MantenimientoHojaVida[]>([]);
  const [generaciones, setGeneraciones] = useState<Record<string, GeneracionHojaVida[]>>({});
  const registrarGeneracion = useCallback((g: GeneracionHojaVida) => { const id = g.metadatos?.elementoId; if (id) setGeneraciones((prev) => ({ ...prev, [id]: conservarGeneracion(prev[id] ?? [], g) })); }, []);
  const [ocupado, setOcupado] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [mensajeEsError, setMensajeEsError] = useState(false);
  const [mantenimiento, setMantenimiento] = useState({ tipo: "PREVENTIVO", descripcion: "", responsable: "", resultado: "", estado: "FUNCIONANDO" });
  const [eventos, setEventos] = useState<EventoTecnico[]>([]);
  const [evidenciaIds, setEvidenciaIds] = useState<string[]>([]);
  const [revisionHistorial, setRevisionHistorial] = useState(0);
  const registrarRef = useRef(false);
  const evidenciasLibres = evidenciasParaMantenimiento(eventos, mantenimientos);
  const cargaRef = useRef(0);
  const [clavesGeneracion] = useState(() => new Map<string, string>());
  const [buscar, setBuscar] = useState("");
  const [pagina, setPagina] = useState(1);
  const [total, setTotal] = useState(0);
  const [filtroAplicado, setFiltroAplicado] = useState("");

  const cargarExpediente = useCallback(async (id: string) => {
    if (!id) return; const carga = ++cargaRef.current; setOcupado(true); setMensaje(""); setMensajeEsError(false);
    try {
      const [vista, historia, detalle] = await Promise.all([hojasVidaApi.expediente(id), hojasVidaApi.mantenimientos(id), hojasVidaApi.detalleElemento(id)]);
      if (carga !== cargaRef.current) return;
      setExpediente(vista); setMantenimientos(historia); setActual(detalle);
      setTecnicos(Object.fromEntries(camposTecnicos.map(([clave]) => [clave, texto(vista.datosTecnicos[clave])])));
    } catch (error) { if (carga === cargaRef.current) { setExpediente(null); setMensajeEsError(true); setMensaje(mensajeError(error)); } } finally { if (carga === cargaRef.current) setOcupado(false); }
  }, []);

  useEffect(() => { let activo = true; hojasVidaApi.listarElementos(filtroAplicado, pagina).then((r) => { if (activo) { setElementos(r.items); setTotal(r.total); } }).catch((e) => { if (activo) { setMensajeEsError(true); setMensaje(mensajeError(e)); } }); return () => { activo = false; }; }, [filtroAplicado, pagina]);
  const seleccionar = (id: string) => { setElementoId(id); setEventos([]); setEvidenciaIds([]); setExpediente(null); void cargarExpediente(id); };
  const guardarTecnicos = async () => { if (!elementoId) return; setOcupado(true); try { await hojasVidaApi.actualizarDatosTecnicos(elementoId, tecnicos); await cargarExpediente(elementoId); setMensajeEsError(false); setMensaje("Datos técnicos guardados. Los PDF emitidos conservan su instantánea; uno nuevo usará estos valores."); } catch (error) { setMensajeEsError(true); setMensaje(mensajeError(error)); } finally { setOcupado(false); } };
  const registrarMantenimiento = async () => {
    if (!elementoId || ocupado || registrarRef.current || !mantenimiento.descripcion.trim() || !mantenimiento.responsable.trim()) return;
    const disponibles = new Set(evidenciasLibres.map((e) => e.id));
    if (evidenciaIds.some((id) => !disponibles.has(id))) { setMensaje("Actualice las evidencias y vuelva a seleccionar las disponibles."); return; }
    registrarRef.current = true; setOcupado(true);
    try { await hojasVidaApi.crearMantenimiento(elementoId, { tipo: mantenimiento.tipo, descripcion: mantenimiento.descripcion.trim(), responsable: mantenimiento.responsable.trim(), ...(mantenimiento.resultado.trim() ? { resultado: mantenimiento.resultado.trim() } : {}), realizadoEn: new Date().toISOString(), estadoOperativoResultante: mantenimiento.estado, evidenciaIds }); setEvidenciaIds([]); setMantenimiento((a) => ({ ...a, descripcion: "", resultado: "" })); await cargarExpediente(elementoId); setMensaje("Mantenimiento registrado y agregado al expediente. Los PDF anteriores no se modifican."); } catch (error) { setMensaje(`${mensajeError(error)} Si perdió la respuesta, actualice el expediente antes de repetir; la creación no se reintenta automáticamente.`); } finally { registrarRef.current = false; setOcupado(false); }
  };
  return <section className="card document-expediente-panel">
    <div className="list-header"><div><h2>Expediente y generación real de hoja de vida</h2><p className="muted">Lectura, edición técnica, mantenimiento y PDF mediante los contratos del Núcleo.</p></div></div>
    <form className="document-search-form" onSubmit={(e) => { e.preventDefault(); setPagina(1); setFiltroAplicado(buscar.trim()); }}><input aria-label="Buscar elemento del expediente" value={buscar} onChange={(e) => setBuscar(e.target.value)} /><button className="secondary" disabled={ocupado}>Buscar</button></form><div className="expediente-pagination-bar"><p>{total} elementos · Página {pagina} de {Math.max(1, Math.ceil(total / 100))}</p><div className="inline-pagination"><button disabled={ocupado || pagina <= 1} onClick={() => setPagina(pagina - 1)}>Anterior</button><button disabled={ocupado || pagina * 100 >= total} onClick={() => setPagina(pagina + 1)}>Siguiente</button></div></div>
    <label className="field-label">Elemento autorizado<select value={elementoId} disabled={ocupado} onChange={(e) => seleccionar(e.target.value)}><option value="">Seleccione un elemento real…</option>{elementos.map((e) => <option key={e.id} value={e.id}>{e.placa ?? "Sin placa"} · {e.nombre}</option>)}</select></label>
    {expediente && <>
      <p className="helper">Elegible: {expediente.evaluacion.elegible ? "Sí" : `No (${expediente.evaluacion.causas.join(", ")})`} · Fotografía pendiente: {expediente.evaluacion.fotografiaPendiente ? "Sí" : "No"}</p>
      <dl><dt>Ubicación vigente</dt><dd>{actual?.ubicacionActual?.nombre ?? "Sin ubicación asignada"}</dd><dt>Responsable vigente</dt><dd>{actual?.responsableActual?.nombre ?? "Sin responsable asignado"}</dd><dt>Fotografía de la previsualización</dt><dd>{expediente.evaluacion.fotografiaPendiente ? "Pendiente; no impide generar una hoja de vida elegible" : "Referencia disponible"}</dd></dl>
      <HistorialTecnicoReal key={`${elementoId}-${mantenimientos.length}-${revisionHistorial}`} elementoId={elementoId} onEventos={setEventos} />
      <div className="form-grid">{camposTecnicos.map(([clave, etiqueta]) => <label className="field-label" key={clave}>{etiqueta}<input value={tecnicos[clave] ?? ""} onChange={(e) => setTecnicos((a) => ({ ...a, [clave]: e.target.value }))}/></label>)}</div>
      <button type="button" className="secondary" disabled={ocupado} onClick={guardarTecnicos}>Guardar datos técnicos</button>
      <ProcedenciaTecnicaPanel key={elementoId} elementoId={elementoId} datosVigentes={expediente.datosTecnicos} bloqueado={ocupado} />
      <h2 style={{ marginTop: 20 }}>Registrar mantenimiento</h2>
      <div className="form-grid"><label className="field-label">Tipo<select value={mantenimiento.tipo} onChange={(e) => setMantenimiento((a) => ({ ...a, tipo: e.target.value }))}><option>PREVENTIVO</option><option>CORRECTIVO</option><option>DIAGNOSTICO</option></select></label><label className="field-label">Estado resultante<select value={mantenimiento.estado} onChange={(e) => setMantenimiento((a) => ({ ...a, estado: e.target.value }))}><option>FUNCIONANDO</option><option>FUNCIONANDO_CON_NOVEDAD</option><option>DANADO</option><option>EN_MANTENIMIENTO</option><option>NO_VERIFICADO</option><option>NO_REPARABLE</option></select></label><label className="field-label">Responsable<input value={mantenimiento.responsable} onChange={(e) => setMantenimiento((a) => ({ ...a, responsable: e.target.value }))}/></label><label className="field-label">Resultado<input value={mantenimiento.resultado} onChange={(e) => setMantenimiento((a) => ({ ...a, resultado: e.target.value }))}/></label></div>
      <label className="field-label">Descripción<textarea value={mantenimiento.descripcion} onChange={(e) => setMantenimiento((a) => ({ ...a, descripcion: e.target.value }))}/></label>
      <fieldset disabled={ocupado}><legend>Evidencias para este mantenimiento (opcional)</legend><p>Adjunte archivos en «Evidencias y soportes reales» y seleccione aquí los que correspondan. Solo se ofrecen evidencias sin verificación ni otro mantenimiento asociado; el servidor revalida su disponibilidad.</p>{evidenciasLibres.map((e) => <label className="field-label" key={e.id}><span><input type="checkbox" checked={evidenciaIds.includes(e.id)} onChange={(evento) => setEvidenciaIds(evento.target.checked ? [...evidenciaIds, e.id] : evidenciaIds.filter((id) => id !== e.id))} /> {e.nombre ?? e.id}</span></label>)}{!evidenciasLibres.length && <p>No hay evidencias disponibles cargadas para seleccionar.</p>}<button type="button" onClick={async () => { setOcupado(true); try { const [historia, lista] = await Promise.all([archivosTecnicosApi.historial(elementoId), hojasVidaApi.mantenimientos(elementoId)]); setEventos(historia); setMantenimientos(lista); setEvidenciaIds([]); } catch (e) { setMensaje(mensajeError(e)); } finally { setOcupado(false); } }}>Actualizar evidencias disponibles</button></fieldset>
      <div className="action-row" style={{ marginTop: 12 }}><button type="button" className="secondary" disabled={ocupado || !mantenimiento.descripcion.trim() || !mantenimiento.responsable.trim()} onClick={registrarMantenimiento}>Registrar mantenimiento</button><button type="button" className="secondary" disabled={ocupado} onClick={() => void cargarExpediente(elementoId)}>Actualizar expediente y mantenimientos</button></div>
      <p>Crear o corregir requiere ELEMENTO_EDITAR. Listar mantenimientos y consultar procedencia requieren INVENTARIO_CONSULTAR; el servidor comprueba el ámbito. La procedencia no amplía el permiso de lectura del archivo original.</p>
      <div className="table-wrap" style={{ marginTop: 16 }}><table><thead><tr><th>Fecha</th><th>Tipo</th><th>Descripción</th><th>Responsable</th><th>Resultado</th><th>Evidencias asociadas</th><th>Corrección y procedencia</th></tr></thead><tbody>{mantenimientos.map((m) => <tr key={m.id}><td>{new Date(m.realizadoEn).toLocaleDateString("es-CO")}</td><td>{m.tipo}</td><td>{m.descripcion}</td><td>{m.responsable}</td><td>{m.resultado || "—"}</td><td>{m.evidencias?.length ? m.evidencias.map((e) => <p key={e.id}>{e.nombre} <button type="button" disabled={ocupado} onClick={async () => { setOcupado(true); try { guardarDescarga(await archivosTecnicosApi.descargarEvidencia(elementoId, e.id)); } catch (error) { setMensaje(mensajeError(error)); } finally { setOcupado(false); } }}>Descargar soporte</button></p>) : "Sin evidencias asociadas"}</td><td><MantenimientoAcciones key={`${elementoId}-${m.id}`} mantenimiento={m} bloqueado={ocupado} onOcupado={setOcupado} onCambio={async () => { await cargarExpediente(elementoId); setRevisionHistorial((v) => v + 1); }} /></td></tr>)}</tbody></table></div>
      <GeneracionesIndividualesPanel key={elementoId} elementoId={elementoId} elegible={expediente.evaluacion.elegible} bloqueado={ocupado} onOcupado={setOcupado} claves={clavesGeneracion} historial={generaciones[elementoId] ?? []} onGeneracion={registrarGeneracion} />
    </>}
    {mensaje && <p className={mensajeEsError ? "notice document-error" : "notice"} role={mensajeEsError ? "alert" : "status"}>{mensaje}</p>}
  </section>;
}
