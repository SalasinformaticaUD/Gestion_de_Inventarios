'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { seguimientoRealApi as api, contextoAlerta, contextoNotificacion, puedeReconocerFallo, type AlertaReal, type NotificacionReal, type FiltrosAlertasReales, type FiltrosNotificacionesReales } from '../api/seguimientoRealApi';
import { mensajeOperacion } from './operacionReal';

function mensajeBandeja(error: unknown) {
  const mensaje = mensajeOperacion(error);
  if (/COSMOS_NO_CONFIGURADO|Service Unavailable|\b503\b/i.test(mensaje)) return 'El servicio de alertas no está disponible en este momento. Intente actualizar la bandeja más tarde.';
  return mensaje;
}

/** Cada bandeja carga y falla por separado: no exige privilegios globales para leer notificaciones. */
function useBandeja<T>(cargar: (signal: AbortSignal) => Promise<T[]>) {
  const [datos, setDatos] = useState<T[] | null>(null); const [error, setError] = useState(''); const [aviso, setAviso] = useState('');
  const [cargando, setCargando] = useState(true); const [ocupado, setOcupado] = useState(false); const [revision, setRevision] = useState(0);
  const abort = useRef<AbortController | null>(null); const cerrojo = useRef(false); const vivo = useRef(true);
  useEffect(() => { vivo.current = true; return () => { vivo.current = false; abort.current?.abort(); }; }, []);
  useEffect(() => {
    const controller = new AbortController(); abort.current = controller;
    cargar(controller.signal).then((r) => { if (!controller.signal.aborted) { setDatos(r); setError(''); } }).catch((e) => { if (!controller.signal.aborted) { setDatos(null); setError(mensajeBandeja(e)); } }).finally(() => { if (!controller.signal.aborted) setCargando(false); });
    return () => controller.abort();
  }, [cargar, revision]);
  function preparar() { abort.current?.abort(); setDatos(null); setError(''); setCargando(true); }
  function actualizar() { preparar(); setRevision((v) => v + 1); }
  async function ejecutar(accion: () => Promise<string>) {
    if (cerrojo.current || cargando) return;
    cerrojo.current = true; setOcupado(true); setError(''); setAviso('');
    try { const mensaje = await accion(); if (vivo.current) { setAviso(mensaje); actualizar(); } }
    catch (e) { if (vivo.current) setError(`${mensajeBandeja(e)} Si perdió la respuesta, actualice la bandeja antes de repetir.`); }
    finally { cerrojo.current = false; if (vivo.current) setOcupado(false); }
  }
  return { datos, error, aviso, cargando, ocupado, preparar, actualizar, ejecutar };
}

function AlertasReales() {
  const [filtros, setFiltros] = useState<FiltrosAlertasReales>({ estado: 'ABIERTA' }); const [aplicados, setAplicados] = useState<FiltrosAlertasReales>({ estado: 'ABIERTA' });
  const cargar = useCallback((signal: AbortSignal) => api.alertas(aplicados, signal), [aplicados]);
  const b = useBandeja<AlertaReal>(cargar); const deshabilitado = b.cargando || b.ocupado;
  return <section className="card alerts-card" aria-busy={b.cargando}><h2>Alertas administrativas</h2><p>Consulte las alertas disponibles para su ámbito de administración. Los filtros no cambian los permisos de acceso.</p>
    <form onSubmit={(e) => { e.preventDefault(); b.preparar(); setAplicados({ ...filtros }); }}><fieldset disabled={deshabilitado}><div className="form-grid"><label className="field-label">Estado<select value={filtros.estado} onChange={(e) => setFiltros({ ...filtros, estado: e.target.value as FiltrosAlertasReales['estado'] })}><option value="">Todos</option><option>ABIERTA</option><option>RESUELTA</option></select></label><label className="field-label">Severidad<select value={filtros.severidad ?? ''} onChange={(e) => setFiltros({ ...filtros, severidad: e.target.value })}><option value="">Todas</option><option>ALTA</option><option>MEDIA</option><option>BAJA</option></select></label><label className="field-label">Tipo exacto<input value={filtros.tipo ?? ''} onChange={(e) => setFiltros({ ...filtros, tipo: e.target.value })} /></label><label className="field-label">Ámbito exacto (GLOBAL o ID publicado)<input value={filtros.ambito ?? ''} onChange={(e) => setFiltros({ ...filtros, ambito: e.target.value })} /></label></div><button className="primary">Aplicar filtros de alertas</button></fieldset></form>
    <button type="button" disabled={deshabilitado} onClick={b.actualizar}>Actualizar alertas</button>{b.error && <p role="alert">{b.error}</p>}{b.aviso && <p role="status">{b.aviso}</p>}{b.cargando && <p role="status">Consultando alertas…</p>}
    {b.datos && <><p>{b.datos.length === 1 ? '1 alerta encontrada.' : `${b.datos.length} alertas encontradas.`}</p>{!b.datos.length && <p>No hay alertas para estos filtros.</p>}{b.datos.map((a) => {
      const contexto = contextoAlerta(a);
      return <article key={a.id} className="alert-item"><div><h3>{a.tipo}</h3><p>{a.estado} · {a.severidad} · Ámbito: {a.ambito}</p><p>Recurso: {a.recursoTipo} · {a.recursoId}</p><p>Creada: {a.creadaEn} · Actualizada: {a.actualizadaEn}{a.resueltaEn ? ` · Resuelta: ${a.resueltaEn}` : ''}{a.resueltaPor ? ` · Actor: ${a.resueltaPor}` : ''}</p><details><summary>Detalle de la condición</summary><pre style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{a.detalle === null ? 'No registrado.' : JSON.stringify(a.detalle, null, 2)}</pre></details>{contexto ? <Link href={contexto.href}>{contexto.texto}</Link> : <p>Revise esta condición desde su módulo de origen.</p>}{puedeReconocerFallo(a) && <><p>Al reconocer el fallo, la alerta quedará marcada como resuelta. Revise el trabajo asociado antes de continuar.</p><button type="button" disabled={deshabilitado} onClick={() => void b.ejecutar(async () => { await api.reconocerFallo(a); return 'Alerta de trabajo fallido reconocida.'; })}>Reconocer fallo</button></>}{a.tipo !== 'TRABAJO_FALLIDO' && <p>Resuelva esta alerta desde su módulo de origen.</p>}</div></article>;
    })}</>}
  </section>;
}

