'use client';

import { useEffect, useRef, useState } from 'react';
import { hojasVidaApi, type ProcedenciaTecnica } from '../api/hojasVidaApi';
import { mensajeOperacion } from './operacionReal';

const etiquetas: Record<string, string> = { marca: 'Marca', serie: 'Número de serie', modelo: 'Modelo / referencia', tipoUso: 'Tipo de uso' };
function valorTexto(valor: unknown, ausente: string) {
  if (valor === undefined) return ausente;
  if (valor === null) return 'Vacío explícito (null)';
  if (valor === '') return 'Cadena vacía';
  return typeof valor === 'object' ? JSON.stringify(valor) : String(valor);
}

export function ProcedenciaTecnicaPanel({ elementoId, datosVigentes, bloqueado }: {
  elementoId: string; datosVigentes: Record<string, unknown>; bloqueado: boolean;
}) {
  const [datos, setDatos] = useState<ProcedenciaTecnica | null>(null);
  const [ocupado, setOcupado] = useState(false); const [error, setError] = useState('');
  const consulta = useRef<AbortController | null>(null); const cerrojo = useRef(false);
  useEffect(() => () => consulta.current?.abort(), []);
  async function consultar() {
    if (cerrojo.current || bloqueado) return;
    cerrojo.current = true; setOcupado(true); setError(''); setDatos(null);
    consulta.current?.abort(); const abort = new AbortController(); consulta.current = abort;
    try {
      const resultado = await hojasVidaApi.procedenciaTecnica(elementoId, abort.signal);
      if (!abort.signal.aborted) setDatos(resultado);
    } catch (e) { if (!abort.signal.aborted) setError(mensajeOperacion(e)); }
    finally { cerrojo.current = false; if (!abort.signal.aborted) setOcupado(false); }
  }
  return <section aria-busy={ocupado} className="document-technical-provenance"><h3>Procedencia histórica de los datos técnicos</h3>
    <p>Consulta de los campos incorporados mediante HOJA_VIDA_HISTORICA. El valor histórico se muestra separado del dato vigente guardado; no se modifica ni se restaura información desde aquí.</p>
    <button type="button" className="secondary" disabled={ocupado || bloqueado} onClick={() => void consultar()}>{ocupado ? 'Consultando procedencia…' : datos ? 'Actualizar procedencia histórica' : 'Consultar procedencia histórica'}</button>
    {error && <p role="alert">{error}</p>}
    {datos && <div aria-live="polite">{!datos.procedencia.length ? <p>No hay campos consolidados por HOJA_VIDA_HISTORICA para este elemento. Esto no determina el origen de valores manuales ni de otras fuentes.</p> : <>
      <p>{datos.procedencia.length} antecedente(s) de campos incorporados. Los valores vigentes corresponden a la última lectura guardada del expediente, no a cambios del formulario sin guardar.</p>
      <div className="table-wrap"><table><thead><tr><th>Campo</th><th>Valor histórico incorporado</th><th>Valor vigente guardado</th><th>Procedencia</th></tr></thead><tbody>{datos.procedencia.map((p, idx) => <tr key={`${p.registroId}-${p.campo}-${idx}`}><td>{etiquetas[p.campo] ?? p.campo}</td><td>{valorTexto(p.valorHistorico, 'No registrado')}</td><td>{valorTexto(datosVigentes[p.campo], 'Sin dato vigente registrado')}</td><td><dl>
        <dt>Archivo derivado almacenado (ID)</dt><dd>{p.archivoId}</dd>
        <dt>Importación / registro</dt><dd>{p.importacionId} · {p.registroId}</dd>
        <dt>Hoja / fila del archivo derivado</dt><dd>{p.hoja} · {p.fila}</dd>
        <dt>Versión del adaptador</dt><dd>{p.versionAdaptador}</dd>
        <dt>Consolidado en</dt><dd>{p.consolidadoEn}</dd>
      </dl><details><summary>Metadatos del origen histórico</summary>{p.origenHistorico === null ? <p>No registrados.</p> : <dl>{Object.entries(p.origenHistorico).map(([clave, valor]) => <div key={clave}><dt>{clave}</dt><dd style={{ overflowWrap: 'anywhere' }}>{valorTexto(valor, 'No registrado')}</dd></div>)}</dl>}</details></td></tr>)}</tbody></table></div>
    </>}<p>La referencia al archivo derivado y los metadatos del XLSM original son datos distintos. Esta consulta no concede acceso de descarga al original ni cambia documentos emitidos.</p></div>}
  </section>;
}
