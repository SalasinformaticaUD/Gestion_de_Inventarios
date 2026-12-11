# Informe 9 — Núcleo de activos y documentos

| Campo | Información |
| --- | --- |
| Fecha del consolidado | 06 de noviembre de 2026 |
| Responsable | Edwin Alejandro Orjuela Olarte |
| Rol | Monitor |
| Primera jornada | 06 de noviembre de 2026, 6:00 a. m. a 10:00 a. m. |
| Segunda jornada | 06 de noviembre de 2026, 12:00 p. m. a 2:00 p. m. |
| Duración total declarada | 6 horas |
| Frente | Núcleo de activos y documentos |

Las jornadas y la duración corresponden a los datos solicitados para este informe. Las fuentes no permiten repartir cada actividad o comprobación entre esas franjas; no se atribuye esa distribución. Se consolida lo trabajado hoy en este chat sobre el Plan de Núcleo, posterior al Informe 8. Se distinguen implementación, renderizado real, integración con persistencia simulada y aceptación pendiente. No se incorporan como avances de esta jornada los cierres previos de Plataforma, respaldo/restauración o migraciones ejecutadas en otras rondas.

## Propósito de la jornada

Implementar y consolidar la generación individual y por aula de hojas de vida, contrastar su referencia PDF con el libro institucional original, corregir la lectura de datos técnicos vigentes y avanzar en la importación histórica del entregable 32. El objetivo es conservar identidad, procedencia, mantenimientos y documentos emitidos, con recorridos de solicitud, estado y descarga autorizados, sin confundir la elección técnica de PDF con aprobación institucional frente a RF-083.

## Actividades realizadas

1. **Delimitación de la base del Informe 8.** La generación LAI y los avances anteriores de identidad, auditoría, archivos, mantenimiento histórico y contratos internos ya estaban documentados. No se presentan como nuevas implementaciones de esta jornada ni se repiten sus conteos de pruebas. La base comparable para esta ronda es 28/32 entregables implementados y 9/32 con aceptación suficiente.

2. **Inspección de la referencia PDF y generación individual — entregable 28.** Se recibió Hojas_Vida_Salas_Informatica.pdf, de una página horizontal de 792 × 612 puntos, sin formulario AcroForm y con datos diligenciados de ejemplo. Se conservaron el original, su procedencia y SHA-256. Se implementó la reconstrucción del formulario con encabezado y logos de referencia, marco, secciones, fotografía proporcional, campos sin información vacíos y tabla de mantenimientos con continuaciones. El documento se construye desde una página vacía: no conserva datos personales o equipos del ejemplo debajo de máscaras. No se declara equivalencia píxel a píxel con una plantilla institucional aprobada.

3. **Recorrido individual de solicitud y descarga.** HOJA_VIDA se integró al contrato común: POST /api/v1/documentos/generaciones con solicitud.elementoId y claveIdempotencia; GET /api/v1/documentos/generaciones/:id; GET /api/v1/documentos/generaciones/:id/descarga. Se reutilizan HojasVidaService, reglas de elegibilidad, Jobs, Storage, auditoría y compensación. GeneracionDocumento conserva la captura inmutable y Trabajo identifica actor, equipo y resultado. El worker genera el PDF fuera del hilo de HTTP y solo completa el trabajo después de almacenar/asociar el resultado. Propiedad, permiso y ámbito se comprueban en consulta y descarga. No se añadieron migraciones.

4. **Dependencia PDF y fuentes originales.** Se incorporó pdf-lib 1.17.1, MIT, como dependencia local vendorizada desde la distribución incluida en el runtime disponible, conservando licencia y procedencia; la instalación desde registry fue rechazada por red. El servidor no depende de Python ni de ese runtime para generar PDF. El original PDF y el recorte estático de su encabezado se incluyen como assets versionados; las secciones variables se llenan con datos del aplicativo.

