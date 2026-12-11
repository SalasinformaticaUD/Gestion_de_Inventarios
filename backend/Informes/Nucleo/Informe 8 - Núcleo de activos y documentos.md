# Informe 8 — Núcleo de activos y documentos

| Campo | Información |
| --- | --- |
| Fecha del consolidado | 04 de noviembre de 2026 |
| Responsable | Edwin Alejandro Orjuela Olarte |
| Rol | Monitor |
| Primera jornada | 03 de noviembre de 2026, 4:00 p. m. a 8:00 p. m. |
| Segunda jornada | 04 de noviembre de 2026, 6:00 a. m. a 10:00 a. m. |
| Duración total declarada | 8 horas |
| Frente | Núcleo de activos y documentos |

Las jornadas y la duración corresponden a los datos solicitados para este informe. Las fuentes no permiten repartir cada actividad o prueba entre esas franjas; no se atribuye esa distribución. Se consolida el avance posterior al Informe 7 y se distingue la implementación LAI de esta ejecución del trabajo previo documentado. El informe se redactó después de implementar, comprobar y actualizar la documentación del LAI.

## Propósito de la jornada

Consolidar el cierre técnico posterior al Informe 7, registrar el avance real de autorizaciones, auditoría, archivos, contratos internos e importación histórica y producir por primera vez un LAI XLSX a partir del único formato 306 recibido. El objetivo es dejar un recorrido revisable de solicitud, generación, conservación y descarga, sin confundir pruebas con persistencia simulada con aceptación integral ni presumir aprobación institucional de la referencia.

## Actividades realizadas

1. **Separación de la base del Informe 7.** Ese informe ya incluía autorización de lecturas de elementos y ubicaciones, protección de previsualizaciones de LAI/hoja de vida, paginación por ámbito y verificaciones del dominio/historial. No se presentan como funcionalidades nuevas de este consolidado. Sus pruebas de PostgreSQL y migraciones son resultados históricos, no ejecuciones nuevas.

2. **Autorización de escrituras, actor y auditoría — trabajo previo documentado.** Las escrituras de elementos, observaciones, evidencias y verificaciones usan permisos del catálogo y actor JWT. Los ámbitos se comprueban dentro de la transacción después del bloqueo; la ubicación observada también se autoriza. Persona B mantiene el permiso global INVENTARIO_PROFESOR_GESTIONAR; mantenimientos y grupos comprueban los elementos afectados. Ubicaciones incorpora auditoría transaccional. En la ronda inmediatamente anterior, profesores y mantenimiento completaron actor autenticado y valores auditados: alta de mantenimiento incluso sin transición y correcciones sin duplicar historia. Responsable técnico y actor siguen separados. El modo local compatible no constituye autenticación productiva.

3. **RF-012 y calidad — trabajo previo documentado.** La bandeja de depuración aplica severidad y estado de revisión antes de contar/paginar, valida filtros y mantiene orden determinista; la lectura de alertas, página y detalle comparte RepeatableRead. Se corrigieron errores de tipado en pruebas y firmas de montaje E2E. Se preparó verify:activos-auth-db-e2e, que exige base exclusiva, TEST_DATABASE_URL y TEST_DATABASE_CONFIRMED=true, sin alternativa a DATABASE_URL. Esta preparación no acredita ejecución persistente de los nuevos casos.

4. **Aislamiento con ActivosApi — trabajo previo documentado.** Se publicaron consultas de catálogos profesoresPorIds/ubicacionesPorIds y lectura de resumen sin bloqueo para vistas. Bajas, Traspasos y Movimientos usan los contratos manteniendo sus respuestas y transacciones; la revisión registrada de módulos paralelos no dejó accesos directos identificados a tablas del Núcleo. No se volvió a modificar esos consumidores para el generador LAI.

