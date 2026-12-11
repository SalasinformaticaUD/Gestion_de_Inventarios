"use client";

import { useEffect, useRef, useState } from "react";
import { hojasVidaApi, type GeneracionHojaVida } from "../api/hojasVidaApi";
import { conservarGeneracion, generacionFinalizada, pdfDisponible, validarGeneracionElemento } from "../utils/generacionesIndividuales";
import { guardarDescarga } from "./FotografiasReales";
import { mensajeOperacion } from "./operacionReal";

export function GeneracionesIndividualesPanel({ elementoId, elegible, bloqueado, onOcupado, historial, onGeneracion, claves }: {
  elementoId: string; elegible: boolean; bloqueado: boolean; onOcupado: (valor: boolean) => void;
  claves: Map<string, string>; historial: GeneracionHojaVida[]; onGeneracion: (g: GeneracionHojaVida) => void;
}) {
  const [actual, setActual] = useState<GeneracionHojaVida | null>(() => claves.has(elementoId) ? null : historial.find((g) => !generacionFinalizada(g)) ?? historial.at(-1) ?? null);
  const [mensaje, setMensaje] = useState("");
  const [mensajeEsError, setMensajeEsError] = useState(false);
  const [pausado, setPausado] = useState(false);
  const [sinRespuesta, setSinRespuesta] = useState(() => claves.has(elementoId));
  const clave = useRef<string | null>(claves.get(elementoId) ?? null);
  const ocupado = useRef(false);
  const vivo = useRef(true);
  useEffect(() => { vivo.current = true; return () => { vivo.current = false; }; }, []);
  const recibir = (g: GeneracionHojaVida) => {
    validarGeneracionElemento(g, elementoId);
    if (!vivo.current) return;
    setActual(g); onGeneracion(g); claves.delete(elementoId); setSinRespuesta(false); setPausado(false);
  };

  useEffect(() => {
    if (!actual || generacionFinalizada(actual) || pausado || bloqueado) return;
    const controlador = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const g = validarGeneracionElemento(await hojasVidaApi.consultar(actual.id, controlador.signal), elementoId);
        if (controlador.signal.aborted) return;
        setActual(g); onGeneracion(g);
      } catch (error) {
        if (!controlador.signal.aborted) { setPausado(true); setMensajeEsError(true); setMensaje(mensajeOperacion(error)); }
      }
    }, 2000);
    return () => { window.clearTimeout(timer); controlador.abort(); };
  }, [actual, pausado, bloqueado, elementoId, onGeneracion]);

  const ejecutar = async (accion: () => Promise<void>) => {
    if (ocupado.current || bloqueado) return;
    ocupado.current = true; onOcupado(true); setMensaje(""); setMensajeEsError(false);
    try { await accion(); } catch (error) { if (vivo.current) { setMensajeEsError(true); setMensaje(mensajeOperacion(error)); } }
    finally { ocupado.current = false; if (vivo.current) onOcupado(false); }
  };
  const solicitar = () => ejecutar(async () => {
    clave.current ??= `frontend-hv-${elementoId}-${crypto.randomUUID()}`;
    claves.set(elementoId, clave.current); setSinRespuesta(true);
    recibir(await hojasVidaApi.generarIndividual(elementoId, clave.current));
    if (vivo.current) { setMensajeEsError(false); setMensaje("Solicitud aceptada. El seguimiento consulta el trabajo sin volver a generarlo."); }
  });
  // La lista conserva las referencias conocidas durante esta sesión, incluso al cambiar de elemento.
  const conocidas = actual ? conservarGeneracion(historial, actual) : historial;
  return <section aria-label="Generaciones individuales de hoja de vida">
    <h3>PDF de hoja de vida</h3>
    <p>Guarde primero los cambios técnicos o de mantenimiento. Cada nueva solicitud captura los datos guardados y conserva los PDF anteriores.</p>
    {!actual && <button type="button" disabled={bloqueado || !elegible} onClick={solicitar}>{sinRespuesta ? "Reintentar la misma solicitud" : "Solicitar PDF"}</button>}
    {sinRespuesta && <p>No se confirmó la respuesta. Reintentar conserva la misma clave y evita duplicar el trabajo.</p>}
    {actual && <><p>Trabajo: <code>{actual.id}</code> · {actual.estado} · {actual.progreso ?? 0}% {actual.errorCodigo}</p>
      <div className="action-row">
        {!generacionFinalizada(actual) && <button type="button" disabled={bloqueado} onClick={() => ejecutar(async () => recibir(await hojasVidaApi.consultar(actual.id)))}>Consultar estado</button>}
        <button type="button" disabled={bloqueado || !generacionFinalizada(actual)} onClick={() => { clave.current = null; claves.delete(elementoId); setActual(null); setPausado(false); setMensajeEsError(false); setMensaje("Lista una nueva solicitud con otra clave. Pulse Solicitar PDF cuando haya guardado sus cambios."); }}>Preparar nueva generación con datos guardados</button>
      </div>
    </>}
    <h4>Generaciones conocidas en esta sesión</h4>
    {conocidas.length === 0 && <p>Aún no hay solicitudes registradas en esta sesión.</p>}
    <ul className="session-generations-list">{conocidas.map((g) => <li key={g.id}><span><code>{g.id}</code> · {g.estado} {g.creadoEn ?? ""}</span>
      <div className="action-row">
        <button type="button" disabled={bloqueado || sinRespuesta || (!!actual && !generacionFinalizada(actual) && actual.id !== g.id)} onClick={() => ejecutar(async () => recibir(await hojasVidaApi.consultar(g.id)))}>Retomar consulta</button>
        <button type="button" disabled={bloqueado || !pdfDisponible(g)} onClick={() => ejecutar(async () => { const archivo = await hojasVidaApi.descargar(g.id); if (vivo.current) guardarDescarga(archivo); })}>Descargar PDF</button>
      </div>
    </li>)}</ul>
    {mensaje && <p className={mensajeEsError ? "notice document-error" : "notice"} role={mensajeEsError ? "alert" : "status"}>{mensaje}</p>}
  </section>;
}
