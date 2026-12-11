# Informe 10 — Núcleo de activos y documentos

| Campo | Información |
| --- | --- |
| Fecha del consolidado | 07 de noviembre de 2026 |
| Responsable | Esteban Bautista |
| Rol | Monitor |
| Jornada | No especificada para este informe |
| Duración total declarada | No especificada |
| Frente | Núcleo de activos y documentos |
| Alcance | Integración del Frontend con los contratos reales del backend; conexión complementaria de Bodega con Módulos Paralelos |

Se consolida lo trabajado en este chat sobre la conexión del Núcleo con el Frontend, posterior a los avances backend del Informe 9. No se atribuyen horarios ni una distribución por franjas que no fueron indicados para esta entrega. Se distinguen implementación, pruebas de cliente con HTTP simulado y aceptación integrada pendiente. Los servicios existentes de Cosmos, Jobs, Storage y staging se consumieron; no se presentan como infraestructura creada en esta jornada.

## Propósito de la jornada

Sustituir los datos y las operaciones de demostración por recorridos que consumen los contratos existentes de documentos, fotografías, expediente técnico, responsables oficiales, inventarios, conciliación y auditoría. Conectar también las operaciones de Bodega como integración complementaria con Módulos Paralelos, conservando las reglas y autorizaciones del backend.

## Actividades realizadas

1. **Bodega y entregas.** Se conectaron existencias, búsqueda, kardex, aperturas, reabastecimientos y ajustes. Las entregas se crean como solicitudes pendientes y se confirman por separado, utilizando el mismo ID para consultar o retomar. Los saldos se muestran desde el servidor. No se repiten automáticamente escrituras después de perder una respuesta; la interfaz indica consultar saldos, kardex o entrega antes de repetir.

2. **Generación real de LAI.** Se retiró el CSV local y se conectaron solicitud de XLSX, seguimiento del trabajo, recuperación por ID y descarga autenticada. Se incorporaron aulas reales recorriendo su paginación, fecha de corte y campos administrativos explícitos. Se conservan advertencias y metadatos del generador sin presumir aprobación institucional de la plantilla.

3. **Fotografías compartidas.** Se sustituyeron los grupos y fotografías de demostración por creación real de grupos con elementos explícitos, carga y asociación de imágenes, consulta de metadatos y descarga autorizada. Las fotografías anteriores se conservan. Como no existe un catálogo público de grupos, la interfaz permite usar sus IDs reales y muestra los devueltos por el servidor.

4. **Expediente técnico.** Se retiró el expediente local duplicado y se amplió el panel real de hoja de vida con ubicación y responsable vigentes, historial por secuencia, carga y descarga de evidencias. Se conservaron edición técnica, mantenimiento y generación individual de PDF. Se añadió búsqueda y paginación para acceder a elementos fuera del primer lote de cien.

5. **Hojas de vida por aula.** Se conectaron previsualización de elegibles y excluidos, solicitud del lote, seguimiento, recuperación por ID y descarga individual de los PDF disponibles. Se muestran motivos de exclusión, errores, fecha de captura y totales. Se respeta el límite existente de cien elementos vigentes por aula y la elegibilidad sin fotografía. No se ofrece un ZIP, porque el contrato entrega resultados individuales.

6. **Responsables oficiales.** Se conectaron listado, creación y edición de profesores, versiones vigentes e históricas de inventario, filas literales, descarga del original y elementos agrupados por responsabilidad. Se conserva la independencia entre profesores responsables y usuarios Cosmos.

7. **Conciliación y depuración de responsabilidad.** Se conectaron pendientes paginados y filtrados, detalle de conflictos, fuentes candidatas, versiones, fechas, alertas y última decisión. Se incorporaron conciliación individual, resolución manual con profesor explícito y justificación, y conciliación por inventario mediante Jobs. La bandeja real se muestra en Responsables y sustituye la sección local de depuración renderizada en Importaciones. No equivale a implementar todas las decisiones por campo del staging.

8. **Importación de inventarios oficiales.** Se conectó el recorrido XLSX → staging → revisión de filas → confirmación u omisión → consolidación en borrador → publicación expresa. Incluye mapeo de hasta veinte hojas, columnas de placa y descripción, recuperación de importación y trabajo por ID, y reutilización del archivo guardado si falla el registro posterior. Solo filas LISTA se confirman; el servidor exige revisar todas las filas y consolidar las confirmadas sin errores antes de publicar. La publicación utiliza la idempotencia existente por importación y la conciliación continúa siendo una acción separada.