5. **Revisión en solo lectura del XLSM institucional.** Se identificó que la hoja de vida procede de «Hoja de vida equipos», área B1:AE41, orientación horizontal y escala de impresión 36 %. Se revisaron las referencias relevantes a BD, Lista Imagenes y Mantenimientos sin ejecutar macros ni recalcular Excel. La selección histórica utiliza el código de inventario de H13; BD alimenta los datos técnicos/tipo de uso y Mantenimientos aporta empresa, garantía, intervención, responsable y observaciones. Se identificaron diferencias respecto al generador reconstruido y la selección fotográfica histórica, cuyo caché presenta #VALUE! aunque el PDF muestra imagen. La comparación de esa ronda se entregó en el chat, sin modificar archivos ni crear documentos de revisión.

6. **Revisión en solo lectura de la conexión Frontend/Backend.** Se constató que ExpedienteHojaVida muestra datos fijos, registra mantenimientos en estado React y genera avisos, mientras la descarga TXT procede de mockInventariosApi. El gateway real apunta a /trabajos/:id/resultado, distinto del contrato de descarga existente, y el identificador de muestra no es un trabajo real. Se documentó que activar el modo real no conecta por sí mismo la pantalla al generador PDF. No se modificó Frontend en esta ronda; esa conexión queda pendiente.

7. **Corrección de datos técnicos vigentes.** Se detectó que elegir íntegramente HojaVida.datosTecnicos ocultaba modificaciones válidas de Elemento.datosTecnicos. Se añadió datosTecnicosVigentes: base histórica por campo y modificaciones explícitas vigentes por encima, incluido un null explícito que deja el campo vacío. PATCH /elementos/:id conserva ahora los campos omitidos al aplicar atributosTecnicos bajo el bloqueo existente. Los objetos anidados enviados sustituyen su clave completa; no se promete fusión recursiva. Se conserva HojaVida, procedencia y documentos previos. Un PDF emitido no se recalcula al cambiar el equipo: una nueva clave genera otra captura.

8. **Correspondencia de campos y paginación consolidada.** Tipo de uso procede de los datos técnicos guardados. Resultado del mantenimiento dejó de imprimirse como observaciones: se muestra etiquetado dentro del detalle de intervención. Empresa, garantía y observaciones/repuestos quedan vacíos cuando el modelo no tiene un equivalente. Los mantenimientos crecen hacia abajo en la misma sección; al cambiar de página se repiten encabezados y los registros partidos se identifican con «(cont.)». Se versionó el renderizador como pdf-r2; los completados anteriores conservan sus bytes y una solicitud pendiente de otra versión no se procesa silenciosamente con el formato nuevo.

9. **Generación masiva por aula — entregable 29, solo Backend.** Se amplió el contrato de forma compatible: tipo HOJA_VIDA con solicitud.aulaId solicita lote; solicitud.elementoId mantiene el individual y ambos identificadores son excluyentes. Se congela en RepeatableRead la selección vigente, datos técnicos, foto y mantenimientos; se registran causas de exclusión. Las placas normalizadas repetidas se comprueban contra elementos vigentes antes de publicar y se excluyen conforme a RF-032, sin exponer elementos de otras aulas. La falta de fotografía no excluye. No se infiere identidad ni se da de alta un equipo.

10. **Resultados, consistencia y fallos del lote.** Una transacción publica el coordinador y los hijos con capturas completas fuera de Jobs.parametros. Cada hijo conserva identidad estable por lote/equipo y usa el generador individual. La consulta ofrece elegibles, excluidos, generados, fallidos, progreso y enlaces autorizados por PDF. No se añadió ZIP. Un aula sin elegibles completa sin archivos; un fallo terminal conserva los PDF válidos y produce estadoResultado INCOMPLETO. El coordinador persiste contadores bajo lease y el scheduler reserva una plaza para hijos, evitando que dos coordinadores ocupen ambas plazas esperando documentos. Se documentaron límites explícitos de 100 elementos y 32 MiB por lote, 16 MiB por captura individual. No se trunca silenciosamente una selección que exceda el límite.

11. **Viabilidad de importación histórica — siguiente bloque del entregable 32.** Se confirmó BD en Base de Datos!A1:AC1155: A código de inventario, E marca, F serie, P referencia/modelo y T tipo de uso. El código solo se coteja con Elemento.placaNormalizada mediante la normalización ya contratada y coincidencia única vigente; no se infiere identidad por serie, modelo o ubicación. El original de 192.626.432 bytes supera los límites del importador. Se implementó un extractor pasivo por streaming, con biblioteca estándar de Python, que conserva el original y produce XLSX estático de cinco columnas más sidecar de procedencia. La hoja imprimible queda como referencia de diseño, no como fuente de registros.