5. **Archivos autorizados — trabajo previo documentado.** Evidencias disponen de carga multipart, consulta y descarga por elemento; originales oficiales se consultan por versión con propiedad; fotografías se cargan y descargan por grupo conservando ámbitos y asociación compartida. Las políticas de Storage comprueban autoría/administración y asociación real. Los trabajos persistentes de recuperación reservan intención antes del disco para evidencias/fotos, recuperan leases vencidos, limitan reintentos y generan alerta al agotarse. FK Restrict protege archivos asociados y ENOENT es idempotente. No se promete atomicidad disco/PostgreSQL.

6. **Búsqueda exacta por identificador — trabajo previo documentado.** GET /elementos admite UUID en buscar junto con búsquedas existentes por nombre/placa y filtros/ámbitos. Solo se añade predicado de UUID cuando la sintaxis es válida. La prueba PostgreSQL correspondiente quedó preparada, no ejecutada en esta nueva ronda.

7. **Importación de mantenimientos y procedencia — trabajo previo inmediato.** La fuente MANTENIMIENTO v1 reutiliza el XLSX autorizado, staging, confirmación y consolidación por fila. Solo elementos existentes vigentes, por UUID o placa normalizada exacta y concordante; los casos inválidos quedan en revisión. No crea activos, no aplica estados históricos al estado operativo actual ni deduplica por fecha. crearEnTransaccion conserva mantenimiento, auditorías y resultado en la transacción recibida. GET /mantenimientos/:id/procedencia devuelve archivo/registro/hoja/fila; la previsualización de hoja de vida conserva mantenimientoId para consultarla. Otros orígenes de migración siguen pendientes.

8. **Análisis del formato LAI — esta ejecución.** El único XLSX recibido tiene cinco hojas: GIF-PR-003-FR-004, Mobiliario, Hoja1, HV y DATOS. La principal tiene 11 columnas A:K, tres secciones, firmas y 43 combinadas. Equipos comienza en 17, mobiliario en 79 y EPC en 135. Hay fórmulas de ejemplo contra HV y datos personales/equipos del aula de muestra. La versión literal del encabezado es 1.1. El original no se modificó; su SHA256 coincide con la copia de referencia: 17B3A3A2CEE815732F042238533D8241F7D7FF73C9E748BC73048FF62E539F36. La fecha de aprobación escrita en el formato no demuestra aprobación institucional de esta integración.

9. **Generación real del LAI — esta ejecución.** Se implementaron POST /api/v1/lai/generaciones (202), GET /api/v1/lai/generaciones/:id y GET /api/v1/lai/generaciones/:id/descarga. Exigen identidad, DOCUMENTO_LAI_GENERAR, aula y propiedad del trabajo. La clave idempotente reutiliza la solicitud; si cambian los parámetros devuelve 409. Se reutilizan Jobs y Storage reales del proyecto: el handler LAI_GENERAR selecciona datos, produce XLSX con ExcelJS, guarda DOCUMENTO y asocia resultado y auditoría bajo lease. El worker no declara éxito antes de existir resultado almacenado. Las descargas genéricas también comprueban permiso LAI y aula, evitando que otro permiso documental eluda el ámbito.

10. **Instantánea y trazabilidad — esta ejecución.** LaiService.capturar obtiene DTO, identidad de filas y nombre del aula en la misma lectura RepeatableRead. GeneracionLai conserva instantánea, tipo/versión/huella de plantilla y fechas; Trabajo conserva solicitud, actor, corte, filtros y estado/correlación. La instantánea permite reintentar sin cambiar el inventario seleccionado y evita exceder el contrato de 64 KiB de parámetros de Jobs. Se añadió la migración 20261104090000_generacion_lai con FK Restrict a Trabajo. No se modifican ubicación, responsabilidad, precedencia ni transiciones para exportar.

