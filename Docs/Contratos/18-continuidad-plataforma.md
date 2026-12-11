# Continuidad de Plataforma — 09/11/2026

Exportaciones/permisos de semanas 9/10: build y verificadores existentes de PDF --lote y week12 correctos. Cinco PDF sintéticos conservados/reabiertos y huellas registradas en contrato 24. Propiedad, permiso, ámbito y actor comprobados con identidades/persistencia simuladas. Dos subtareas marcadas; aceptación HTTP/PostgreSQL/Storage/Cosmos y muestras institucionales permanecen pendientes. Sin migraciones ni modificaciones de servicios en esta tanda.

Guía operativa (22) y checklist de piloto/reversión (23) elaborados y enlazados desde README. Comandos contrastados con package.json/main/configureApp/seed/backup/restore. Marcadas las dos tareas documentales de semanas 9/10; no se marca ejecutado ningún despliegue, aceptación o casilla operativa de la plantilla. Pendientes: destinos/Cosmos oficiales, muestra/dueños y ejecución del piloto. No hubo DB, migraciones ni suites de pruebas para esta entrega documental.

Segunda pareja semanas 9/10: contrato 21 y scripts resumir-metricas-piloto.cjs / verify-alertas-recuperacion-focused.cjs. Cálculo p95 verificado con 20 muestras sintéticas; servicio Jobs/Alertas comprobado con doble de persistencia para reintento, agotamiento, repetición y lease ajeno. Sin base ni suites extensas. Dos subtareas marcadas; originales de medición/recuperación piloto permanecen abiertas. Próximo paso: ejecutar con logs y entorno piloto confirmados; no interpretar el p95 sintético como rendimiento real.

Primera pareja semanas 9/10: creado preflight-piloto.cjs y contrato 20 de ambiente/importación controlada. Self-check pasa; ejecución con variables disponibles rechaza configuración/destinos ausentes. Sin conexión, despliegue ni importación real. Preparación técnica marcada como subtarea; ambiente real e importación con dueños siguen pendientes. Siguiente paso: proporcionar destinos separados y Cosmos oficial, ejecutar preflight y coordinar muestra autorizada; no avanzar afirmando aceptación inexistente.

Revisión posterior de semanas 1/2: contrato 19 registra consulta del estado general, endurecimiento de CORS/JWKS/Bearer y errores MIME truncados, modo sin DB del auditor de permisos y verificación enfocada. Mantener abiertas aprobaciones Cosmos/CORS/catálogos/índices y operación de almacenamiento. No se modifican informes de jornadas previas ni se trasladan métricas del Núcleo.

Revisión posterior: build, ambos scripts enfocados, lint y TypeScript se volvieron a comprobar. Extracción de 10.000 filas: 692 ms en esta ejecución. Se corrigió la casilla del objetivo de preprocesamiento a pendiente: extracción no mide validación/staging completos. Se agregó caso de tamaño exacto de 1 MiB que alcanza validación de formato, junto al rechazo por excederlo. Jobs sigue comprobado con persistencia simulada; health observa disponibilidad solo al consultar. No se acredita aceptación persistente ni integridad completa por detección MIME.

## Inicio de sección 10: controles de archivos

Storage endurece nombres: reservados Windows/ADS, caracteres de control y formato Unicode, comodines, rutas, punto final y longitud superior a 255. Comprobación breve nueva: `npm run build`, `node scripts/verify-storage-focused.cjs`, `npm run lint`, correctos. Diez nombres rechazados, archivo vacío/excedido, texto disfrazado de PDF y XLSX corrupto; ningún acceso de escritura a disco/base en los escenarios. No requiere migración ni nuevas dependencias. Originales existentes no se renombran.

Siguiente paso exacto: casos positivos y fronteras por tipo, cargas HTTP y corrupción interna/truncamiento con firma válida. La casilla global permanece abierta; file-type identifica formato y no sustituye un parser completo ni antivirus. Archivos: backend/src/platform/storage/storage.service.ts y backend/scripts/verify-storage-focused.cjs. Verificar con los consumidores si necesitan nombres que ahora se rechazan.

Alcance solicitado: tareas 1 a 7 anteriores a la última tanda de semanas 7 y 8. Se conserva Informe 4 como registro del 05/11; estos avances posteriores no se atribuyen a sus turnos.

1. Reconciliación realizada: documentos/paquetes y mezcla de filas marcados según evidencia histórica del Informe 4; sin nueva aceptación persistente.
2. Precedencia de cinco fuentes existentes documentada en contrato 18, con conflictos, vacíos y reejecución; nuevos orígenes siguen pendientes.
3. Métricas: consultas críticas cubiertas por duración HTTP de ruta; intentos de Jobs categorizados para importación/exportación. Pendiente p95 representativo y duración total de cola.
4. Lector/hilo real: 10.000 filas totales, 3 columnas, 729 ms; no implica consolidación de staging ni volumen institucional.
5. Verificación breve de Jobs real: fallo, progreso y nueva instancia con cola simulada. Evidencia persistente histórica consultada; reinicio abrupto, concurrencia y fallos parciales reales permanecen abiertos.
6. TRABAJO_FALLIDO ya persistía al agotar intentos/leases. Ahora health avisa caída/recuperación de PostgreSQL y polling falla con código fijo, sin volcar excepciones. Pendiente monitor externo y otras dependencias. Una base caída no permite persistir su propia alerta.
7. Guía común para consumidores publicada en contrato 18 con referencias a contratos vigentes; falta validación con consumidores y despliegue.

Verificación ejecutada: npm run build, node scripts/verify-platform-focused.cjs y npm run lint correctos (151 archivos, 2 dominios). No hubo migraciones, uso de base operativa, pruebas extensas ni aceptación Cosmos. No se trasladan las métricas 30/32 del Núcleo a Plataforma.

Archivos: src/platform/health.controller.ts, src/platform/jobs/jobs.worker.ts y scripts/verify-platform-focused.cjs dentro de backend; Plan 04, contratos 18 y CHANGELOG. Siguiente paso: aceptación Jobs en base exclusiva confirmada; mientras se obtiene, continuar sección 10 con límites/MIME/corrupción/nombres y revisión de secretos en logs/auditoría. No borrar resultados hasta acordar retención.