9. **Auditoría.** Se retiraron eventos y detalles ficticios y se conectó GET /auditoria con filtros de actor, acción, entidad, ID de entidad, correlación y fechas. Se añadieron paginación, actualización manual y detalle de valores antes/después, conservando las redacciones del servidor. Los filtros de texto son exactos; las fechas se envían con zona y se muestran en hora de Bogotá. No se inventan nombres de usuarios, IP ni un endpoint adicional de detalle.

10. **Seguridad, recuperación y documentación.** Los clientes nuevos usan API real aunque otras pantallas mantengan el modo de demostración. Se reutilizan credenciales Cosmos, errores con código/correlación y las autorizaciones existentes. No se envía actor libre desde los formularios ni se amplían permisos. Se actualizaron el plan de integración Frontend y el CHANGELOG de contratos, y se agregaron comandos focales de verificación.

## Validaciones ejecutadas

Resultados históricos de las ejecuciones realizadas durante estos bloques:

| Bloque | Pruebas totales de Frontend aprobadas | Pruebas nuevas del bloque |
| --- | --- | --- |
| Bodega y LAI | 58 | 12 |
| Fotografías y expediente | 69 | 11 |
| Hojas de vida por aula | 76 | 7 |
| Responsables y conciliación | 89 | 13 |
| Importación de profesores | 100 | 11 |
| Auditoría | 109 | 9 |

Los conteos totales son acumulados: no deben sumarse como pruebas independientes. En el cierre de Auditoría aprobaron 109 pruebas en 15 archivos con npm test, TypeScript sin emisión, ESLint dirigido a los archivos afectados y compilación de producción con npm run build. No se presenta el lint dirigido como ejecución de todo el lint del repositorio.

Las pruebas nuevas verifican contratos, cuerpos sin actor libre, autenticación, paginación, validación de entradas, separación entre solicitud y confirmación/publicación, manejo de errores y ausencia de reintentos automáticos. Simulan HTTP; no prueban por sí solas persistencia, exclusión mutua en PostgreSQL, ejecución real de workers ni descarga de archivos producidos en el entorno integrado.

Comandos disponibles desde frontend:

```text
npm test
npx tsc --noEmit --incremental false
npm run build
npm run verify:bodega-lai
npm run verify:documentos-tecnicos
npm run verify:hojas-vida-aula
npm run verify:responsables-conciliacion
npm run verify:importacion-profesores
npm run verify:auditoria
```

Los comandos focales reutilizan suites incluidas en el total; tampoco constituyen pruebas adicionales al sumarlos. En estos bloques no se ejecutaron nuevas baterías backend, migraciones, pilotos de volumen ni aceptación PostgreSQL. Para preparar y guardar este informe se consultaron los informes y la documentación; no se ejecutaron pruebas nuevas.

## Estado acumulado del módulo al cierre

Los recorridos descritos están conectados en Frontend con los contratos existentes. Se retiraron las demostraciones de las secciones intervenidas, sin declarar que todo el aplicativo haya dejado de usarlas. Los errores de red y permisos se muestran sin sustituirlos por datos ficticios.

No se modificaron reglas de elegibilidad, precedencia, concurrencia ni transiciones del Núcleo. Tampoco se crearon servicios de Plataforma ni se añadieron migraciones en estos bloques. La publicación de un inventario oficial no se interpreta como conciliación automática y el estado COMPLETADO de un trabajo no reemplaza la revisión de errores por fila o del resultado publicado.

## Métricas

| Indicador | Estado registrado |
| --- | --- |
| Última matriz documental del Núcleo | 32 entregables |
| Implementación registrada antes de estos bloques | 30/32 completos, 93,75 % |
| Aceptación suficiente registrada | 9/32, 28,13 % |
| Entregables parciales de esa matriz | 09 y 32 |
| Pruebas Frontend al cierre de Auditoría | 109 aprobadas, 15 archivos |

No se recalculó la matriz de entregables ni se aumentó su aceptación por conectar pantallas o aprobar pruebas HTTP simuladas. Los porcentajes se conservan como última referencia documental, no como una nueva auditoría de terminación. Contar entregables no equivale a medir horas, costo o esfuerzo restante.

## Pendientes y motivos