function NotificacionesReales() {
  const [filtros, setFiltros] = useState<FiltrosNotificacionesReales>({ leida: 'false' }); const [aplicados, setAplicados] = useState<FiltrosNotificacionesReales>({ leida: 'false' });
  const cargar = useCallback((signal: AbortSignal) => api.notificaciones(aplicados, signal), [aplicados]);
  const b = useBandeja<NotificacionReal>(cargar); const deshabilitado = b.cargando || b.ocupado;
  return <section className="card alerts-card" aria-busy={b.cargando}><h2>Mis notificaciones</h2><p>Consulte las notificaciones dirigidas a su cuenta. Marcarlas como leídas no las elimina.</p>
    <form onSubmit={(e) => { e.preventDefault(); b.preparar(); setAplicados({ ...filtros }); }}><fieldset disabled={deshabilitado}><div className="form-grid"><label className="field-label">Lectura<select value={filtros.leida} onChange={(e) => setFiltros({ ...filtros, leida: e.target.value as FiltrosNotificacionesReales['leida'] })}><option value="">Todas</option><option value="false">No leídas</option><option value="true">Leídas</option></select></label><label className="field-label">Tipo exacto<input value={filtros.tipo ?? ''} onChange={(e) => setFiltros({ ...filtros, tipo: e.target.value })} /></label></div><button className="primary">Aplicar filtros de notificaciones</button></fieldset></form>
    <div className="action-row alerts-secondary-actions"><button type="button" disabled={deshabilitado} onClick={b.actualizar}>Actualizar notificaciones</button><button type="button" disabled={deshabilitado || b.datos === null} onClick={() => void b.ejecutar(async () => { const r = await api.marcarTodasLeidas(); return r.actualizadas === 1 ? '1 notificación marcada como leída.' : `${r.actualizadas} notificaciones marcadas como leídas.`; })}>Marcar todas mis notificaciones como leídas</button></div><p>«Todas» incluye también las notificaciones que no aparecen con los filtros actuales.</p>
    {b.error && <p role="alert">{b.error}</p>}{b.aviso && <p role="status">{b.aviso}</p>}{b.cargando && <p role="status">Consultando notificaciones…</p>}
    {b.datos && <><p>{b.datos.length === 1 ? '1 notificación encontrada.' : `${b.datos.length} notificaciones encontradas.`}</p>{!b.datos.length && <p>No hay notificaciones para estos filtros.</p>}{b.datos.map((n) => { const contexto = contextoNotificacion(n.enlace); return <article key={n.id} className={`notification ${n.leidaEn === null ? '' : 'read'}`}><div><h3>{n.tipo}</h3><p>Creada: {n.creadoEn} · {n.leidaEn === null ? 'No leída' : `Leída: ${n.leidaEn}`}</p><p>Referencia publicada: {n.enlace}</p>{contexto ? <Link href={contexto.href}>{contexto.texto}</Link> : <p>El destino publicado no está disponible en esta interfaz.</p>}{' '}<button type="button" disabled={deshabilitado || n.leidaEn !== null} onClick={() => void b.ejecutar(async () => { await api.marcarLeida(n.id); return 'Notificación marcada como leída.'; })}>Marcar como leída</button></div></article>; })}</>}
  </section>;
}

export function AlertasNotificacionesReales() {
  return <section className="alerts-page"><div className="heading"><div><p className="eyebrow">SEGUIMIENTO OPERATIVO</p><h1>Alertas y notificaciones</h1><p>Las bandejas se consultan de forma independiente: un rechazo de las alertas globales no impide leer sus notificaciones personales.</p></div><Link className="secondary" href="/inventarios/trabajos">Consultar mis trabajos</Link></div><div className="alerts-grid"><AlertasReales /><NotificacionesReales /></div></section>;
}