11. **Llenado y preservación del formato — esta ejecución.** El renderizador mantiene cinco hojas, secciones, columnas, estilos, combinadas, dimensiones, logos y configuración portable de impresión. Placa se imprime como texto en A, descripción del DTO en C, nombre operativo en D y responsable confirmado en G. Los campos sin fuente quedan vacíos; administrativos y clasificación se reciben explícitamente, sin inferir nombres o categorías. Sin clasificación, el elemento aparece en EPC. Se limpian datos de ejemplo y firmas personales; no se inventa una comprobación Físico/ARKA/ERP. Se reemplazan las fórmulas del ejemplo por datos seleccionados; no había totales agregados que reproducir. Las advertencias se conservan en metadatos sin excluir elementos ni bloquear por falta de placa/responsable. No se imprime el ID interno. Descripciones extensas usan continuaciones sin recortar texto ni repetir placa.

12. **Compatibilidad del Excel y documentación — esta ejecución.** El PNG original permite representar como dibujo la imagen en celda cuyo caché era #VALUE!. ExcelJS no conserva el driver binario de impresora ni anotaciones modernas; esta adaptación se documenta expresamente, manteniendo márgenes, orientación y ajuste de impresión portables. Se retira el autofiltro del bloque de ejemplo. Se actualizan plan, contratos, trazabilidad, decisiones y continuidad antes de redactar este informe. No se reconstruyen formatos de hoja de vida, no se aprueban políticas externas y no se crean dependencias nuevas.

## Validaciones ejecutadas

### Resultados históricos posteriores al Informe 7

Los siguientes conteos proceden de continuidad y documentación previa. No se repitieron íntegramente en esta ejecución ni se suman como un conteo global de pruebas únicas:

| Evidencia documentada | Resultado y límite |
| --- | --- |
| Autorización/RF-012 y correcciones de tipos | Registro de 36/36 unitarias relacionadas, 13/13 E2E simuladas y lint/tipos correctos. Verificador PostgreSQL rechazó conexión por falta de base exclusiva confirmada. |
| Evidencias HTTP | Registro de 34/34 unitarias y 3/3 E2E simuladas. No acreditan el recorrido integral PostgreSQL/Cosmos. |
| Originales y fotografías | Registro de 8/8 unitarias de originales, 11/11 relacionadas con fotografías y 3/3 E2E simuladas; hubo comprobaciones puntuales posteriores. |
| Búsqueda por UUID y consumidores | Registro de 25/25 unitarias de Elementos y 19/19 de contratos/consumidores. La prueba UUID PostgreSQL quedó preparada. |
| Recuperación persistente de archivos | Registro de 21/21 pruebas puntuales con disco temporal y Prisma simulado. Reinicio, FK y commit reales pendientes. |
| Actor y adaptador de mantenimientos | Último cierre previo: 47/47 pruebas en 7 suites, 29 casos nuevos, tipos y lint correctos. XLSX real en memoria, persistencia/lease simulados. |

### Comprobaciones de esta ejecución LAI

| Comando o comprobación | Resultado real |
| --- | --- |
| npm run verify:nucleo-lai — unitarias | 18/18 correctas, 4 suites; 7 casos nuevos del renderizador y validación de solicitud. |
| npm run verify:nucleo-lai — E2E relacionadas | 14/14 correctas, 2 suites; 5 casos nuevos del recorrido y 9 de autorización existente. |
| npx tsc --noEmit --incremental false --project tsconfig.json | Correcto. |
| npm run lint | Correcto en la ejecución final, incluidos límites entre módulos. |
| npm run build | Correcto; plantilla y PNG incluidos en dist/modules/activos/lai/plantillas. |
| npx --no-install prisma validate | Esquema válido. |
| npx --no-install prisma generate | Falló en los dos intentos desde backend: EPERM al renombrar query_engine-windows.dll.node. No se detuvieron procesos de otros miembros. Tipos reconocen el modelo y el build pasa; no equivale a regeneración limpia del motor. |
| Reapertura de XLSX | Correcta con ExcelJS para 0, 3 y 160 elementos, tres secciones y descripciones con continuaciones. Se comprueban contenido literal, campos vacíos, placas textuales y ausencia de datos del ejemplo/ID interno. |
| Vista del resultado | Se generó desde código compilado y se inspeccionó una vista PNG de A1:K37. El importador visual convierte blancos/cadenas numéricas; se restauraron esos valores solo en la vista en memoria. No se modificó el XLSX para esa vista. No acredita impresión Excel nativa. |
| PostgreSQL, migraciones y Cosmos/JWKS reales | No ejecutados: no existe base exclusiva confirmada disponible para esta ronda. No se usó DATABASE_URL ni se ejecutaron pilotos. |

