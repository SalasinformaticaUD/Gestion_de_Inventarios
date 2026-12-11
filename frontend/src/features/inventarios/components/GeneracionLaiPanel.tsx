'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { laiApi, criteriosLai, trabajoLaiActivo, type GeneracionLai, type SolicitudLai, type PrevisualizacionLai } from '../api/laiApi';
import { mensajeOperacion } from './operacionReal';

const campos = { nombreFuncionario: 'Funcionario', sede: 'Sede', edificio: 'Edificio', ualAsociada: 'UAL asociada', codigoEspacio: 'Código del espacio', revisorNombre: 'Revisor: nombre', revisorDocumento: 'Revisor: documento', profesionalNombre: 'Profesional: nombre', profesionalDocumento: 'Profesional: documento', coordinadorNombre: 'Coordinador: nombre', coordinadorDocumento: 'Coordinador: documento' };
function mensajeLaiError(error: unknown) { const mensaje = mensajeOperacion(error); return /COSMOS_NO_CONFIGURADO|Service Unavailable|\b503\b/i.test(mensaje) ? 'El servicio de documentos no está disponible en este momento. Intente nuevamente más tarde.' : mensaje; }
export function GeneracionLaiPanel() {
  const [aulas, setAulas] = useState<{ id: string; nombre: string }[]>([]);
  const [trabajo, setTrabajo] = useState<GeneracionLai | null>(null);
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [reanudar, setReanudar] = useState('');
  const [aulaId, setAulaId] = useState('');
  const [fechaCorte, setFechaCorte] = useState('');
  const [previsualizacion, setPrevisualizacion] = useState<PrevisualizacionLai | null>(null);
  const consultaPrevia = useRef<AbortController | null>(null);
  useEffect(() => () => consultaPrevia.current?.abort(), []);
  const cerrojo = useRef(false);
  const solicitud = useRef<{ firma: string; clave: string } | null>(null);
  useEffect(() => { let activo = true; laiApi.aulas().then((datos) => { if (activo) setAulas(datos); }).catch((e) => { if (activo) setError(mensajeLaiError(e)); }); return () => { activo = false; }; }, []);
  useEffect(() => {
    if (!trabajo || !trabajoLaiActivo(trabajo.estado)) return;
    let activo = true; const id = trabajo.id;
    const timer = setTimeout(() => { laiApi.consultar(id).then((datos) => { if (activo) setTrabajo(datos); }).catch((e) => { if (activo) setError(mensajeLaiError(e)); }); }, 2000);
    return () => { activo = false; clearTimeout(timer); };
  }, [trabajo]);
  async function ejecutar(accion: () => Promise<void>) {
    if (cerrojo.current) return; cerrojo.current = true; setOcupado(true); setError('');
    try { await accion(); } catch (e) { setError(mensajeLaiError(e)); }
    finally { cerrojo.current = false; setOcupado(false); }
  }
  function invalidarPrevisualizacion() { consultaPrevia.current?.abort(); setPrevisualizacion(null); }
  function previsualizar() {
    void ejecutar(async () => {
      const criterios = criteriosLai(aulaId, fechaCorte);
      consultaPrevia.current?.abort();
      const controller = new AbortController(); consultaPrevia.current = controller;
      setPrevisualizacion(null);
      try {
        const vista = await laiApi.previsualizar(criterios.aulaId, criterios.fechaCorte, controller.signal);
        if (!controller.signal.aborted) setPrevisualizacion(vista);
      } catch (e) { if (!controller.signal.aborted) throw e; }
    });
  }
  function generar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const datos = new FormData(e.currentTarget);
    void ejecutar(async () => {
      const base: Omit<SolicitudLai, 'claveIdempotencia'> = { ...criteriosLai(aulaId, fechaCorte), administrativos: Object.fromEntries(Object.keys(campos).map((campo) => [campo, String(datos.get(campo) ?? '').trim()]).filter(([, valor]) => valor)), secciones: [] };
      const firma = JSON.stringify(base);
      if (solicitud.current?.firma !== firma) solicitud.current = { firma, clave: crypto.randomUUID() };
      const resultado = await laiApi.solicitar({ ...base, claveIdempotencia: solicitud.current.clave });
      setTrabajo(resultado); setReanudar(resultado.id);
    });
  }
  return <section className="card document-lai-panel"><h2>Generación de LAI · XLSX</h2><p>El servidor genera el archivo a partir de la plantilla registrada y de los datos reales del aula. Los campos administrativos vacíos se conservan vacíos; la clasificación no indicada se señala como pendiente.</p>
    {error && <p className="notice document-error" role="alert">{error}</p>}
    <form className="document-request-form" onSubmit={generar}><fieldset disabled={ocupado || (!!trabajo && trabajoLaiActivo(trabajo.estado))}><div className="form-grid"><label className="field-label">Aula<select name="aulaId" required value={aulaId} onChange={(e) => { setAulaId(e.target.value); invalidarPrevisualizacion(); }}><option value="">Seleccione un aula autorizada</option>{aulas.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}</select></label><label className="field-label">Fecha de corte (hora local)<input name="fechaCorte" type="datetime-local" required value={fechaCorte} onChange={(e) => { setFechaCorte(e.target.value); invalidarPrevisualizacion(); }} /></label></div><button type="button" className="secondary" disabled={!aulaId || !fechaCorte} onClick={previsualizar}>Previsualizar elementos del aula</button><details><summary>Información administrativa opcional</summary><div className="form-grid">{Object.entries(campos).map(([campo, etiqueta]) => <label key={campo} className="field-label">{etiqueta}<input name={campo} maxLength={500} /></label>)}</div></details><div className="document-actions"><button className="primary">Solicitar LAI XLSX</button></div></fieldset></form>
    {previsualizacion && <section aria-live="polite"><h2>Previsualización documental del aula</h2><p>{previsualizacion.filas.length === 1 ? '1 elemento incluido' : `${previsualizacion.filas.length} elementos incluidos`} según el corte {previsualizacion.fechaCorte}. Esta vista permite revisar la información antes de generar el archivo.</p>{previsualizacion.filas.length ? <div className="table-wrap"><table><thead><tr><th>Fila</th><th>Placa</th><th>Descripción para LAI</th><th>Fuente de descripción</th><th>Profesor responsable</th><th>Responsabilidad</th></tr></thead><tbody>{previsualizacion.filas.map((fila) => <tr key={fila.numero}><td>{fila.numero}</td><td>{fila.placa.valor}</td><td>{fila.descripcion.valor}</td><td>{fila.descripcion.fuente}</td><td>{fila.profesorResponsable.valor}</td><td>{fila.estadoResponsabilidad}</td></tr>)}</tbody></table></div> : <p className="state compact">No hay elementos incluidos en esta aula para la fecha de corte consultada.</p>}<p>Los datos no disponibles se muestran vacíos. La descripción y su fuente se conservan tal como fueron definidas para el documento.</p>{previsualizacion.advertencias.length > 0 && <><h3>Advertencias de la generación</h3>{previsualizacion.advertencias.map((a, idx) => <p key={`${a.codigo}-${idx}`}>{a.codigo} · Filas: {a.filas.join(', ')}{a.placaNormalizada ? ` · Placa: ${a.placaNormalizada}` : ''}</p>)}</>}</section>}
    <form className="document-resume-form" onSubmit={(e) => { e.preventDefault(); void ejecutar(async () => setTrabajo(await laiApi.consultar(reanudar.trim()))); }}><label className="field-label">Consultar o retomar generación<input required value={reanudar} onChange={(e) => setReanudar(e.target.value)} placeholder="ID del trabajo" /></label><button className="secondary" disabled={ocupado}>Consultar estado</button></form>
    {trabajo && <div role="status"><h2>{trabajo.estado} · {trabajo.progreso}%</h2><p>ID para retomar: {trabajo.id}</p><p>Fecha de corte: {trabajo.metadatos.fechaCorte} · Elementos incluidos: {trabajo.metadatos.elementosIncluidos.length}</p><p>Plantilla: {trabajo.metadatos.plantilla.version ?? 'Versión registrada'} · {trabajo.metadatos.plantilla.aprobacionInstitucional ? 'Aprobación institucional registrada' : 'Aprobación institucional pendiente'}</p>{trabajo.errorCodigo && <p role="alert">{trabajo.errorCodigo}</p>}{trabajo.metadatos.advertencias.map((a, idx) => <p key={`${a.codigo}-${idx}`}>Advertencia: {a.codigo}</p>)}<button disabled={ocupado || trabajo.estado !== 'COMPLETADO' || !trabajo.resultadoArchivoId} onClick={() => void ejecutar(async () => { const archivo = await laiApi.descargar(trabajo.id); const url = URL.createObjectURL(archivo.contenido); const enlace = document.createElement('a'); enlace.href = url; enlace.download = archivo.nombre; enlace.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); })}>Descargar XLSX autorizado</button></div>}
  </section>;
}