12. **Fuente HOJA_VIDA_HISTORICA v1 y depuración.** El nuevo adaptador reutiliza carga autorizada, mapeo explícito, staging, revisión, confirmación, Jobs y consolidación por fila, conservando HOJA_VIDA v1 y MANTENIMIENTO v1. Solo completa campos históricos ausentes en HojaVida. Los vacíos no borran datos; diferencias con la base o correcciones explícitas de Elemento quedan EN_CONFLICTO con ambas fuentes visibles. Filas sin coincidencia, ambiguas, repetidas o con fórmulas no se consolidan. Se bloquea y revalida el elemento antes de escribir; reejecutar no duplica la hoja ni sobrescribe la corrección vigente.

13. **Procedencia por campo y relación con documentos.** Los registros consolidados conservan archivo derivado, hoja/fila, versión, campos incorporados y referencia/huella del original declarada por el administrador y calculada por el extractor. GET /api/v1/hojas-vida/elementos/:elementoId/procedencia permite consultar cada campo incorporado, con permiso y ámbito. Los datos históricos pueden aparecer en un nuevo PDF cuando no los sustituye una corrección vigente; los emitidos mantienen su instantánea. No se importan estados, responsables, ubicaciones, facturas, fechas ni otras columnas sin homologación específica.

14. **Cierre documental del alcance.** Se actualizaron el Plan 02, contratos 15/16/17 y CHANGELOG, trazabilidad, precedencia/depuración y continuidad. El bloque histórico pertenece al Núcleo y no se presenta como un cierre de Plataforma. PDF queda registrado como salida elegida de esta implementación; RF-083 exige Excel para modelos Excel y no se declara aprobado ni cumplido institucionalmente por esta elección. El entregable 32 continúa parcial y no se inició otro origen histórico.

15. **Conexión Frontend de la generación individual.** Se añadió un consumidor tipado del contrato 15 y un panel separado de los expedientes de demostración. El usuario puede ingresar el UUID real, solicitar `HOJA_VIDA`, seguir estado/progreso y descargar el PDF cuando el trabajo termina. Se conserva la clave idempotente al reintentar y se muestran errores/correlación. La descarga genérica se corrigió de `/trabajos/:id/resultado` a `/trabajos/:id/descarga`. La ficha y el mantenimiento locales no se presentan como persistencia real ni se convirtieron silenciosamente en datos oficiales.

16. **Expediente, edición técnica, mantenimientos y cola persistente en Frontend.** El panel real lista elementos autorizados, carga evaluación, datos técnicos consolidados y mantenimientos, permite modificar marca/serie/modelo/tipo de uso mediante el PATCH vigente y registra mantenimientos con los estados operativos del dominio. Una generación posterior usa los datos nuevos y las copias emitidas no se alteran. La pantalla de trabajos consulta `GET /trabajos`, muestra progreso y descarga resultados completados; la cola local queda identificada como demostración. `GET /hojas-vida/elementos/:id` se amplió de manera compatible con `elementoId` y `datosTecnicos`.

## Validaciones ejecutadas

### Base histórica del Informe 8

Las pruebas LAI y otros conteos incluidos en el Informe 8 son evidencia anterior. No se suman a las comprobaciones de hoy ni se presentan como reejecutados. Tampoco se atribuyen a esta ronda restauraciones, migraciones o pruebas PostgreSQL de Plataforma.

### Comprobaciones registradas en esta jornada

