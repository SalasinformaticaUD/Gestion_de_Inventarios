'use client';
import { useEffect, useRef, useState } from 'react';
import { laiApi } from '../api/laiApi';
import { hojasVidaAulaApi as api, loteEnCurso, type LoteHojasVida, type VistaHojasVidaAula } from '../api/hojasVidaAulaApi';
import { mensajeOperacion } from './operacionReal';
import { guardarDescarga } from './FotografiasReales';

export function HojasVidaAulaPanel() {
  const [aulas, setAulas] = useState<{ id: string; nombre: string }[]>([]);
  const [aulaId, setAulaId] = useState(''); const [vista, setVista] = useState<VistaHojasVidaAula | null>(null);
  const [lote, setLote] = useState<LoteHojasVida | null>(null); const [idConsulta, setIdConsulta] = useState('');
  const [error, setError] = useState(''); const [ocupado, setOcupado] = useState(false);
  const cerrojo = useRef(false); const clave = useRef<{ aulaId: string; valor: string } | null>(null);
  useEffect(() => { let activo = true; laiApi.aulas().then((datos) => { if (activo) setAulas(datos); }).catch((e) => { if (activo) setError(mensajeOperacion(e)); }); return () => { activo = false; }; }, []);
  useEffect(() => {
    if (!lote || !loteEnCurso(lote)) return;
    let activo = true;
    const timer = setTimeout(() => { api.consultar(lote.id).then((datos) => { if (activo) setLote(datos); }).catch((e) => { if (activo) setError(mensajeOperacion(e)); }); }, 2000);
    return () => { activo = false; clearTimeout(timer); };
  }, [lote]);
  async function ejecutar(accion: () => Promise<void>) {
    if (cerrojo.current) return; cerrojo.current = true; setOcupado(true); setError('');
    try { await accion(); } catch (e) { setError(mensajeOperacion(e)); } finally { cerrojo.current = false; setOcupado(false); }
  }
  return <section className="card document-lote-panel"><h2>Hojas de vida por aula</h2><p>Genera un PDF por elemento elegible. El lote admite hasta 100 elementos vigentes en el aula; los elementos sin fotografía pueden ser elegibles. La selección definitiva se captura al solicitar el lote.</p>
    {error && <p role="alert" className="notice document-error">{error}</p>}
    <label className="field-label">Aula autorizada<select value={aulaId} disabled={ocupado || (!!lote && loteEnCurso(lote))} onChange={(e) => { setAulaId(e.target.value); setVista(null); setLote(null); clave.current = null; }}><option value="">Seleccione un aula</option>{aulas.map((a) => <option value={a.id} key={a.id}>{a.nombre}</option>)}</select></label>
    <div className="document-actions"><button className="secondary" disabled={ocupado || !aulaId} onClick={() => void ejecutar(async () => setVista(await api.previsualizar(aulaId)))}>Previsualizar elegibles y exclusiones</button><button className="primary" disabled={ocupado || !aulaId || !!lote} onClick={() => void ejecutar(async () => { if (clave.current?.aulaId !== aulaId) clave.current = { aulaId, valor: crypto.randomUUID() }; const creado = await api.generar(aulaId, clave.current.valor); setLote(creado); setIdConsulta(creado.id); })}>{lote ? 'Lote solicitado' : 'Solicitar lote de PDF'}</button></div>
    {vista && <div><h3>Previsualización</h3><p>{vista.documentos.length} elegibles · {vista.excluidos.length} excluidos. Esta consulta no reserva la selección ni inicia trabajos.</p>{vista.documentos.map((d) => <p key={d.elementoId}>{d.documento.placa || 'Sin placa'} · {d.documento.nombre}{d.fotografiaPendiente ? ' · Sin fotografía (no bloqueante)' : ''}</p>)}{vista.excluidos.map((e) => <p key={e.elementoId}>{e.elementoId} · Excluido: {e.causas.join(', ')}</p>)}</div>}
    <form className="document-resume-form" onSubmit={(e) => { e.preventDefault(); void ejecutar(async () => setLote(await api.consultar(idConsulta.trim()))); }}><label className="field-label">Retomar lote por ID<input required value={idConsulta} disabled={ocupado} onChange={(e) => setIdConsulta(e.target.value)} /></label><button className="secondary" disabled={ocupado}>Actualizar / retomar lote</button></form>
    {lote && <div><h3>{lote.estado} · Resultado {lote.estadoResultado} · {lote.progreso}%</h3><p>ID: {lote.id} · Aula: {lote.metadatos.aulaId} · Captura: {lote.metadatos.capturadaEn}</p><p>Elegibles: {lote.totales.elegibles} · Generados: {lote.totales.generados} · Fallidos: {lote.totales.fallidos} · Excluidos: {lote.totales.excluidos}</p><div className="table-wrap"><table><thead><tr><th>Elemento</th><th>Estado</th><th>Error</th><th>Archivo individual</th></tr></thead><tbody>{lote.resultados.map((r) => <tr key={r.id}><td>{r.placa ?? 'Sin placa'} · {r.elementoId}</td><td>{r.estado}</td><td>{r.errorCodigo ?? '—'}</td><td><button disabled={ocupado || r.estado !== 'COMPLETADO' || !r.descarga} onClick={() => void ejecutar(async () => guardarDescarga(await api.descargar(r.id)))}>Descargar PDF</button></td></tr>)}</tbody></table></div>{lote.excluidos.map((e) => <p key={e.elementoId}>{e.placa ?? e.elementoId} · Excluido: {e.motivos.join(', ')}</p>)}{!loteEnCurso(lote) && <button disabled={ocupado} onClick={() => { setLote(null); clave.current = null; setVista(null); }}>Preparar una nueva generación</button>}</div>}
  </section>;
}
