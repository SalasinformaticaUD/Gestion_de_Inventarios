// Prueba el contrato interno en un esquema temporal sin tocar el esquema public.
require('dotenv').config();
const { randomUUID } = require('node:crypto');
const { spawnSync } = require('node:child_process');
const { mkdtemp, rm } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { isAbsolute, join, relative, resolve } = require('node:path');
const { PrismaClient } = require('@prisma/client');
const { ActivosApiService } = require('../dist/modules/activos/contracts/activos-api.service.js');
const { AuditService } = require('../dist/platform/audit/audit.service.js');
const { AlertasService } = require('../dist/platform/alertas/alertas.service.js');
const { StorageService } = require('../dist/platform/storage/storage.service.js');
const { ElementosService } = require('../dist/modules/activos/elementos/elementos.service.js');
const { HojasVidaService } = require('../dist/modules/activos/hojas-vida/hojas-vida.service.js');
const { LaiService } = require('../dist/modules/activos/lai/lai.service.js');
const { ConciliacionService } = require('../dist/modules/activos/conciliacion/conciliacion.service.js');
const { ResolverConflictosService } = require('../dist/modules/activos/conciliacion/resolver-conflictos.service.js');
const { GruposSimilaresService } = require('../dist/modules/activos/grupos-similares/grupos-similares.service.js');
const { InventariosProfesoresService } = require('../dist/modules/activos/inventarios-profesores/inventarios-profesores.service.js');

