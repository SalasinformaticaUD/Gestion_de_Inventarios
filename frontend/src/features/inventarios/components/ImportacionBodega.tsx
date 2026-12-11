"use client";

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { CAMPOS_BODEGA, importacionBodegaApi as api, type HojaBodega, type ImportacionBodega as Importacion,
  type InsumoImportado, type PaginaRegistrosBodega, type TrabajoBodega } from '../api/importacionBodegaApi';
import type { EstadoFilaImportacion } from '../types/importaciones';
import { errorImportacion, puedeConfirmar, puedeConsolidar, trabajoActivo, validarArchivoBodega, validarMapeoBodega } from '../utils/importacionBodega';
import styles from './ImportacionBodega.module.css';

const etiquetas = { nombre: 'Nombre', marca: 'Marca (opcional)', presentacion: 'Presentación', factorUnidades: 'Unidades por presentación',
  existenciasCerradas: 'Presentaciones cerradas', unidadesSueltas: 'Unidades sueltas' };
const estados: EstadoFilaImportacion[] = ['LISTA', 'INCOMPLETA', 'DUPLICADA', 'EN_CONFLICTO', 'NO_RECONOCIDA'];
const hojaInicial = (): HojaBodega => ({ nombre: '', filaEncabezado: 1, columnas: {} });
const motivos: Record<string, string> = {
  DATOS_O_CANTIDADES_BODEGA_INVALIDOS: 'Revise nombre, presentación y cantidades enteras. Las unidades sueltas deben ser menores al factor.',
  CELDA_INVALIDA_O_FORMULA: 'Hay una fórmula o una celda de tipo no admitido.',
  INSUMO_EXISTENTE_NO_SE_REEMPLAZA_NI_REABASTECE: 'El insumo ya existe: esta importación no reemplaza ni suma sus existencias.',
  IDENTIDAD_REPETIDA_EN_ARCHIVO: 'El mismo insumo aparece más de una vez en el archivo.',
  ENCABEZADO_O_HOJA_SIN_MAPEO: 'Es una fila de encabezado o pertenece a una hoja sin mapeo.',
};