| Pendiente | Motivo y trabajo restante |
| --- | --- |
| Aceptación integrada de los recorridos conectados | Ejecutar con usuarios autorizados y datos reales; comprobar persistencia, permisos, resultados de Jobs, archivos y recuperación tras fallos. |
| Aceptación persistente del backend | Ejecutar las verificaciones protegidas en una base exclusiva confirmada. No se ejecutaron en estos bloques ni se atribuyen nuevos resultados históricos. |
| Aprobación documental institucional | Validar contenido, diseño e impresión. Sigue abierta la decisión de salida de hoja de vida frente a RF-083; producir PDF no resuelve esa aprobación. |
| Migración histórica del entregable 32 | Resolver equivalencias fiables de códigos, columnas y fechas; verificar procedencia y aceptar el recorrido antes de consolidar cargas institucionales. |
| Selección de grupos y fotografías existentes | La interfaz usa IDs reales. Un selector completo requiere una consulta autorizada de grupos que el backend actualmente no publica. |
| Evidencias específicas de mantenimiento | La carga actual adjunta evidencias al elemento; falta conectar su selección al registrar un mantenimiento. |
| Clasificación explícita del LAI desde la interfaz | El panel envía secciones vacías y conserva las advertencias del generador; no incorpora aún selección de sección por elemento. |
| Otros tipos de importación | Parte del formulario genérico conserva demostraciones. La conexión de inventarios oficiales no completa todos los orígenes. |
| Movimientos, traspasos y bajas en Frontend | Sustituir operaciones y estados locales por los contratos reales de Módulos Paralelos, coordinando el alcance. |
| Decisiones de negocio abiertas | Mantener sin cambios las políticas no aprobadas, incluida la precedencia automática de fuentes oficiales posteriores a un traspaso y las decisiones de migración aún abiertas. |

No se declaran ausentes Cosmos, Jobs, Storage ni staging: sus implementaciones se consumieron. Lo pendiente es su aceptación integrada, decisiones específicas o conexiones concretas de interfaz. La autorización de Auditoría exige administración global y AUDITORIA_CONSULTAR; profesores/conciliación conservan administración global e INVENTARIO_PROFESOR_GESTIONAR. La lectura de fotografías mantiene la política de ámbito y autor/administrador del servidor.

## Próximos pasos

1. Aceptar la importación oficial con un XLSX mixto: revisar todas las páginas, consolidar, publicar y comprobar que reconsultar/reintentar conserva una sola versión y sus originales históricos.
2. Aceptar generación y descarga de LAI y hojas de vida individuales/por aula con Cosmos, Jobs, Storage y datos reales; comprobar exclusiones y fallos parciales.
3. Conectar selección de evidencias al mantenimiento y acordar la consulta autorizada necesaria para recuperar grupos/fotografías sin introducir IDs manualmente.
4. Continuar con las pantallas de Movimientos, Traspasos y Bajas mediante sus contratos publicados, sin modificar reglas de negocio del Núcleo.
5. Mantener separados el cierre técnico de la integración, la aceptación institucional y la consolidación de datos históricos.

## Referencias

Rutas relativas al repositorio:

- backend/Informes/Nucleo/Informe 9 - Núcleo de activos y documentos.md.
- Docs/Planes/01-plan-frontend-integracion-visual.md y 02-plan-nucleo-activos-documentos.md.
- Docs/Contratos/CHANGELOG.md, 15-hoja-vida-pdf.md, 16-lote-hojas-vida-aula.md y 17-importacion-tecnicos-historicos.md.
- Docs/Nucleo/continuidad-implementacion.md, trazabilidad-rf.md y decisiones-abiertas.md.
- Docs/ModulosParalelos/consumo-bodega-y-recuperacion.md.
- frontend/src/features/inventarios/components/BodegaReal.tsx, GeneracionLaiPanel.tsx, FotografiasReales.tsx, HistorialTecnicoReal.tsx y GeneracionHojaVidaPanel.tsx.
- frontend/src/features/inventarios/components/HojasVidaAulaPanel.tsx, ResponsablesReales.tsx, ConciliacionReal.tsx, ImportacionProfesores.tsx y AuditoriaReal.tsx.
- frontend/src/features/inventarios/components/OperacionesApp.tsx, ComplementosApp.tsx y ProcesosApp.tsx.
- frontend/src/features/inventarios/api/bodegaApi.ts, laiApi.ts, archivosTecnicosApi.ts, hojasVidaApi.ts, hojasVidaAulaApi.ts, responsablesApi.ts, importacionProfesoresApi.ts y auditoriaApi.ts.
- frontend/src/features/inventarios/api/operacionesReales.test.ts, archivosTecnicosApi.test.ts, hojasVidaAulaApi.test.ts, responsablesApi.test.ts, importacionProfesoresApi.test.ts y auditoriaApi.test.ts.
- frontend/package.json.

Este informe registra los avances y límites de la integración. No acredita despliegue, aceptación institucional ni ejecución de pruebas persistentes que no se realizaron.
