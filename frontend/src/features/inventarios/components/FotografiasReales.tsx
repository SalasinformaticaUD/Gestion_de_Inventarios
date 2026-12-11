'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { archivosTecnicosApi as api, type GrupoCatalogo } from '../api/archivosTecnicosApi';
import { consultaVigente } from '../utils/consultaVigente';
import { mensajeOperacion } from './operacionReal';

export function guardarDescarga(archivo: { nombre: string; contenido: Blob }) {
  const url = URL.createObjectURL(archivo.contenido); const enlace = document.createElement('a');
  enlace.href = url; enlace.download = archivo.nombre; enlace.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function useConsulta<T>(clave: string, cargar: (signal: AbortSignal) => Promise<T>) {
  const [respuesta, setRespuesta] = useState<{ clave: string; datos?: T; error?: string } | null>(null);
  useEffect(() => {
    if (!clave) return;
    return consultaVigente(cargar, (datos) => setRespuesta({ clave, datos }), (e) => setRespuesta({ clave, error: mensajeOperacion(e) }));
  }, [clave, cargar]);
  const actual = respuesta?.clave === clave ? respuesta : null;
  return { datos: actual?.datos, error: actual?.error, cargando: !!clave && !actual };
}
export function FotografiasReales() {
  const [buscar, setBuscar] = useState(''); const [aplicado, setAplicado] = useState('');
  const [pagina, setPagina] = useState(1); const [paginaFotos, setPaginaFotos] = useState(1);
  const [grupo, setGrupo] = useState<Pick<GrupoCatalogo, 'id' | 'nombre' | 'elementosTotal'> | null>(null); const [fotoId, setFotoId] = useState('');
  const [revision, setRevision] = useState(0); const [mensaje, setMensaje] = useState(''); const [ocupado, setOcupado] = useState(false);
  const cerrojo = useRef(false); const vivo = useRef(true);
  useEffect(() => { vivo.current = true; return () => { vivo.current = false; }; }, []);
  const cargarGrupos = useCallback((signal: AbortSignal) => api.grupos(aplicado, pagina, signal), [aplicado, pagina]);
  const cargarFotos = useCallback((signal: AbortSignal) => api.fotografias(grupo!.id, paginaFotos, signal), [grupo, paginaFotos]);
  const cargarMeta = useCallback((signal: AbortSignal) => api.fotografia(grupo!.id, fotoId, signal), [grupo, fotoId]);
  const grupos = useConsulta(`${aplicado}:${pagina}:${revision}`, cargarGrupos);
  const fotos = useConsulta(grupo ? `${grupo.id}:${paginaFotos}:${revision}` : '', cargarFotos);
  const meta = useConsulta(grupo && fotoId ? `${grupo.id}:${fotoId}:${revision}` : '', cargarMeta);
  function seleccionar(g: Pick<GrupoCatalogo, 'id' | 'nombre' | 'elementosTotal'> | null) { setGrupo(g); setFotoId(''); setPaginaFotos(1); }
  async function ejecutar(accion: () => Promise<void>, escritura = true) {
    if (cerrojo.current) return; cerrojo.current = true; setOcupado(true); setMensaje('');
    try { await accion(); } catch (e) { if (vivo.current) setMensaje(`${mensajeOperacion(e)}${escritura ? ' Si perdió la respuesta, actualice y consulte antes de repetir. No se reintentan escrituras automáticamente.' : ''}`); }
    finally { cerrojo.current = false; if (vivo.current) setOcupado(false); }
  }
  return <section className="card documents-photo-panel"><h2>Fotografías compartidas por grupo</h2>
    <form onSubmit={(e) => { e.preventDefault(); if (ocupado) return; setAplicado(buscar.trim()); setPagina(1); seleccionar(null); setRevision((v) => v + 1); }}>
      <label className="field-label">Buscar grupo por nombre<input value={buscar} maxLength={200} disabled={ocupado} onChange={(e) => setBuscar(e.target.value)} /></label>
      <div className="action-row"><button disabled={ocupado}>Buscar grupos</button><button type="button" disabled={ocupado} onClick={() => setRevision((v) => v + 1)}>Actualizar catálogo y fotografías</button></div>
    </form>
    {grupos.cargando && <p role="status">Consultando grupos…</p>}{grupos.error && <p role="alert">{grupos.error}</p>}
    {grupos.datos && <><p>{grupos.datos.total} grupos autorizados · Página {pagina}</p>{!grupos.datos.items.length && <p>No hay grupos para esta búsqueda y página.</p>}
      <ul>{grupos.datos.items.map((g) => <li key={g.id}><strong>{g.nombre}</strong> · {g.elementosTotal} integrantes · Referencia <abbr title={g.id}>{g.id.slice(0, 8)}</abbr> <button type="button" disabled={ocupado} onClick={() => seleccionar(g)}>Consultar fotografías</button></li>)}</ul>
      <div className="inline-pagination">
        <button type="button" disabled={ocupado || pagina <= 1} onClick={() => { seleccionar(null); setPagina((p) => p - 1); }}>Anterior</button>
        <button type="button" disabled={ocupado || pagina * 25 >= grupos.datos.total} onClick={() => { seleccionar(null); setPagina((p) => p + 1); }}>Siguiente</button>
      </div>
    </>}
    {grupo && <section aria-label="Fotografías del grupo seleccionado"><h3>{grupo.nombre}</h3><p>{grupo.elementosTotal} integrantes · Seleccionar un grupo o una fotografía solo consulta; no modifica asociaciones.</p>
      {fotos.cargando && <p role="status">Consultando fotografías…</p>}{fotos.error && <p role="alert">{fotos.error}</p>}
      {fotos.datos && <><p>{fotos.datos.total} fotografías consultables · Página {paginaFotos}</p>{!fotos.datos.items.length && <p>No hay fotografías consultables en esta página con sus permisos actuales.</p>}
        <ul>{fotos.datos.items.map((f) => <li key={f.id}>{f.nombre} · {f.mime} · {new Date(f.creadaEn).toLocaleString('es-CO')} <button type="button" disabled={ocupado} onClick={() => setFotoId(f.id)}>Consultar fotografía</button></li>)}</ul>
        <div className="inline-pagination">
          <button type="button" disabled={ocupado || paginaFotos <= 1} onClick={() => { setFotoId(''); setPaginaFotos((p) => p - 1); }}>Fotografías anteriores</button>
          <button type="button" disabled={ocupado || paginaFotos * 25 >= fotos.datos.total} onClick={() => { setFotoId(''); setPaginaFotos((p) => p + 1); }}>Fotografías siguientes</button>
        </div>
      </>}
      {meta.cargando && <p role="status">Consultando fotografía seleccionada…</p>}{meta.error && <p role="alert">{meta.error}</p>}
      {meta.datos && <p>{meta.datos.nombreOriginal} · {meta.datos.mime} · {meta.datos.tamanoBytes} bytes <button type="button" disabled={ocupado} onClick={() => void ejecutar(async () => { const archivo = await api.descargarFotografia(grupo.id, fotoId); if (vivo.current) guardarDescarga(archivo); }, false)}>Descargar fotografía</button></p>}
      <form onSubmit={(e) => { e.preventDefault(); const form = e.currentTarget; const archivo = new FormData(form).get('archivo'); if (!(archivo instanceof File)) return;
        void ejecutar(async () => { await api.cargarFotografia(grupo.id, archivo); if (!vivo.current) return; form.reset(); setFotoId(''); setPaginaFotos(1); setRevision((v) => v + 1); setMensaje('Fotografía guardada y vinculada. Se actualiza la consulta autorizada.'); }); }}>
        <fieldset disabled={ocupado}><legend>Añadir una fotografía al grupo</legend><label className="field-label">Imagen (máximo 10 MB)<input name="archivo" type="file" accept="image/*" required /></label><button>Cargar y vincular fotografía</button></fieldset>
      </form>
    </section>}
    <details><summary>Crear un nuevo grupo</summary><form onSubmit={(e) => { e.preventDefault(); const datos = new FormData(e.currentTarget); const ids = String(datos.get('ids')).split(/[\s,;]+/).filter(Boolean);
      if (new Set(ids).size !== ids.length || !ids.length || ids.length > 100) { setMensaje('Indique de 1 a 100 IDs distintos.'); return; }
      void ejecutar(async () => { const g = await api.crearGrupo(String(datos.get('nombre')).trim(), ids); if (!vivo.current) return; seleccionar({ id: g.id, nombre: g.nombre, elementosTotal: g.elementos.length }); setAplicado(''); setBuscar(''); setPagina(1); setRevision((v) => v + 1); setMensaje(`Grupo guardado: ${g.nombre}.`); });
    }}><fieldset disabled={ocupado}><label className="field-label">Nombre del grupo<input name="nombre" required /></label><label className="field-label">IDs de elementos autorizados, separados por coma o salto de línea<textarea name="ids" required /></label><button>Crear grupo</button></fieldset></form></details>
    {mensaje && <p role="status" className="notice">{mensaje}</p>}
    <p className="photo-guidance-note">Las fotografías anteriores se conservan. La consulta requiere acceso al grupo y respeta autoría, administración y ámbitos vigentes del archivo.</p>
  </section>;
}