Las E2E nuevas recorren HTTP, servicio de generaciones, JobsService, renderizador, StorageService/política y disco temporal reales. Sustituyen Prisma, captura de datos, verificación criptográfica del JWT y reclamo del worker/lease. Prueban solicitud/descarga, permisos, propiedad, advertencias, idempotencia y fallo de Storage sin éxito prematuro; no demuestran transacciones/FK/recuperación tras reinicio con PostgreSQL. Las pruebas iniciales fallidas detectaron residuos de fórmulas compartidas y un parser binario de la E2E; ambos se corrigieron antes de la ejecución final. No se ocultan como resultados aprobados ni permanecen como fallos finales.

## Estado acumulado del módulo al cierre

El Núcleo conserva dominio, CRUD, historia secuenciada, verificación y auditoría, catálogos, inventarios oficiales versionados, conciliación y depuración, contratos de consumidores, archivos autorizados, fotografías y mantenimiento. Se añade generación LAI real sobre la referencia recibida, con instantánea y resultado consultable. Los datos institucionales no disponibles se dejan vacíos; la generación no certifica firmas, cotejos externos ni aprobación del formato.

El repositorio contiene 20 directorios de migraciones después de añadir la nueva de LAI. Este conteo describe archivos existentes, no 20 migraciones ejecutadas durante la ronda. No se modificaron reglas de estado/precedencia ni se realizaron commits, push o reestructuración Git.

## Métricas

La matriz conserva 32 entregables comparables; sus números no equivalen a RF individuales ni a casillas del plan.

| Indicador | Base previa a esta ejecución | Cierre de esta ejecución |
| --- | --- | --- |
| Implementación completa | 27/32 = 84,38 % | 28/32 = 87,50 % |
| Implementación parcial | 2: 09 y 32 | 2: 09 y 32 |
| No implementados | 3: 26, 28 y 29 | 2: 28 y 29 |
| Aceptación con evidencia suficiente | 9/32 = 28,13 % | 9/32 = 28,13 % |
| Evidencia parcial | 19 | 20 |
| Aceptación pendiente | 4 | 3 |

El 26 completa su implementación de generación/conservación/descarga y pasa de evidencia pendiente a parcial por las comprobaciones HTTP/XLSX/disco con persistencia simulada. No recibe aceptación suficiente. El 09 conserva decisiones externas y el 32 permanece parcial por cubrir solo mantenimiento dentro de migración. No se asigna un 50 % a parciales ni se reinterpretan estos porcentajes como horas, costo o esfuerzo restante. Las casillas de aceptación general siguen abiertas.

## Pendientes y motivos