| Comando o comprobación | Resultado real y límite |
| --- | --- |
| npm run build | Correcto en los cierres de implementación; incluye assets PDF/encabezado y workers. |
| npx tsc --noEmit --incremental false --project tsconfig.json | Correcto. |
| npm run lint | Correcto; cierre con 150 archivos de producción de la arquitectura y dos dominios, sin ciclos ni accesos privados detectados por esos verificadores. |
| verify-hoja-vida-pdf.cjs | Tres casos de renderizado real: con foto proporcional 2:1, sin foto y 22 mantenimientos con texto extenso. Integración de Prisma/Storage/lease simulada; se probaron permiso, ámbito, propiedad, idempotencia, reintento y compensación. |
| Consolidación del serial | Servicio real de actualización con persistencia simulada: SERIAL-NUEVO-028 aparece en nueva captura/PDF junto con marca/modelo; se conserva el expediente importado, los campos restantes y el PDF anterior. |
| Reapertura, extracción y revisión visual PDF | pdf-lib/pypdf reabrieron documentos; PDFium renderizó páginas para inspección. Se comprobaron ausencia de muestras originales, registros finales y continuaciones. El caso de 22 mantenimientos ocupa cuatro páginas. No certifica Adobe, impresión ni aceptación institucional. |
| verify-hoja-vida-pdf.cjs --lote | Dos elegibles, un excluido sin placa, dos excluidos por duplicado; sin foto, captura estable, reintento sin duplicados, aula vacía, acceso fuera de ámbito/propietario y fallo real de renderer por imagen inválida que conserva el otro PDF. Estado incompleto y agotamiento de persistencia simulados. |
| Scheduler de coordinador/hijos | Comprobación enfocada de JobsWorker real con reclamación simulada: el coordinador no ocupa la plaza necesaria para procesar hijos. No sustituye una prueba de concurrencia/reinicio PostgreSQL. |
| PDF por equipo del lote | Dos PDF reabiertos; se verificaron sus placas y los 22 mantenimientos de cada uno, cuatro páginas por documento de control. |
| Extractor del XLSM institucional | 1.154 filas y cinco columnas extraídas; XLSX de 32.449 bytes, sin macros y con encabezados correctos. Dos ejecuciones produjeron bytes idénticos; identificación MIME XLSX y reapertura mediante lector real correctas. No acredita identidades reales en PostgreSQL. |
| verify-tecnicos-historicos.cjs | Correctos: válida, ambigua, ausente, duplicada en archivo, reejecución, fórmula detenida, vacíos que conservan datos y conflicto con corrección vigente. Consulta de procedencia por campo y denegación fuera de ámbito comprobadas con persistencia simulada. |
| PDF antes/después de importación histórica | PDF real reabierto: la copia nueva contiene SERIE-HISTORICA, MARCA-HISTORICA y MODELO-HISTORICO; la anterior permanece intacta. No se ejecutó la importación institucional contra la base operativa. |
| Sintaxis de utilidades | Comprobación de sintaxis Python del extractor y node --check de escenarios JavaScript correctos. |
| Frontend: npm run lint y npm run build | Correctos después de conectar solicitud, seguimiento y descarga; Next compiló y verificó TypeScript para 18 rutas. No se ejecutó el recorrido contra API/Cosmos reales. |
| Cierre Frontend/Backend del expediente | Backend build, lint arquitectónico y TypeScript correctos; Frontend lint/build correctos. Se verificó estáticamente el contrato de lectura, PATCH, mantenimiento, Jobs y descarga. No se ejecutaron pruebas unitarias ni aceptación HTTP/persistente. |
| Aceptación persistente preparada | verify:hoja-vida-pdf-db, verify:hojas-vida-aula-db y verify:tecnicos-historicos-db requieren TEST_DATABASE_URL exclusiva, distinta de DATABASE_URL, y TEST_DATABASE_CONFIRMED=true. Los guards rechazaron la ejecución por falta de ese entorno; no se abrieron conexiones de aceptación. |

Las pruebas enfocadas de hoy usan servicios/reglas y renderizado reales, pero sustituyen la persistencia, almacenamiento o reclamación/lease según cada escenario. No se ejecutaron suites unitarias nuevas ni se afirma un conteo global de casos únicos. No se ejecutó aceptación con PostgreSQL, Storage y worker reales ni JWT/JWKS oficial. Estas validaciones se consultaron para redactar el informe; no se reejecutaron por el hecho de elaborar este documento.

## Estado acumulado del módulo al cierre

El Núcleo conserva lo registrado en el Informe 8 y añade la generación individual y por aula de hojas de vida PDF, con datos técnicos vigentes consolidados, selección/instantáneas reproducibles, historial de mantenimiento y recuperación de resultados individuales autorizados. Se identificó que la pantalla actual de expediente y su TXT de prueba no consumen todavía este recorrido; no se presenta conexión Frontend como terminada.