async function main() {
  const schema = `verify_activos_${randomUUID().replaceAll('-', '')}`;
  const storageRoot = await mkdtemp(join(tmpdir(), 'verify-foto-'));
  const url = new URL(process.env.DATABASE_URL);
  const admin = new PrismaClient();
  let created = false;
  try {
    await admin.$executeRawUnsafe(`CREATE SCHEMA "${schema}"`);
    created = true;
    url.searchParams.set('schema', schema);
    const migration = spawnSync(process.execPath, [require.resolve('prisma/build/index.js'), 'migrate', 'deploy'], {
      cwd: process.cwd(), env: { ...process.env, DATABASE_URL: url.toString() }, encoding: 'utf8',
    });
    if (migration.status !== 0) throw new Error(migration.stderr || migration.stdout || 'Falló migrate deploy');
    const db = new PrismaClient({ datasourceUrl: url.toString() });
    try {
      const audit = new AuditService(db);
      const storage = new StorageService(db, { get: (key) => key === 'STORAGE_ROOT' ? storageRoot : 1 },
        { puedeLeer: async () => true });
      const alertas = new AlertasService(db);
      const api = new ActivosApiService(db, audit);
      const elementos = new ElementosService(db, audit);
      const hojasVida = new HojasVidaService(db);
      const lai = new LaiService(db);
      const conciliacion = new ConciliacionService(db, audit, alertas);
      const resolverConflictos = new ResolverConflictosService(db, api, audit, alertas);
      const gruposSimilares = new GruposSimilaresService(db, audit);
      const inventariosProfesores = new InventariosProfesoresService(db, audit);
      const origen = await db.ubicacion.create({ data: { nombre: 'Origen', tipo: 'AULA' } });
      const destino = await db.ubicacion.create({ data: { nombre: 'Destino', tipo: 'AULA' } });
      const profesor1 = await db.profesorResponsable.create({ data: { nombre: 'Profesor 1' } });
      const profesor2 = await db.profesorResponsable.create({ data: { nombre: 'Profesor 2' } });
      const elemento = await db.elemento.create({ data: {
        nombre: 'Activo de verificación', placa: 'HV-001', placaNormalizada: 'HV001', ubicacionActualId: origen.id,
        estadoAdministrativo: 'VIGENTE', estadoOperativo: 'FUNCIONANDO',
        estadoObsolescencia: 'NO_DETERMINADA', estadoUbicacion: 'EN_UBICACION',
        estadoResponsabilidad: 'CONFIRMADO',
      } });
      await db.asignacionUbicacion.create({ data: {
        elementoId: elemento.id, ubicacionId: origen.id, fuente: 'ALTA', fuenteId: elemento.id, actorId: 'prueba',
      } });
      await db.asignacionResponsable.create({ data: {
        elementoId: elemento.id, profesorResponsableId: profesor1.id, estado: 'CONFIRMADO',
        fuente: 'ALTA', fuenteId: elemento.id, actorId: 'prueba',
      } });
      const observacion = await elementos.agregarObservacion(elemento.id, { texto: 'Revisado', actorId: 'prueba' });
      const png = Buffer.from('89504e470d0a1a0a0000000d4948445200000001000000010802000000', 'hex');
      const archivoEvidencia = await storage.guardar({ tipo: 'EVIDENCIA', contenido: png, nombreOriginal: 'prueba.png', autorId: 'prueba' });
      const evidencia = await elementos.agregarEvidencia(elemento.id, {
        referenciaAlmacenamiento: archivoEvidencia.id, nombre: 'prueba.png', mime: 'image/png', actorId: 'prueba',
      });
      const verificacion = await elementos.verificarFisicamente(elemento.id, {
        ubicacionObservadaId: origen.id, estadoAdministrativo: 'VIGENTE', estadoOperativo: 'FUNCIONANDO',
        estadoObsolescencia: 'NO_DETERMINADA', estadoUbicacion: 'EN_UBICACION',
        estadoResponsabilidad: 'CONFIRMADO', evidenciaIds: [evidencia.id], actorId: 'prueba',
      });
      await api.cambiarEstadoUbicacion({ elementoId: elemento.id, estadoDestino: 'EN_TRANSITO', fuenteId: 'm1', actorId: 'prueba' });
      await api.cambiarUbicacion({
        elementoId: elemento.id, ubicacionOrigenEsperadaId: origen.id, ubicacionDestinoId: destino.id,
        fuente: 'MOVIMIENTO_INTERNO', fuenteId: 'm1', actorId: 'prueba',
      });
      await new Promise((resolve) => setTimeout(resolve, 10));
      const fechaFirmada = new Date();
      const traspaso = await db.traspasoResponsabilidad.create({ data: {
        profesorEntregaId: profesor1.id, profesorRecibeId: profesor2.id,
        fechaEfectivaFirmada: fechaFirmada, estado: 'APLICADO', actorId: 'prueba',
      } });
      await api.cambiarResponsabilidad({
        elementoId: elemento.id, profesorResponsableAnteriorId: profesor1.id,
        profesorResponsableDestinoId: profesor2.id, estadoResponsabilidad: 'CONFIRMADO',
        fuente: 'TRASPASO', fuenteId: traspaso.id, actorId: 'prueba', fechaEfectiva: fechaFirmada,
      });
      const hojaVidaActual = await hojasVida.elemento(elemento.id);
      if (!hojaVidaActual.evaluacion.elegible || hojaVidaActual.documento?.ubicacionActual !== 'Destino' ||
          hojaVidaActual.documento.profesorResponsable !== 'Profesor 2' || hojaVidaActual.documento.fotografia !== '') {
        throw new Error('La hoja de vida no refleja ubicación y responsable vigentes');
      }
      const inventarioAnterior = await db.inventarioProfesor.create({ data: {
        profesorResponsableId: profesor1.id, version: 1, referenciaArchivo: 'prueba-anterior',
        fechaFuente: new Date(fechaFirmada.getTime() - 86_400_000), autorId: 'prueba',
        filas: { create: { numeroFila: 1, placa: 'HV-001', placaNormalizada: 'HV001', descripcionLiteral: 'Descripción oficial' } },
      } });
      const decisionPosterior = await conciliacion.conciliar(elemento.id, 'prueba');
      if (decisionPosterior.reglaAplicada !== 'TRASPASO_FIRMADO_POSTERIOR' || decisionPosterior.modificado) {
        throw new Error('El inventario anterior desplazó un traspaso firmado posterior');
      }
      await new Promise((resolve) => setTimeout(resolve, 10));
      await db.inventarioProfesor.update({ where: { id: inventarioAnterior.id }, data: { vigenteHasta: new Date() } });
      await db.inventarioProfesor.create({ data: {
        profesorResponsableId: profesor1.id, version: 2, referenciaArchivo: 'prueba-posterior',
        fechaFuente: new Date(), autorId: 'prueba',
        filas: { create: { numeroFila: 1, placa: 'HV-001', placaNormalizada: 'HV001', descripcionLiteral: 'Descripción posterior' } },
      } });
      const decisionConflicto = await conciliacion.conciliar(elemento.id, 'prueba');
      if (decisionConflicto.reglaAplicada !== 'CONFLICTO_TEMPORAL_PENDIENTE' || decisionConflicto.modificado) {
        throw new Error('El conflicto temporal modificó automáticamente la responsabilidad');
      }
      await conciliacion.conciliar(elemento.id, 'prueba');
      const alertasTemporales = await db.alertaCondicion.count({ where: {
        recursoId: elemento.id, tipo: 'CONFLICTO_TEMPORAL', estado: 'ABIERTA',
      } });
      if (alertasTemporales !== 1) throw new Error('La reejecución duplicó la alerta temporal');
      const conflictoConsultable = await conciliacion.conflicto(elemento.id);
      if (conflictoConsultable.ultimaDecision?.valoresDespues?.reglaAplicada !== 'CONFLICTO_TEMPORAL_PENDIENTE' ||
          conflictoConsultable.elemento.asignacionesResponsable[0]?.profesorResponsable?.id !== profesor2.id) {
        throw new Error('La consulta de conflicto no explica la decisión temporal vigente');
      }
      const laiSinFuente = await lai.previsualizar(destino.id, new Date());
      const filaLai = laiSinFuente.filas.find((fila) => fila.placa.valor === 'HV-001');
      if (filaLai?.descripcion.valor !== '' || !laiSinFuente.advertencias.some((advertencia) =>
        advertencia.codigo === 'DESCRIPCION_OFICIAL_NO_DISPONIBLE' && advertencia.filas.includes(filaLai.numero))) {
        throw new Error('El LAI inventó una descripción oficial para un responsable sin fuente aplicable');
      }
      const elementoPendiente = await db.elemento.create({ data: {
        nombre: 'Activo pendiente', placa: 'MAN-001', placaNormalizada: 'MAN001',
        ubicacionActualId: destino.id, estadoAdministrativo: 'VIGENTE',
        estadoOperativo: 'NO_VERIFICADO', estadoObsolescencia: 'NO_DETERMINADA',
        estadoUbicacion: 'EN_UBICACION', estadoResponsabilidad: 'PENDIENTE',
      } });
      await conciliacion.conciliar(elementoPendiente.id, 'prueba');
      const alertaPendiente = await db.alertaCondicion.findUniqueOrThrow({
        where: { clave: `conciliacion:${elementoPendiente.id}:RESPONSABLE_SIN_COINCIDENCIAS` },
      });
      if (alertaPendiente.estado !== 'ABIERTA') throw new Error('No se creó la alerta por falta de coincidencias');
      const resolucion = await resolverConflictos.resolver(elementoPendiente.id, {
        profesorResponsableId: profesor2.id, justificacion: 'Acta revisada', actorId: 'prueba',
      });
      const decisionManual = await conciliacion.conciliar(elementoPendiente.id, 'prueba');
      if (resolucion.estado !== 'CONFIRMADO' || decisionManual.reglaAplicada !== 'RESOLUCION_MANUAL_EXISTENTE' ||
          decisionManual.modificado || decisionManual.profesorResponsableId !== profesor2.id) {
        throw new Error('La resolución manual no se conservó en la conciliación');
      }
      const alertaResuelta = await db.alertaCondicion.findUniqueOrThrow({ where: { id: alertaPendiente.id } });
      if (alertaResuelta.estado !== 'RESUELTA' || alertaResuelta.resueltaPor !== 'prueba') {
        throw new Error('La resolución manual no cerró la alerta');
      }
      const grupo = await gruposSimilares.crear('Equipos similares', [elemento.id, elementoPendiente.id]);
      const archivoFoto = await storage.guardar({
        tipo: 'FOTOGRAFIA', contenido: png, nombreOriginal: 'equipo.png', autorId: 'prueba',
      });
      await gruposSimilares.agregarFotografia(grupo.id, {
        referenciaAlmacenamiento: archivoFoto.id, nombre: 'equipo.png', mime: 'image/png', actorId: 'prueba',
      });
      await gruposSimilares.agregarFotografia(grupo.id, {
        referenciaAlmacenamiento: archivoFoto.id, nombre: 'equipo.png', mime: 'image/png', actorId: 'prueba',
      });
      const [hoja1, hoja2, fotografiasGrupo] = await Promise.all([
        hojasVida.elemento(elemento.id), hojasVida.elemento(elementoPendiente.id),
        db.fotografia.count({ where: { grupoElementosSimilaresId: grupo.id } }),
      ]);
      const imagenLeida = await storage.leer(archivoFoto.id, 'prueba');
      if (fotografiasGrupo !== 1 || hoja1.documento?.fotografia !== archivoFoto.id ||
          hoja2.documento?.fotografia !== archivoFoto.id || !imagenLeida.contenido.equals(png)) {
        throw new Error('La fotografía compartida se duplicó o no llegó a ambas hojas de vida');
      }
      const loteHojasVida = await hojasVida.previsualizarLote(destino.id);
      if (loteHojasVida.documentos.length !== 2 || loteHojasVida.excluidos.length !== 0 ||
          loteHojasVida.documentos.some((item) => item.documento.fotografia !== archivoFoto.id)) {
        throw new Error('La previsualización por aula no incluyó una hoja por elemento elegible');
      }
      const mantenimientoHistorico = await db.mantenimiento.create({ data: {
        elementoId: elemento.id, tipo: 'PREVENTIVO', descripcion: 'Limpieza de prueba',
        responsable: 'Técnico', resultado: 'Operativo', realizadoEn: new Date(),
      } });
      const historialCompleto = await elementos.historial(elemento.id);
      if (!historialCompleto.some((evento) => evento.tipo === 'RESPONSABILIDAD' &&
          evento.profesorResponsable?.id === profesor2.id) ||
          !historialCompleto.some((evento) => evento.tipo === 'MANTENIMIENTO' &&
            evento.id === mantenimientoHistorico.id)) {
        throw new Error('El historial no incluye responsabilidad o mantenimiento');
      }
      await api.cambiarVigencia(elemento.id, false, 'b1', 'prueba');
      const [actual, ubicaciones, responsables, historia, auditoria, evidenciaVinculada] = await Promise.all([
        db.elemento.findUniqueOrThrow({ where: { id: elemento.id } }),
        db.asignacionUbicacion.findMany({ where: { elementoId: elemento.id }, orderBy: { vigenteDesde: 'asc' } }),
        db.asignacionResponsable.findMany({ where: { elementoId: elemento.id }, orderBy: { vigenteDesde: 'asc' } }),
        db.estadoHistoricoElemento.findMany({ where: { elementoId: elemento.id } }),
        db.auditoriaEvento.findMany({ where: { entidad: 'Elemento', entidadId: elemento.id } }),
        db.evidencia.findUniqueOrThrow({ where: { id: evidencia.id } }),
      ]);
      if (actual.estadoAdministrativo !== 'DADO_DE_BAJA' || actual.ubicacionActualId !== destino.id ||
          ubicaciones.length !== 2 || ubicaciones[0].vigenteHasta?.getTime() !== ubicaciones[1].vigenteDesde.getTime() ||
          responsables.length !== 2 || responsables[0].vigenteHasta?.getTime() !== fechaFirmada.getTime() ||
          responsables[1].vigenteDesde.getTime() !== fechaFirmada.getTime() || historia.length !== 5 ||
          auditoria.length !== 5 || evidenciaVinculada.verificacionId !== verificacion.id || !observacion.id) {
        throw new Error('El flujo dejó estados o intervalos incoherentes');
      }
      const auditoriaSemana2 = await db.auditoriaEvento.count({ where: { entidadId: { in: [observacion.id, evidencia.id] } } });
      if (auditoriaSemana2 !== 2) throw new Error('Falta auditoría de observación o evidencia');
      const decisiones = await db.auditoriaEvento.count({ where: { entidad: 'Conciliacion', entidadId: elemento.id } });
      if (decisiones !== 3) throw new Error('Falta trazabilidad de decisiones de conciliación');
      const profesorArchivo = await db.profesorResponsable.create({ data: { nombre: 'Profesor archivo' } });
      const archivoImportacion = await storage.guardar({
        tipo: 'IMPORTACION', contenido: png, nombreOriginal: 'inventario.png', autorId: 'prueba',
      });
      const archivoId = archivoImportacion.id;
      const inventarioArchivado = await inventariosProfesores.registrar({
        profesorResponsableId: profesorArchivo.id, referenciaArchivo: archivoId,
        fechaFuente: new Date('2026-10-01T00:00:00.000Z'), actorId: 'prueba',
        filas: [{ numeroFila: 1, placa: 'ARCH-001', descripcionLiteral: '  Descripción literal  ' }],
      });
      const importAuditada = await db.auditoriaEvento.count({ where: { accion: 'IMPORT', entidad: 'InventarioProfesor', entidadId: inventarioArchivado.id } });
      const [inventarioConArchivo, originalLeido] = await Promise.all([
        db.inventarioProfesor.findUniqueOrThrow({ where: { id: inventarioArchivado.id }, select: { archivoOriginalId: true } }),
        storage.leer(archivoId, 'prueba'),
      ]);
      if (inventarioArchivado.version !== 1 || inventarioArchivado.referenciaArchivo !== archivoId ||
          inventarioConArchivo.archivoOriginalId !== archivoId || !originalLeido.contenido.equals(png) || importAuditada !== 1) {
        throw new Error('El inventario oficial no conservó la referencia almacenada y su auditoría');
      }
      const elementosVersionados = await Promise.all(['ARCH-001', 'ARCH-002', 'ARCH-003'].map((placa) =>
        db.elemento.create({ data: {
          nombre: `Activo ${placa}`, placa, placaNormalizada: placa.replace('-', ''),
          ubicacionActualId: destino.id, estadoAdministrativo: 'VIGENTE',
          estadoOperativo: 'NO_VERIFICADO', estadoObsolescencia: 'NO_DETERMINADA',
          estadoUbicacion: 'EN_UBICACION', estadoResponsabilidad: 'PENDIENTE',
        } })));
      const inventarioVersion2 = await inventariosProfesores.registrar({
        profesorResponsableId: profesorArchivo.id, referenciaArchivo: archivoId,
        fechaFuente: new Date('2026-10-02T00:00:00.000Z'), actorId: 'prueba',
        filas: [{ numeroFila: 1, placa: 'ARCH-002', descripcionLiteral: 'Versión 2' }],
      });
      const conciliacionVersion2 = await conciliacion.conciliarInventario(inventarioVersion2.id, 'prueba');
      if (conciliacionVersion2.procesados !== 2) throw new Error('La versión 2 no reconsideró placas añadidas y retiradas');
      const inventarioVersion3 = await inventariosProfesores.registrar({
        profesorResponsableId: profesorArchivo.id, referenciaArchivo: archivoId,
        fechaFuente: new Date('2026-10-03T00:00:00.000Z'), actorId: 'prueba',
        filas: [{ numeroFila: 1, placa: 'ARCH-003', descripcionLiteral: 'Versión 3' }],
      });
      const conciliacionVersion3 = await conciliacion.conciliarInventario(inventarioVersion3.id, 'prueba');
      const auditoriasPrimeraPlaca = await db.auditoriaEvento.count({
        where: { entidad: 'Conciliacion', entidadId: elementosVersionados[0].id },
      });
      if (conciliacionVersion3.procesados !== 2 || auditoriasPrimeraPlaca !== 1) {
        throw new Error('La versión 3 volvió a procesar una placa de historial antiguo');
      }
      console.log('Núcleo verificado en PostgreSQL: observación, evidencia, verificación, movimiento, traspaso, precedencia temporal, resolución manual, fotografía compartida, hoja de vida vigente, baja, historia y auditoría');
    } finally {
      await db.$disconnect();
    }
  } finally {
    if (created) await admin.$executeRawUnsafe(`DROP SCHEMA "${schema}" CASCADE`);
    await admin.$disconnect();
    const destino = resolve(storageRoot);
    const relativo = relative(resolve(tmpdir()), destino);
    if (!relativo || relativo.startsWith('..') || isAbsolute(relativo)) throw new Error('Ruta temporal fuera del directorio permitido');
    await rm(destino, { recursive: true, force: true });
  }
}

main().catch((error) => { console.error(error.message); process.exitCode = 1; });