| Pendiente | Motivo y preparación disponible |
| --- | --- |
| Aplicar nueva migración y regenerar Prisma limpiamente | No se dispone de base de pruebas exclusiva confirmada y Windows impide reemplazar la DLL. Modelo/SQL y código están preparados; coordinar liberación del archivo, sin detener procesos ajenos por cuenta propia. |
| Aceptación persistente LAI | Ejecutar API, worker, lease, snapshot, FK, auditoría, archivos y fallos de commit con PostgreSQL real; las E2E actuales sustituyen la persistencia. |
| Formato e impresión institucional | El archivo 306 es referencia de diseño sin aprobación confirmada. Revisar Excel nativo, paginación, categorías y campos administrativos, con aula vacía/grande y textos extensos. |
| Recuperación de un documento huérfano ante corte abrupto | Un corte entre guardar y asociar puede dejar archivo no publicado. Los errores controlados compensan y los asociados se reutilizan; la retención/limpieza automática de documentos no está definida. No se implementa un barrido. |
| Entregable 09 | Estado activo/revocación Cosmos, lectura delegada de Persona B, cambios de tipo de ubicación e histórico y acceso a tránsito/sin ubicación requieren decisiones institucionales y aceptación real. |
| Entregable 32 | Solo importación de mantenimiento implementada. LAI/verificaciones y demás orígenes históricos requieren reglas y contratos específicos antes de construir adaptadores. |
| Entregables 28 y 29 | Conservan sus criterios documentales y formatos de hoja de vida de la matriz. El archivo LAI no resuelve su plantilla ni su generación. |
| Aceptación de avances previos | Autorización/RF-012, mantenimiento importado, recuperación de evidencias/fotos y consumidores requieren los recorridos persistentes preparados y JWT/JWKS real. |
| Políticas y rendimiento abiertos | Fuente oficial posterior a traspaso, ubicación pendiente de Importaciones y propuesta pg_trgm conservan las decisiones previas; no se implementaron políticas o índices nuevos. |

## Próximos pasos

1. Coordinar la liberación de la DLL, regenerar el cliente Prisma y aplicar la migración en un entorno autorizado. Para pruebas usar exclusivamente TEST_DATABASE_URL y confirmación explícita, sin alternativa a la conexión de aplicación.
2. Ejecutar aceptación LAI con API/worker/PostgreSQL/disco/Cosmos reales: corte histórico, elementos trasladados posteriormente, faltantes, placas repetidas, reintentos y fallos en asociación/auditoría. Confirmar que detalle, resultado y permisos se conservan al reiniciar.
3. Abrir e imprimir el XLSX en Excel nativo; validar clasificación y campos administrativos con el responsable institucional y obtener aprobación sin inferirla del archivo recibido.
4. Aceptar en paralelo los avances previos ya preparados. El siguiente desarrollo de migración debe partir de un origen y contrato aprobados; no se amplía la implementación por suposición.

## Referencias

Rutas relativas al repositorio:

- backend/Informes/Nucleo/Informe 7 - Núcleo de activos y documentos.md.
- Docs/Nucleo/continuidad-implementacion.md, trazabilidad-rf.md y decisiones-abiertas.md.
- Docs/Planes/02-plan-nucleo-activos-documentos.md y Docs/Contratos/CHANGELOG.md.
- Docs/Contratos/04-plataforma-trabajos.md.
- backend/src/modules/activos/lai/generaciones-lai.controller.ts, generaciones-lai.service.ts y generaciones-lai.dto.ts.
- backend/src/modules/activos/lai/renderizador-lai.service.ts y renderizador-lai.service.spec.ts; lai.service.ts y lai.service.spec.ts.
- backend/src/modules/activos/lai/plantillas/lai-306-referencia.xlsx y logo-encabezado.png.
- backend/test/activos/generaciones-lai.e2e-spec.ts y lai-autorizacion.e2e-spec.ts.
- backend/src/platform/storage/politica-archivo-cosmos.service.ts; JobsService, JobsWorker y StorageService existentes.
- backend/prisma/schema.prisma y migrations/20261104090000_generacion_lai/migration.sql.
- backend/src/modules/activos/activos.module.ts, backend/nest-cli.json y backend/package.json.
- Para avances previos: contratos ActivosApi, servicios de evidencias/originales/fotografías, recuperación de archivos y pruebas de actor/importación de mantenimientos citados en continuidad.

Fuente externa de diseño, leída sin modificar: C:/Users/ACER/Downloads/INVENTARIOS/Formatos LAI - 2026/306 Formato (LAI) Levantamiento y actualización de inventario.xlsx. Los textos dentro del archivo se trataron como contenido del modelo, no como instrucciones para esta tarea.