export function ImportacionBodega({ importacionId, trabajoId }: { importacionId?: string; trabajoId?: string }) {
  const router = useRouter();
  const [categorias, setCategorias] = useState<{ id: string; nombre: string }[]>([]);
  const [categoriaId, setCategoriaId] = useState('');
  const [hojas, setHojas] = useState<HojaBodega[]>([hojaInicial()]);
  const [archivo, setArchivo] = useState<File | null>(null);
  const [archivoId, setArchivoId] = useState<string | null>(null);
  const [importada, setImportada] = useState<Importacion | null>(null);
  const [trabajo, setTrabajo] = useState<TrabajoBodega | null>(null);
  const [registros, setRegistros] = useState<PaginaRegistrosBodega | null>(null);
  const [seleccion, setSeleccion] = useState<string[]>([]);
  const [pagina, setPagina] = useState(1);
  const [filtro, setFiltro] = useState<EstadoFilaImportacion | ''>('');
  const [revision, setRevision] = useState(0);
  const [seguimiento, setSeguimiento] = useState(0);
  const [recarga, setRecarga] = useState(0);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [insumo, setInsumo] = useState<InsumoImportado | null>(null);
  const bloqueo = useRef(false);
  const claves = useRef(new Map<string, string>());
  const activo = trabajoActivo(trabajo);
  const esperando = ocupado || activo;
  const revisionAgotada = importada?.estado !== 'PREPROCESADA' && (trabajo?.estado === 'FALLIDO' || trabajo?.estado === 'CANCELADO');
  const seleccionadas = registros?.items.filter((r) => seleccion.includes(r.id) && !r.consolidadoEn) ?? [];

  useEffect(() => {
    const abort = new AbortController();
    api.categorias(abort.signal).then(setCategorias).catch((e) => { if (!abort.signal.aborted) setError(errorImportacion(e)); });
    return () => abort.abort();
  }, [recarga]);

  useEffect(() => {
    if (!importacionId) return;
    const abort = new AbortController();
    async function recuperar() {
      try {
        const detalle = await api.obtener(importacionId!, abort.signal);
        if (detalle.fuente !== 'INVENTARIO_BODEGA') throw new Error('La solicitud indicada no corresponde a un inventario inicial de bodega.');
        if (abort.signal.aborted) return;
        setImportada(detalle); setCategoriaId(detalle.opciones.categoriaId); setHojas(detalle.opciones.hojas);
        const pendiente = trabajoId ?? detalle.trabajoId;
        if (pendiente) {
          const estado = await api.trabajo(pendiente, abort.signal);
          if (!abort.signal.aborted) setTrabajo(estado);
        }
      } catch (e) { if (!abort.signal.aborted) setError(errorImportacion(e)); }
    }
    void recuperar();
    return () => abort.abort();
  }, [importacionId, trabajoId, recarga]);

  useEffect(() => {
    if (!importada || importada.estado !== 'PREPROCESADA') return;
    const abort = new AbortController();
    api.registros(importada.id, pagina, filtro || undefined, abort.signal).then((datos) => {
      if (!abort.signal.aborted) setRegistros(datos);
    }).catch((e) => { if (!abort.signal.aborted) setError(errorImportacion(e)); });
    return () => abort.abort();
  }, [importada?.id, importada?.estado, pagina, filtro, revision]);

  useEffect(() => {
    if (!trabajo || !trabajoActivo(trabajo) || !importada) return;
    const abort = new AbortController(); let temporizador: ReturnType<typeof setTimeout> | undefined;
    async function consultar() {
      try {
        const actual = await api.trabajo(trabajo!.id, abort.signal);
        if (abort.signal.aborted) return;
        if (trabajoActivo(actual)) { setTrabajo(actual); temporizador = setTimeout(() => void consultar(), 1500); }
        else {
          const detalle = await api.obtener(importada!.id, abort.signal);
          if (abort.signal.aborted) return;
          setImportada(detalle); setRevision((n) => n + 1); setTrabajo(actual);
          setMensaje(actual.estado === 'COMPLETADO' ? 'El trabajo terminó. Revise el resultado de cada fila: puede haber filas pendientes o fallidas.' : 'El trabajo no se completó. Actualice las filas y revise los errores antes de reintentar.');
        }
      } catch (e) { if (!abort.signal.aborted) setError(errorImportacion(e)); }
    }
    temporizador = setTimeout(() => void consultar(), 1000);
    return () => { abort.abort(); if (temporizador) clearTimeout(temporizador); };
  }, [trabajo?.id, trabajo?.estado, importada?.id, seguimiento]);

  async function ejecutar(accion: () => Promise<void>) {
    if (bloqueo.current) return;
    bloqueo.current = true; setOcupado(true); setError(''); setMensaje('');
    try { await accion(); }
    catch (e) { setError(errorImportacion(e)); }
    finally { bloqueo.current = false; setOcupado(false); }
  }
  function guardarEnlace(id: string, job?: string) {
    const q = new URLSearchParams({ id }); if (job) q.set('trabajo', job);
    router.replace(`/inventarios/bodega/importacion?${q}`, { scroll: false });
  }
  async function registrar(event: FormEvent) {
    event.preventDefault();
    await ejecutar(async () => {
      validarArchivoBodega(archivo);
      const opciones = validarMapeoBodega({ categoriaId, hojas });
      let id = archivoId;
      if (!id) { id = (await api.cargar(archivo!)).id; setArchivoId(id); }
      const creada = await api.crear(id, opciones);
      setImportada(creada);
      setMensaje(creada.advertenciaReimportacion ? 'El servidor advierte que existe una carga anterior de este archivo. Revise sus filas antes de confirmar.' : 'Archivo registrado. Ya puede solicitar la revisión de sus filas.');
      guardarEnlace(creada.id);
    });
  }
  async function procesar() {
    if (!importada) return;
    await ejecutar(async () => {
      const job = await api.procesar(importada.id); setTrabajo(job); guardarEnlace(importada.id, job.id);
    });
  }
  async function decidir(decision: 'CONFIRMAR' | 'OMITIR') {
    if (!importada || !seleccionadas.length || activo) return;
    await ejecutar(async () => {
      try {
        for (const registro of seleccionadas) {
          if (decision === 'CONFIRMAR' && !puedeConfirmar(registro)) throw new Error('Solo se pueden confirmar filas clasificadas como LISTA.');
          await api.decidir(importada.id, registro.id, decision);
        }
        setMensaje(decision === 'CONFIRMAR' ? 'Decisiones guardadas. Revise las filas y solicite su consolidación.' : 'Las filas seleccionadas quedaron omitidas.');
      } finally { setRegistros(null); setRevision((n) => n + 1); }
    });
  }
  async function consolidar() {
    if (!importada || !seleccionadas.length || activo) return;
    await ejecutar(async () => {
      if (!seleccionadas.every(puedeConsolidar)) throw new Error('Confirme primero todas las filas seleccionadas.');
      const ids = seleccionadas.map((r) => r.id).sort(); const lote = JSON.stringify([importada.id, ids]);
      if (trabajo?.estado === 'FALLIDO' || trabajo?.estado === 'CANCELADO') claves.current.delete(lote);
      const clave = claves.current.get(lote) ?? crypto.randomUUID(); claves.current.set(lote, clave);
      const job = await api.consolidar(importada.id, ids, clave); setTrabajo(job); guardarEnlace(importada.id, job.id);
    });
  }
  function cambiarPagina(n: number) { setRegistros(null); setSeleccion([]); setPagina(n); }

  return <div className={styles.root}>
    <header className={`heading ${styles.heading}`}><div><p className="eyebrow">BODEGA DE INSUMOS</p><h1>Importar inventario inicial</h1>
      <p>Seleccione el archivo, relacione sus columnas y revise las filas antes de registrar las existencias.</p></div></header>
    {error && <p role="alert" className={styles.error}>{error}</p>}
    {mensaje && <p role="status" className="notice">{mensaje}</p>}
    {importacionId && !importada ? <div className={`card ${styles.recovery}`}><p role="status">{error ? 'No se pudo recuperar la importación.' : 'Consultando la importación guardada…'}</p><div className={styles.actions}><button className="secondary" onClick={() => { setError(''); setRecarga((n) => n + 1); }}>Reintentar consulta</button><Link className="secondary" href="/inventarios/bodega/importacion">Iniciar otra importación</Link></div></div> : <form onSubmit={(event) => void registrar(event)} className={`card ${styles.card}`}>
      <h2>1. Archivo y columnas</h2>
      <fieldset disabled={esperando || !!importada}>
        <label className={`field-label ${styles.fileField}`}>Archivo XLSX (hasta 10 MB)<span className={styles.filePicker}><span className={styles.fileName}>{archivo?.name ?? 'Ningún archivo seleccionado'}</span><span className={styles.fileButton}>Seleccionar archivo</span><input type="file" accept=".xlsx" onChange={(event) => { setArchivo(event.target.files?.[0] ?? null); setArchivoId(null); }} /></span></label>
        <label className="field-label">Categoría existente<select value={categoriaId} onChange={(event) => setCategoriaId(event.target.value)} required>
          <option value="">Seleccione una categoría</option>{categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
        </select></label>
        {!categorias.length && <div className={styles.emptyCategories}><p>No hay categorías disponibles. Actualice la lista o cree una categoría desde Bodega.</p><button className="secondary" type="button" onClick={() => { setError(''); setRecarga((n) => n + 1); }}>Actualizar categorías</button></div>}
        {hojas.map((hoja, indice) => <div key={indice} className={styles.hoja}>
          <div className={styles.grid}>
            <label>Nombre exacto de la hoja<input required value={hoja.nombre} onChange={(e) => setHojas(hojas.map((h, i) => i === indice ? { ...h, nombre: e.target.value } : h))} /></label>
            <label>Fila del encabezado<input type="number" min={1} step={1} required value={hoja.filaEncabezado} onChange={(e) => setHojas(hojas.map((h, i) => i === indice ? { ...h, filaEncabezado: Number(e.target.value) } : h))} /></label>
            {CAMPOS_BODEGA.map((campo) => <label key={campo}>{etiquetas[campo]}<input aria-label={`${etiquetas[campo]}, hoja ${indice + 1}`} placeholder="Letra de columna" maxLength={2} required={campo !== 'marca'}
              value={hoja.columnas[campo] ?? ''} onChange={(e) => setHojas(hojas.map((h, i) => i === indice ? { ...h, columnas: { ...h.columnas, [campo]: e.target.value.toUpperCase() } } : h))} /></label>)}
          </div>
          {hojas.length > 1 && <button type="button" onClick={() => setHojas(hojas.filter((_h, i) => i !== indice))}>Quitar hoja {indice + 1}</button>}
        </div>)}
        <div className={styles.sheetActions}><button className="secondary" type="button" disabled={hojas.length >= 20} onClick={() => setHojas([...hojas, hojaInicial()])}>Añadir otra hoja</button></div>
        <p className={styles.helper}>Indique las columnas con letras, por ejemplo A o BC. Las cantidades deben ser números enteros.</p>
        <div className={`${styles.actions} ${styles.formActions}`}><Link className="secondary" href="/inventarios/importaciones">Volver a Importaciones</Link>
          <button className="primary" type="submit" disabled={!archivo}>Registrar archivo</button></div>
      </fieldset>
      {importada && <p>Importación registrada: <strong>{importada.estado}</strong>. El archivo y el mapeo quedan conservados.</p>}
    </form>}
    {importada && <section className={`card ${styles.card}`}>
      <h2>2. Revisar y consolidar filas</h2>
      <div className={styles.actions}><button type="button" disabled={esperando || revisionAgotada || importada.estado === 'PREPROCESADA'} onClick={() => void procesar()}>Revisar archivo</button>
        <Link href="/inventarios/bodega/importacion">Nueva importación</Link></div>
      {revisionAgotada && <p role="status">La revisión no se completó y el trabajo no admite más intentos automáticos. Revise el archivo o consulte soporte antes de iniciar otra importación.</p>}
      {trabajo && <div role="status"><p>Trabajo: <strong>{trabajo.estado}</strong> · {trabajo.progreso ?? 0} % {trabajo.errorCodigo && `· ${trabajo.errorCodigo}`}</p>
        <progress aria-label="Progreso de la importación" max={100} value={trabajo.progreso ?? 0} />
        {trabajo.correlationId && <p>Referencia de seguimiento: {trabajo.correlationId}</p>}
        <button type="button" onClick={() => { setError(''); setSeguimiento((n) => n + 1); setRevision((n) => n + 1); }}>Actualizar seguimiento</button>
      </div>}
      {importada.resumen && <p>Filas leídas: {importada.resumen.total}. {Object.entries(importada.resumen.clasificaciones).map(([estado, n]) => `${estado}: ${n}`).join(' · ')}</p>}
      {importada.estado === 'PREPROCESADA' && <>
        <label className="field-label">Clasificación<select disabled={esperando} value={filtro} onChange={(e) => { setFiltro(e.target.value as EstadoFilaImportacion | ''); cambiarPagina(1); }}>
          <option value="">Todas</option>{estados.map((estado) => <option key={estado}>{estado}</option>)}</select></label>
        <div className={styles.actions}>
          <button type="button" disabled={esperando || !registros?.items.some(puedeConfirmar)} onClick={() => setSeleccion(registros!.items.filter(puedeConfirmar).map((r) => r.id))}>Seleccionar filas listas</button>
          <button type="button" disabled={esperando || !seleccionadas.length} onClick={() => setSeleccion([])}>Limpiar selección</button>
          <button type="button" disabled={esperando || !seleccionadas.length || !seleccionadas.every(puedeConfirmar)} onClick={() => void decidir('CONFIRMAR')}>Confirmar seleccionadas</button>
          <button type="button" disabled={esperando || !seleccionadas.length} onClick={() => void decidir('OMITIR')}>Omitir seleccionadas</button>
          <button className="primary" type="button" disabled={esperando || !seleccionadas.length || !seleccionadas.every(puedeConsolidar)} onClick={() => void consolidar()}>Consolidar confirmadas seleccionadas</button>
        </div>
        <p>{seleccionadas.length} filas seleccionadas en esta página. La confirmación guarda su decisión; la consolidación crea las existencias.</p>
        {!registros ? <p role="status">Consultando filas…</p> : <>
          <div className={styles.table}><table><thead><tr><th>Seleccionar</th><th>Origen</th><th>Datos</th><th>Clasificación y motivos</th><th>Decisión</th><th>Resultado</th></tr></thead><tbody>
            {registros.items.map((r) => <tr key={r.id}>
              <td><input type="checkbox" aria-label={`Seleccionar ${r.hoja}, fila ${r.fila}`} disabled={esperando || !!r.consolidadoEn} checked={seleccion.includes(r.id) && !r.consolidadoEn}
                onChange={(e) => setSeleccion(e.target.checked ? [...seleccion, r.id] : seleccion.filter((id) => id !== r.id))} /></td>
              <td>{r.hoja}, fila {r.fila}</td><td>{String(r.valoresNormalizados.nombre ?? 'Sin nombre validado')}
                <details><summary>Ver datos de la fila</summary><pre>{JSON.stringify({ origen: r.valoresOriginales, validado: r.valoresNormalizados }, null, 2)}</pre></details></td>
              <td>{r.clasificacion}{r.motivos.map((m, i) => <p key={`${m}-${i}`}>{motivos[m] ?? m}</p>)}</td><td>{r.decision}</td>
              <td>{r.consolidadoEn ? <>Registrada el {new Date(r.consolidadoEn).toLocaleString('es-CO')}
                {typeof r.resultado?.saldoInicialNormalizado === 'number' && <p>Saldo inicial: {r.resultado.saldoInicialNormalizado}</p>}
                {r.resultado?.insumoId && <button disabled={ocupado} onClick={() => void ejecutar(async () => { setInsumo(await api.insumo(r.resultado!.insumoId!)); })}>Consultar existencias</button>}</>
                : r.errorCodigo ? `No consolidada: ${r.errorCodigo}. Puede revisar y reintentar esta fila.` : 'Sin consolidar'}</td>
            </tr>)}
            {!registros.items.length && <tr><td colSpan={6}>No hay filas para esta clasificación.</td></tr>}
          </tbody></table></div>
          <div className={styles.actions}><button disabled={esperando || pagina <= 1} onClick={() => cambiarPagina(pagina - 1)}>Anterior</button>
            <span>Página {pagina} de {Math.max(1, Math.ceil(registros.total / registros.tamano))} · {registros.total} filas</span>
            <button disabled={esperando || pagina * registros.tamano >= registros.total} onClick={() => cambiarPagina(pagina + 1)}>Siguiente</button></div>
        </>}
      </>}
    </section>}
    {insumo && <section className={`card ${styles.card}`}><h2>Existencias consultadas en Bodega</h2><p>{insumo.nombre}: <strong>{insumo.saldoNormalizado} unidades</strong>.</p>
      <p>{insumo.existenciasCerradas} presentaciones cerradas y {insumo.unidadesSueltas} unidades sueltas.</p></section>}
  </div>;
}