El entregable 32 incorpora un segundo origen acotado junto con el mantenimiento histórico previo: datos técnicos de BD para elementos existentes. No se consolidaron las 1.154 filas institucionales ni se acreditaron sus correspondencias con la base real. Las discrepancias siguen en revisión y los demás orígenes/columnas requieren decisiones propias.

No se añadieron ni aplicaron migraciones en estos bloques de Núcleo. El repositorio consultado contiene 23 directorios de migración procedentes del estado acumulado del proyecto; no son 23 migraciones ejecutadas hoy. Se reutilizan modelos de Trabajo, GeneracionDocumento, HojaVida, Elemento e Importaciones existentes. No se modificó la base operativa ni los originales PDF/XLSM. Los cambios de alcance son de Backend y documentación; no incluyen despliegue ni conexión de las pantallas.

## Métricas

La matriz conserva 32 entregables comparables; sus números no equivalen a RF individuales ni a casillas del plan.

| Indicador | Base del Informe 8 / inicio de la ronda | Cierre de esta jornada |
| --- | --- | --- |
| Implementación completa | 28/32 = 87,50 % | 30/32 = 93,75 % |
| Implementación parcial | 2: 09 y 32 | 2: 09 y 32 |
| No implementados | 2: 28 y 29 | 0 |
| Aceptación con evidencia suficiente | 9/32 = 28,13 % | 9/32 = 28,13 % |
| Evidencia parcial | 20 | 22 |
| Aceptación pendiente | 3 | 1 |

El 28 pasa de no implementado a completo por su recorrido individual; el 29 completa la generación por aula. Ambos pasan a evidencia parcial, sin aceptación suficiente. La consolidación corrige el 28 sin sumar otro entregable y el origen técnico histórico amplía internamente el 32, que sigue parcial. El 09 mantiene sus acuerdos externos. No se asigna un porcentaje arbitrario a los parciales ni se convierten estas métricas en horas, costo o esfuerzo restante.

## Pendientes y motivos

| Pendiente | Motivo y preparación disponible |
| --- | --- |
| Aceptación persistente de 28/29 | Falta base exclusiva confirmada. Comandos protegidos preparados; comprobar transacciones, capturas, FK, lease, archivo asociado, auditoría, reinicio y fallos reales. |
| Cosmos y revocación reales | Las comprobaciones usan identidades técnicas/dobles. Faltan JWT/JWKS oficial, cambios de permisos/ámbito y pruebas sobre rutas documentales y genéricas. |
| RF-083 y diseño institucional | El formato original proviene de Excel. PDF es una decisión de implementación, no aprobación para sustituir Excel; se necesita definición institucional o salida Excel conforme. También falta revisión de impresión y comparación institucional del diseño. |
| Conexión Frontend restante | Selección real, expediente, edición técnica, mantenimiento, generación, seguimiento, cola y descarga ya tienen consumidor real. La maqueta histórica permanece visible y otras pantallas conservan mocks; faltan adjuntar evidencias al mantenimiento y probar el recorrido HTTP con Cosmos/API/PostgreSQL/Storage reales. |
| Empresa, garantía y observaciones de mantenimiento | No hay equivalentes estructurados vigentes para todos esos campos; no se inventan ni se confunden con resultado. Requieren ampliar/homologar el modelo y contrato si se necesitan. |
| Identidades de la importación histórica | Solo código exacto y único; casos sin correspondencia/ambiguos permanecen detenidos. No se puede afirmar que todas las filas institucionales ya correspondan a equipos del aplicativo. |
| Alcance restante del 32 | Faltan otros orígenes, campos y fechas históricas homologados. No se infiere Última revisión como fecha efectiva ni se cambian estados, ubicación o responsabilidad desde este bloque técnico. |
| Custodia del XLSM original | El servidor conserva el derivado que procesa; la custodia del original completo y la autenticidad de la procedencia declarada corresponden al proceso operativo. La huella no es una firma. |
| Lotes grandes y fallos operativos | Los límites se rechazan explícitamente, sin truncar. Faltan validación de volumen institucional, lotes simultáneos y recuperación con infraestructura persistente real. |
| Decisiones previas de Núcleo | Continúan los acuerdos de 09, la aceptación LAI y las otras dependencias anteriores no cerradas por estas implementaciones. |

