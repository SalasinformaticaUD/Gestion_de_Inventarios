'use client';
import { useEffect, useRef, useState } from 'react';
import { archivosTecnicosApi as api, type EventoTecnico } from '../api/archivosTecnicosApi';
import { guardarDescarga } from './FotografiasReales';
import { mensajeOperacion } from './operacionReal';

export function HistorialTecnicoReal({ elementoId, onEventos }: { elementoId: string; onEventos?: (eventos: EventoTecnico[]) => void }) {
  const [eventos, setEventos] = useState<EventoTecnico[]>([]);
  const [error, setError] = useState(''); const [ocupado, setOcupado] = useState(false);
  const cerrojo = useRef(false);
  const vivo = useRef(true);
  useEffect(() => { vivo.current = true; return () => { vivo.current = false; }; }, []);
  useEffect(() => { let activo = true; api.historial(elementoId).then((datos) => { if (activo) { setEventos(datos); onEventos?.(datos); } }).catch((e) => { if (activo) setError(mensajeOperacion(e)); }); return () => { activo = false; }; }, [elementoId, onEventos]);
  async function actualizarEventos() { const datos = await api.historial(elementoId); if (vivo.current) { setEventos(datos); onEventos?.(datos); } }
  async function ejecutar(accion: () => Promise<void>) { if (cerrojo.current) return; cerrojo.current = true; setOcupado(true); setError(''); try { await accion(); } catch (e) { setError(mensajeOperacion(e)); } finally { cerrojo.current = false; setOcupado(false); } }
  return <section><h3>Evidencias y soportes reales</h3><form onSubmit={(e) => { e.preventDefault(); const archivo = new FormData(e.currentTarget).get('archivo'); if (!(archivo instanceof File)) return; void ejecutar(async () => { await api.cargarEvidencia(elementoId, archivo); await actualizarEventos(); }); }}><label className="field-label">Adjuntar evidencia al elemento (hasta 10 MB)<input name="archivo" type="file" required disabled={ocupado} /></label><button disabled={ocupado}>Guardar evidencia</button></form><p>La carga registra archivo y evidencia en el backend. Si se pierde la respuesta, actualice el historial antes de repetir.</p>
    {eventos.filter((e) => e.tipo === 'EVIDENCIA').map((e) => <p key={e.id}>{e.nombre ?? e.id} <button disabled={ocupado} onClick={() => void ejecutar(async () => guardarDescarga(await api.descargarEvidencia(elementoId, e.id)))}>Descargar evidencia</button></p>)}
    <h3>Historial integral</h3><button disabled={ocupado} onClick={() => void ejecutar(actualizarEventos)}>Actualizar historial</button>{error && <p role="alert">{error}</p>}<p>Orden de registro del servidor por secuencia; la fecha efectiva puede ser anterior.</p><div className="table-wrap"><table><thead><tr><th>Secuencia</th><th>Evento</th><th>Fecha efectiva</th><th>Registrado</th><th>Detalle</th></tr></thead><tbody>{eventos.map((e) => <tr key={`${e.tipo}-${e.id}`}><td>{e.secuencia}</td><td>{e.tipo}</td><td>{e.registradoEn}</td><td>{e.fechaRegistro}</td><td>{e.nombre ?? e.texto ?? e.descripcion ?? e.id}<details><summary>Datos del evento</summary><pre style={{ whiteSpace: 'pre-wrap' }}>{JSON.stringify(e, null, 2)}</pre></details></td></tr>)}</tbody></table></div></section>;
}
