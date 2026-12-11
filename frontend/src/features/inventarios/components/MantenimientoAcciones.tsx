'use client';

import { useEffect, useRef, useState } from 'react';
import { hojasVidaApi, type MantenimientoHojaVida, type ProcedenciaMantenimiento } from '../api/hojasVidaApi';
import { cambiosMantenimiento } from '../utils/mantenimientos';
import { mensajeOperacion } from './operacionReal';

export function MantenimientoAcciones({ mantenimiento, bloqueado, onCambio, onOcupado }: {
  mantenimiento: MantenimientoHojaVida; bloqueado: boolean;
  onCambio: () => Promise<void>; onOcupado: (ocupado: boolean) => void;
}) {
  const [editando, setEditando] = useState(false);
  const [descripcion, setDescripcion] = useState(mantenimiento.descripcion);
  const [resultado, setResultado] = useState(mantenimiento.resultado ?? '');
  const [procedencia, setProcedencia] = useState<ProcedenciaMantenimiento | null>(null);
  const [mensaje, setMensaje] = useState(''); const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false); const cerrojo = useRef(false); const vivo = useRef(true);
  useEffect(() => { vivo.current = true; return () => { vivo.current = false; }; }, []);
  async function ejecutar(accion: () => Promise<void>) {
    if (cerrojo.current || bloqueado) return;
    cerrojo.current = true; setOcupado(true); onOcupado(true); setError(''); setMensaje('');
    try { await accion(); } catch (e) { if (vivo.current) setError(mensajeOperacion(e)); }
    finally { cerrojo.current = false; if (vivo.current) { setOcupado(false); onOcupado(false); } }
  }
  return <div className="maintenance-actions-cell">
    <div className="table-actions">
      <button type="button" className="secondary" disabled={ocupado || bloqueado} onClick={() => { setDescripcion(mantenimiento.descripcion); setResultado(mantenimiento.resultado ?? ''); setEditando(true); setError(''); setMensaje(''); }}>Corregir descripción / resultado</button>
      <button type="button" className="secondary" disabled={ocupado || bloqueado} onClick={() => void ejecutar(async () => { const datos = await hojasVidaApi.procedenciaMantenimiento(mantenimiento.id); if (vivo.current) setProcedencia(datos); })}>Consultar procedencia</button>
    </div>
    {editando && <form onSubmit={(e) => { e.preventDefault(); void ejecutar(async () => {
      const cambios = cambiosMantenimiento(mantenimiento, descripcion, resultado);
      await hojasVidaApi.corregirMantenimiento(mantenimiento.id, cambios);
      if (!vivo.current) return;
      setEditando(false); setMensaje('Corrección guardada. Las generaciones ya emitidas conservan su instantánea.');
      await onCambio();
    }); }}><fieldset disabled={ocupado || bloqueado}><label className="field-label">Descripción corregida<textarea required value={descripcion} onChange={(e) => setDescripcion(e.target.value)} /></label><label className="field-label">Resultado corregido<input value={resultado} onChange={(e) => setResultado(e.target.value)} /></label><p>Solo se envían los campos modificados. Una corrección no permite borrar valores ni cambiar fecha, responsable, tipo, estado o evidencias.</p><div className="action-row"><button className="primary">Guardar corrección</button><button type="button" onClick={() => setEditando(false)}>Cancelar</button></div></fieldset></form>}
    {procedencia && <div><h4>Procedencia del mantenimiento</h4>{procedencia.procedencia ? <dl>
      <dt>Fuente / versión del adaptador</dt><dd>{procedencia.procedencia.fuente} · {procedencia.procedencia.versionAdaptador}</dd>
      <dt>Archivo de origen (ID)</dt><dd>{procedencia.procedencia.archivoId}</dd>
      <dt>Hoja / fila</dt><dd>{procedencia.procedencia.hoja} · {procedencia.procedencia.fila}</dd>
      <dt>Importación / registro</dt><dd>{procedencia.procedencia.importacionId} · {procedencia.procedencia.registroId}</dd>
      <dt>Consolidado en</dt><dd>{procedencia.procedencia.consolidadoEn}</dd>
    </dl> : <p>Sin procedencia de importación registrada para este mantenimiento.</p>}<p>Consultar estos metadatos no concede acceso al archivo original.</p><button type="button" onClick={() => setProcedencia(null)}>Cerrar procedencia</button></div>}
    {error && <p role="alert">{error}</p>}{mensaje && <p role="status">{mensaje}</p>}
  </div>;
}