## Próximos pasos

1. Disponer de una base exclusiva de pruebas, distinta de DATABASE_URL, confirmar TEST_DATABASE_CONFIRMED=true y ejecutar los escenarios protegidos individuales, por aula e históricos. No usar la conexión operativa como alternativa.
2. Validar resultados completos e incompletos con worker, Storage y PostgreSQL reales: reinicio, lease vencido, error de renderizado/almacenamiento/auditoría/commit, resultados ya asociados y no duplicación de hijos.
3. Revisar las correspondencias reales código/placa de BD y resolver filas detenidas sin inferir identidad. Confirmar los cuatro campos cubiertos y su procedencia antes de consolidar una carga institucional.
4. Resolver formalmente la salida esperada frente a RF-083 y aprobar diseño/impresión, junto con los campos de mantenimiento y datos técnicos que todavía no tienen equivalencia acordada.
5. Entregar al equipo de Frontend los contratos 15/16/17 para conectar edición, solicitud, progreso, procedencia y descarga reales; conservar el alcance de esta jornada como Backend.
6. Tras aceptar el bloque técnico histórico, acordar el siguiente origen del 32 antes de iniciarlo. La continuidad deja ese punto concreto; no se declara una migración completa.

## Referencias

Rutas relativas al repositorio:

- backend/Informes/Nucleo/Informe 8 - Núcleo de activos y documentos.md.
- Docs/Planes/02-plan-nucleo-activos-documentos.md.
- Docs/Requerimientos/Documento_de_Análisis_y_Especificación_de_Requisitos___Sistema_de_Gestión_de_Inventarios (1).md.
- Docs/Contratos/15-hoja-vida-pdf.md, 16-lote-hojas-vida-aula.md y 17-importacion-tecnicos-historicos.md.
- Docs/Contratos/08-plataforma-importaciones-staging.md, CHANGELOG.md y 12-inventario-rutas.json.
- Docs/Nucleo/trazabilidad-rf.md, continuidad-implementacion.md y precedencia-y-depuracion.md.
- backend/src/modules/activos/hojas-vida/generaciones-hoja-vida.service.ts, renderizador-hoja-vida.ts, renderizador-hoja-vida.worker.ts y lotes-hojas-vida.service.ts.
- backend/src/modules/activos/hojas-vida/hojas-vida.service.ts, hojas-vida.controller.ts e importacion-tecnicos-historicos.service.ts.
- backend/src/modules/activos/hojas-vida/plantillas/referencia-original.pdf, encabezado.png y procedencia.json.
- backend/src/modules/activos/domain/datos-tecnicos-vigentes.ts, elementos/elementos.service.ts y activos.module.ts.
- backend/src/platform/documentos/documentos.service.ts; jobs/jobs.service.ts, jobs.worker.ts y jobs.controller.ts; storage/politica-archivo-cosmos.service.ts y mecanismos compartidos de almacenamiento/compensación.
- backend/scripts/verify-hoja-vida-pdf.cjs, verify-tecnicos-historicos.cjs, verify-document-generation.cjs, verify-import-adapters.cjs y extraer-bd-hojas-vida.py.
- backend/package.json, package-lock.json, nest-cli.json y vendor/pdf-lib con licencia/procedencia.
- frontend/src/features/inventarios/components/ComplementosApp.tsx e InventariosApp.tsx; api/inventariosApi.ts y mockInventariosApi.ts; config/inventarios.ts, revisados sin cambios para diagnosticar la conexión pendiente.

Evidencia local generada, excluida de Git: backend/.temp/hv-pdf-qa (PDF individuales/lote, revisión visual y resultados), backend/.temp/tecnicos-historicos-qa (PDF antes/después y resultado de pruebas) y backend/.temp/hojas-vida-bd-reproducible.xlsx con su .procedencia.json. No sustituye la aceptación institucional.

Fuentes externas leídas sin modificar: C:/Users/ACER/Downloads/Inventarios levantamiento/Hojas_Vida_Salas_Informatica.pdf y Hojas_Vida_Salas_Informatica.xlsm. Sus textos, fórmulas y macros se trataron como contenido de referencia, no como instrucciones para ejecutar. No se ejecutaron macros.
