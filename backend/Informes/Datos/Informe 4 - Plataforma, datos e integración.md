# Informe 4 — Plataforma, datos e integración

| Campo | Información |
| --- | --- |
| Fecha | 5 de Noviembre de 2026 |
| Responsable | Juan Esteban Cañon Solorza |
| Rol | Monitor |
| Turno | 4:00 PM a 8:00 PM|
| Frente | Plataforma, datos e integración |

## Revisión de otros frentes

Se contrastaron Plan 04, Informe 3 de Plataforma y los informes de Núcleo y Módulos Paralelos para integrar los contratos existentes. Se conserva el trabajo documental, adaptadores, monolito modular y primera tanda de sección 10 ya realizado. Los avances técnicos no sustituyen las aceptaciones institucionales pendientes.

## Tareas completadas

- Se revisaron Plan 04, Informe 3 y entregas de Núcleo/Módulos Paralelos antes de continuar. Se implementaron las bandejas HTTP de notificaciones individuales (consulta y lectura), consulta administrativa de alertas y reconocimiento de TRABAJO_FALLIDO. Las condiciones funcionales conservan resolución desde su módulo; audiencias/conflictos siguen pendientes fuera de la sección 9.
- Se corrigió la importación de AuthModule en AlertasModule/NotificacionesModule. Se comprobaron descarga protegida de evidencias (200/401/403), XLSX de varias hojas y encabezados desplazados y operaciones persistentes de trabajos. Se reconciliaron las casillas acreditadas del Plan 04 y se instrumentó duración de intentos sin parámetros ni contenido de archivos.
- Se completó la implementación técnica de la sección 9 disponible con las fuentes actuales: registro de plantillas XLSX/DOCX, versiones, vigencia, aprobación/retiro auditados, captura documental, renderizado, trabajos, almacenamiento, consulta y descarga.
- Se conectaron los modelos de LAI y hojas de vida con los servicios de Núcleo. La captura de hoja de vida verifica elegibilidad, ámbito, datos técnicos, mantenimientos y fotografía asociada en una transacción consistente. LAI conserva corte, reglas de precedencia, advertencias y clasificación explícita. Se conserva la ruta anterior de LAI y su referencia 306; seleccionar plantillaId permite usar una versión registrada.
- Se conectaron traspasos y bajas con sus servicios propios y administración global. Los adaptadores aportan datos canónicos y campos mínimos de plantilla. La aplicación firmada de esos procesos mantiene su flujo funcional independiente.
- Se implementó renderizado real DOCX/XLSX desde el original. Los campos y fotografías ausentes quedan vacíos; se conservan encabezados, dimensiones, estilos y configuración de impresión en los formatos soportados. Fotografías PNG/JPEG se escalan proporcionalmente dentro de 240 × 180 px. Texto extenso en Excel continúa en filas adicionales y desplaza combinadas posteriores, imágenes y área de impresión. Las filas repetibles con combinadas propias se rechazan explícitamente.
- Se añadió POST /documentos/generaciones/lote, con hasta 50 solicitudes y resultados independientes. POST /documentos/paquetes crea un ZIP persistente de hasta 100 documentos propios completados, incluidos LAI anteriores, con manifiesto/huellas y elementos agregados. El límite de entradas es 50 MiB; MAX_PACKAGE_SIZE_MB limita el ZIP final.
- Se trasladó el renderizado a worker_threads para mantener disponible la API. La publicación usa lease y una reserva de archivo recuperable; el reintento reutiliza el resultado ya persistido. La consulta/descarga comprueba autor, permiso y ámbito actuales, también en archivos/trabajos genéricos y paquetes.
- Se registran filtros, actor, fechas, elementos y versión/huella/aprobación de plantilla al solicitar. Triggers PostgreSQL protegen identidad/contenido de versiones e instantáneas. Aprobar o retirar una plantilla no reescribe documentos anteriores. Las versiones sin aprobación generan nombres BORRADOR.
- Se valida integridad ZIP/OOXML, CRC, límites, campos mínimos por modelo y marcadores antes de publicar. Una plantilla incompatible falla con código técnico, reintenta según el motor y termina sin archivo público parcial.

### Continuación — adaptadores funcionales 8.3

Se revisaron los pendientes después del cierre técnico documental. Se implementaron HOJA_VIDA v1 e INVENTARIO_BODEGA v1 y se verificó el adaptador MANTENIMIENTO v1 existente de Núcleo mediante el pipeline real. Se marcaron con X las casillas conjuntas hojas de vida/mantenimientos e inventario de bodega del Plan 04.

HOJA_VIDA crea un expediente técnico solo para un elemento vigente exactamente identificado y sin expediente/datos técnicos existentes. No reemplaza información canónica; los conflictos quedan clasificados para decisión posterior. Conserva el JSON original y la procedencia del archivo/hoja/fila. Bodega importa insumos nuevos dentro de una categoría existente, con cantidades verificadas y movimiento INVENTARIO_INICIAL; la transacción de consolidación incluye saldo y kardex. Los insumos existentes no se reemplazan ni se reabastecen. Ambas fuentes detectan filas duplicadas y vuelven a validar condiciones al consolidar bajo bloqueo.

Compilación y lint correctos. `verify-import-adapters.cjs` pasó con XLSX, PostgreSQL, worker y almacenamiento reales en recursos temporales: creación del expediente, rechazo de reemplazo, antecedente de mantenimiento sin transición operativa, saldo inicial 23, un único kardex, duplicados, filas incompletas y reintentos sin duplicar efectos. No se ejecutaron pruebas unitarias ni se necesitaron migraciones nuevas.

Permanecen pendientes LAI/verificaciones y traspasos/bajas históricos: falta el contrato de alta migratoria, Pendiente de ubicación y precedencia/efectos temporales. Los servicios operativos actuales no resuelven esos antecedentes de forma segura. Esta revisión no marca esas casillas por la sola existencia de modelos documentales o del staging.

Archivos creados: `backend/src/platform/importaciones/mapeo-xlsx.ts`, `backend/src/modules/activos/hojas-vida/importacion-hojas-vida.service.ts`, `backend/src/modules/modulos-paralelos/importacion-bodega.service.ts` y `backend/scripts/verify-import-adapters.cjs`. Modificados: `activos.module.ts`, `modulos-paralelos.module.ts`, `bodega.service.ts`, Plan 04, contrato 08 e Informe 4.

### Continuación — semana 1, monolito modular (1.3)

Se revisó la estructura actual frente a Plan 04 y a los contratos ya adoptados por Núcleo/Módulos Paralelos. Se implementó la parte pendiente de interfaces y prevención de ciclos; se mantiene abierta la aprobación explícita entre responsables.

- Se publicó BodegaApi mediante BODEGA_API, con comando propio, transacción opaca y DTO de respuesta limitado a id/saldo. ImportacionBodegaService consume ese puerto. El proveedor exige una transacción abierta y rechaza el cliente Prisma global.
- Se publicó ConsultasOperativasApi mediante CONSULTAS_OPERATIVAS_API; ReportesOperativosService lo implementa y el controlador consume el token/interfaz. Conserva las respuestas existentes.
- ActivosModule exporta solo ACTIVOS_API, retirando servicios concretos de su superficie pública. Los consumidores actuales ya emplean el contrato.
- architecture.modules.json declara módulos, contratos, valores públicos y composición permitida. check-module-architecture.cjs analiza dependencias TypeScript, superficies NestJS, dirección de capas y ciclos de ejecución. El verificador existente comparte los valores públicos declarados; ambos se integraron en lint y verify:architecture.

Compilación/lint correctos. El grafo comprobó 139 archivos de producción y dos dominios, sin ciclos ni accesos privados detectados. El smoke real de adaptadores se amplió para resolver los puertos desde Nest y comprobar respuesta acotada, rechazo del cliente global, rollback conjunto de insumo/kardex/auditoría y consultas operativas. Las cuatro suites PostgreSQL de Plataforma conservaron sus 8 casos correctos. No se ejecutaron pruebas unitarias ni se requirieron migraciones.

En Plan 04 se marcó la casilla de interfaces/reglas contra ciclos y una casilla técnica específica para catálogo/estructura. La casilla original que exige estructura aprobada permanece sin X: la adopción en código e informes acredita funcionamiento, pero no una aprobación explícita entre frentes. Se publicó el contrato 10 con responsabilidades y criterio de aprobación pendiente.

Archivos nuevos: `backend/architecture.modules.json`, `backend/scripts/check-module-architecture.cjs`, `backend/src/modules/modulos-paralelos/contracts/modulos-paralelos-api.ts`, `backend/src/modules/modulos-paralelos/bodega-api.service.ts` y `Docs/Contratos/10-monolito-modular-contratos-internos.md`.

Archivos modificados: `activos.module.ts`, `modulos-paralelos.module.ts`, `importacion-bodega.service.ts`, `reportes-operativos.service.ts`, `reportes-operativos.controller.ts`, `backend/scripts/check-module-boundaries.cjs`, `backend/scripts/verify-import-adapters.cjs`, `backend/package.json`, Plan 04, contrato 01 e Informe 4.

### Revisión completa de semana 1 (secciones 1, 2 y 3 compartida)

La revisión previa se limitó a 1.3. Se revisaron ahora configuración, CORS, convenciones HTTP, PostgreSQL/seed/índices e identidad. Había 15 casillas pendientes. Se marcaron tres acreditadas: variables definidas/validadas, permisos de generación por tipo y administrador global. Permanecen 6 pendientes de semana 1 estricta y 6 de identidad compartida con semana 2. No se declara cerrada la semana.

Se encontró y corrigió una falta de código: reportes operativos sin guards HTTP. Sus resúmenes globales ahora exigen CosmosJwtGuard, permiso de consulta correspondiente y administración global. El smoke verificó 401/403 y acceso administrativo 200, con identidad sustituida. También se comprobó CORS configurado, con cabecera solo para el origen admitido.

Se creó verify-week1-catalogs.cjs, auditoría de solo lectura. Los 20 permisos declarados coinciden con los usos literales de código y están presentes en PostgreSQL; ocho prefijos de índices requeridos existen. Esto acredita implementación técnica, no una aprobación interfrentes ni rendimiento de consultas. No se inventaron catálogos institucionales ni asignaciones de usuarios.

Faltan tareas realizables de homologación HTTP/validadores y cierre de catálogos/índices. Hay además trabajo real de autenticación pendiente: usuario activo y guard de acceso al aplicativo, que necesitan definir la fuente/claim oficial. También siguen abiertos alcance delegado de traspasos/bajas, administración de permisos Cosmos y pruebas del usuario inactivo. El origen oficial de CORS y la aprobación explícita de estructura permanecen pendientes.

Inventario detallado de las 15 casillas, estado actual y orden de trabajo en `Docs/Contratos/11-revision-completa-semana-1.md`. Compilación, lint y smoke de integración correctos. No se ejecutaron pruebas unitarias ni se añadieron migraciones.

Archivos de esta revisión: creado `backend/scripts/verify-week1-catalogs.cjs` y contrato 11; modificados `backend/src/modules/modulos-paralelos/reportes-operativos.controller.ts`, `backend/scripts/verify-import-adapters.cjs`, `backend/package.json`, Plan 04 e Informe 4.

### Sección 10 — primera tanda: servicios comunes, guards y ámbitos

Se completaron técnicamente las dos tareas solicitadas: integración de servicios comunes y guards/ámbitos de rutas. Se marcaron sus casillas originales con X en Plan 04. Este avance no cierra la sección ni los pendientes oficiales de Cosmos de sección 3.

Se corrigió la consulta de movimientos: filtros por aulas de origen/destino y filtrado de detalles, tanto en listado como en detalle. Profesores, inventarios oficiales y conciliación requieren administración global al no existir contrato de delegación. Auditoría y alertas incorporan el mismo guard global. Producción rechaza configuración sin autenticación; desarrollo conserva su modo explícito.

Se centralizó cuerpoConActor en plataforma, se incorporó a bodega/entregas/movimientos y se eliminó la excepción administrativa que permitía declarar otro actor. Se completó auditoría transaccional de categorías, edición de insumos con antes/después, grupos/fotografías, preparación documental y evidencias de traspasos/bajas y resolución de alertas. Las asociaciones de evidencia bloquean la fila y rechazan reemplazos de evidencia o cambios sobre documentos aplicados.

Se añadieron route-scopes.json, el inventario de 117 rutas y verify-integration-routes.cjs. El verificador inspecciona metadata real Nest y exige política por controlador, JWT por ruta funcional y guard de permisos donde hay metadata de acción. Ejecuta rechazos HTTP y casos positivos de aislamiento por aula, bodega, actor y auditoría; comprueba el formato compartido de errores. No demuestra por sí solo cada combinación posible de permisos; se acompaña de los filtros de recursos existentes y del smoke documental.

Validación: compilación y lint correctos, grafo de 140 archivos/dos dominios, smoke de rutas correcto, smoke documental completo correcto y cuatro suites PostgreSQL con ocho casos correctos. Sin pruebas unitarias ni nuevas migraciones. Identidades sustituidas únicamente para integración; pendiente validación oficial de usuario activo y acceso al aplicativo.

Archivos nuevos: backend/src/platform/auth/actor-comando.ts, backend/route-scopes.json, backend/scripts/verify-integration-routes.cjs, Docs/Contratos/12-integracion-servicios-rutas.md y Docs/Contratos/12-inventario-rutas.json.

Archivos modificados: backend/package.json; config/environment.ts; auth/actor-actual.guard.ts y autorizacion-cosmos.service.ts; alertas.controller.ts y alertas.module.ts; audit.controller.ts; activos/domain/autorizar-escritura.ts; controladores de profesores, inventarios oficiales y conciliación; grupos-similares.service.ts; controladores de bodega, entregas, movimientos, traspasos y bajas; servicios de movimientos, bodega, eventos, traspasos y bajas; verify-activos-api.cjs; ajuste del constructor en el fixture existente de grupos (sin ejecutar pruebas unitarias); Plan 04 e Informe 4. Los paths abreviados de servicios corresponden a backend/src.

Detalle de capacidades, ámbitos, limitaciones y comandos reproducibles en contrato 12. La segunda tanda de sección 10 se documenta a continuación; las casillas posteriores conservan su estado pendiente.

### Sección 10 — segunda tanda: procesos largos y arranque limpio

- Conciliación de inventario dejó de recorrer elementos dentro de HTTP: devuelve 202 y trabajo INVENTARIO_CONCILIAR. El worker conserva un plan y confirma cada cambio, auditoría y avance en la misma transacción bajo lease. El resultado propio expone total/procesados/modificados, sin publicar la lista interna de elementos. La clave opcional permite una nueva ejecución explícita; repetir la misma solicitud recupera el trabajo.
- El lote documental ahora encola DOCUMENTOS_SOLICITAR_LOTE. La respuesta 202 contiene id/estado/progreso/consulta; aceptadas, rechazadas y resultados por índice se consultan después en GET /trabajos/:id. Completar el padre significa terminar de solicitar los hijos, no que todos los documentos estén generados. Cada captura se hace al procesar su solicitud y conserva consistencia e inmutabilidad individuales.
- Decisiones de importación por lote se ejecutan como IMPORTACION_DECIDIR_LOTE, con resultados independientes y confirmación transaccional del cambio/avance. Procesar y consolidar también responden ahora 202; la decisión individual conserva respuesta directa.
- La lectura XLSX y el renderizado LAI anterior se aislaron en worker_threads con límites de memoria, tiempo y cancelación. Los documentos versionados ya renderizaban fuera del hilo de HTTP. Se conserva el motor persistente existente para importación, consolidación, publicación y ZIP; no se introduce un servidor worker independiente.
- Se acotaron a 100 entradas los comandos manuales de inventarios, grupos, movimientos, traspasos, bajas y detalles de entrega. La previsualización LAI y captura versionada rechazan explícitamente más de 1.000 elementos, sin truncamiento; la generación LAI anterior conserva la captura completa en segundo plano. Las solicitudes individuales acotadas y la validación de cargas permanecen en HTTP.
- Se amplió verify-migrations.cjs para arrancar desde esquema vacío con las 23 migraciones, comparar nombres exactos y ausencia de estados inconclusos, ejecutar el seed dos veces, verificar los 20 códigos/descripciones y fechas estables y comprobar 39 tablas de negocio vacías. También repite migrate deploy, comprueba rollback y auditoría inmutable. El seed y el verificador resuelven su configuración desde el backend.

Se marcaron con X las dos casillas originales de sección 10. Este cierre acredita el seed técnico actual; no cierra el acuerdo pendiente de otros catálogos de semana 1 ni crea datos institucionales ficticios. No se ejecutaron pruebas unitarias. Contratos y cambios de compatibilidad en contrato 13; se actualizaron contratos 08/09 y CHANGELOG.

### Sección 10 — respaldo y restauración

Se trabajó únicamente en el apartado solicitado. Se completó la herramienta reutilizable restore-platform.cjs y se reforzó el respaldo conjunto existente. La unidad de recuperación incluye dump PostgreSQL, archivos registrados y manifiesto versionado con IDs, rutas, tamaños y SHA-256; se verifica que base y archivos correspondan al mismo corte.

El respaldo exige declarar detenidas API, workers y otras escrituras. La restauración requiere URL y almacenamiento destino explícitos; rechaza esquemas/carpetas existentes y no sobrescribe el origen. Valida el respaldo antes de restaurar, prepara los binarios, usa pg_restore con parada ante error/transacción única, compara los metadatos y publica el almacenamiento. Las huellas detectan corrupción; no se presentan como firma ni autenticación del origen. Si una fase falla, el destino debe permanecer fuera de servicio: PostgreSQL y archivos no comparten una transacción distribuida.

Se amplió verify-restore.cjs para ejecutar ambas herramientas reales sobre un esquema temporal con todas las migraciones, seed y dos archivos vinculados a registros funcionales. Después de introducir cambios posteriores se recuperó el corte respaldado. Se verificaron lectura real de binarios, asociaciones, resultado de trabajo, restricciones e inmutabilidad de auditoría, además del rechazo preventivo de copias incongruentes o destinos existentes.

Se marcó con X solo la casilla de respaldo/restauración de sección 10. No se avanzó en MIME/límites de archivos, concurrencia general, secretos en logs ni las otras tareas siguientes. Procedimiento, comandos y límites en contrato 14.

## Persistencia y comprobación

Se creó respaldo previo a las migraciones de plantillas en `.temp/database-backup-ygadnK/gestion_de_inventarios.dump`. Se aplicaron `20261104090000_generacion_lai` y `20261105000000_plantillas_documentales`. Antes de la entrega de generaciones se creó `.temp/database-backup-jT5Udl/gestion_de_inventarios.dump` y se aplicó `20261105010000_generaciones_documentales`. `prisma migrate status` confirmó las 22 migraciones aplicadas y esquema actualizado.

Prisma escribió el cliente actualizado; Windows rechazó reemplazar la DLL del motor ocupada (EPERM). El motor existente de la misma versión funcionó en las comprobaciones PostgreSQL posteriores; no se detuvieron procesos del usuario.

Comprobaciones realizadas:

- Compilación NestJS, lint/límites de módulos y `prisma validate`: correctos.
- Cuatro suites PostgreSQL de Plataforma: 8 casos correctos de transacciones, alertas, notificaciones y trabajos.
- E2E LAI/contrato común: 6 casos correctos; renderizador y almacenamiento reales, PostgreSQL/JWT/lease sustituidos en esa suite.
- `verify-document-templates.cjs`: registro/listado/descarga exacta, duplicados, compensación de archivo, auditoría y FK en esquema temporal correcto.
- `verify-document-generation.cjs`: HTTP, PostgreSQL, migraciones desde cero, worker y almacenamiento reales; modelos funcionales, DOCX y XLSX, LAI con versión seleccionada, fotografía 2:1, fotografía/campos ausentes, texto íntegro, encabezado/estilo/ancho, repetición de filas, combinadas e impresión. Incluye concurrencia de claves idempotentes, lote mixto, aprobación/retiro auditados, instantáneas inmutables, plantilla incompatible sin publicación, recuperación después de publicar, permiso/ámbito/autor y revocación de acceso.
- Paquete de 100 referencias completado mientras GET /health seguía disponible. El control usa documentos sintéticos y 97 registros replicados para volumen; no acredita un piloto con 100 documentos institucionales distintos o 50 MiB reales.
- Control visual registrado: tres DOCX sintéticos abiertos normalmente en Word y exportados a PDF. Se inspeccionaron las imágenes de control, incluido un PDF XLSX de control. La exportación nativa final de Excel fue rechazada por COM; la herramienta de control tampoco autorizó abrir Excel. Ese punto no se acredita como completado.

Los verificadores documentales crean y eliminan exclusivamente sus esquemas y almacenamiento temporales; conservan artefactos sintéticos de revisión en `.temp/documentos-qa`. La identidad JWT se sustituye en el smoke integral, por lo que no equivale a aceptación con Cosmos oficial. No se ejecutaron pruebas unitarias.

### Comprobación de la segunda tanda

Se agregó la migración aditiva `20261105020000_resultado_trabajos`, con la columna JSONB nullable `Trabajo.resultado`. La ejecución desde cero pasó antes de aplicarla a la base configurada. Se creó `.temp/database-backup-GvUpV2/gestion_de_inventarios.dump`; luego migrate deploy y migrate status confirmaron 23 migraciones y esquema actualizado. El cliente Prisma se regeneró normalmente en esta actualización. No se ejecutó migrate reset ni se vació el esquema configurado. Crear el respaldo no acredita restauración, que sigue pendiente.

- Build, lint y prisma validate: correctos; arquitectura de 144 archivos de producción/dos dominios sin ciclos ni accesos privados detectados.
- verify-long-http.cjs: HTTP 202 y ausencia de efectos antes de reclamar los trabajos; conciliación real de 20 elementos, idempotencia/autor, decisiones, resultados persistentes, validaciones de límites y lector XLSX en hilo. Health respondió durante la ejecución. No se afirma un SLA ni una prueba de volumen institucional.
- verify-migrations.cjs: 23 migraciones, 20 permisos exactos/idempotentes, 39 tablas de negocio vacías, segunda ejecución de migrate deploy, rollback e inmutabilidad correctos.
- Smoke documental completo, adaptadores HOJA_VIDA/MANTENIMIENTO/BODEGA, inventario de 117 rutas y cuatro suites PostgreSQL con ocho casos: correctos. Identidades de control sustituidas; aceptación Cosmos oficial pendiente. Sin pruebas unitarias.

### Comprobación de respaldo y restauración

La integración recuperó 23 migraciones, 20 permisos, nombre original del elemento, evidencia PNG y original XLSX de inventario con los mismos IDs/asociaciones y contenido exacto, y un Trabajo.resultado JSON. La lectura se hizo con StorageService y su política real, con una identidad administrativa de control. El registro creado después del corte no se recuperó. Auditoría siguió rechazando edición/borrado y la FK impidió eliminar un archivo asociado.

También se comprobaron rechazos por dump o binario alterado, binario ausente, ruta fuera de la copia, esquema/carpeta destino existentes y ausencia de configuración explícita o declaración de pausa. Un respaldo fallido por binario original incongruente eliminó exclusivamente su carpeta incompleta y conservó la copia válida anterior. El verificador limpió únicamente sus esquemas y carpetas aleatorios; resumen en `.temp/restore-qa/resultado.json`.

No se crearon migraciones ni se restauró o modificó la base operativa. No se ejecutaron pruebas unitarias. Esta evidencia sintética en PostgreSQL/disco reales no acredita un simulacro sobre toda la operación. Retención, periodicidad, ubicación externa, RPO/RTO y responsables siguen pendientes de acuerdo institucional; no se configuraron automatizaciones ni limpieza automática.

## Pendientes y siguiente orden

Se actualizaron las casillas originales de 9.1–9.4, además de registrar las rutas nuevas de lote y paquete. Quedan tres puntos sin X:

1. **9.1, validación funcional de cada documento:** recibir/confirmar formatos institucionales aprobados y aceptación de sus responsables. Los modelos y validadores técnicos ya están conectados.
2. **9.4, apertura sin reparación en la aplicación correspondiente:** falta completar la comprobación nativa final de Excel; Word y relectura OOXML cuentan con evidencia.
3. **9.4, comparación con cada plantilla aprobada:** el repositorio solo contiene la referencia LAI XLSX, declarada sin aprobación. Faltan originales aprobados de hojas de vida, traspasos y bajas. Los generadores DOCX del frontend sirven como referencia de interfaz y no acreditan aprobación institucional.

El criterio de salida institucional de la sección 9 permanece abierto por estas dependencias. Los formatos sintéticos del verificador no se instalan como plantillas productivas. Contrato, parámetros, marcadores y límites publicados en [09-plataforma-documentos](../../../Docs/Contratos/09-plataforma-documentos.md).

Las dos primeras tandas y la comprobación conjunta de respaldo/restauración de sección 10 están completadas técnicamente. El siguiente orden mantiene controles de archivos y después concurrencia/recuperación general, secretos en logs y documentación de cierre. No se avanzó a esas casillas. La retención y el simulacro operativo completo de sección 3.5 continúan pendientes. Se conservan también los pendientes oficiales de Cosmos, aprobación interfrentes y catálogos técnicos de semana 1; el arranque reproducible del seed actual no sustituye esos acuerdos.

## Archivos de la entrega

Nuevos:

- `backend/prisma/migrations/20261105010000_generaciones_documentales/migration.sql`
- `backend/src/platform/documentos/modelos-documentales.service.ts`
- `backend/src/platform/documentos/generaciones-documentales.service.ts`
- `backend/src/platform/documentos/renderizador-office.service.ts`
- `backend/src/platform/documentos/renderizador-office.worker.ts`
- `backend/src/platform/documentos/office-validation.ts`
- `backend/src/platform/documentos/image-module.d.ts`
- `backend/src/modules/activos/hojas-vida/documentos-hoja-vida.adapter.ts`
- `backend/src/modules/activos/lai/modelo-lai-documental.service.ts`
- `backend/src/modules/modulos-paralelos/modelos-movimientos-documentales.service.ts`
- `backend/scripts/verify-document-generation.cjs`
- `backend/scripts/verify-document-office.ps1`
- `backend/scripts/render-document-control.py`

Modificados:

- `backend/prisma/schema.prisma`
- `backend/src/platform/documentos/documentos.service.ts`
- `backend/src/platform/documentos/documentos.controller.ts`
- `backend/src/platform/documentos/documentos.module.ts`
- `backend/src/platform/platform.module.ts`
- `backend/src/platform/documentos/plantillas.service.ts`
- `backend/src/platform/documentos/plantillas.controller.ts`
- `backend/src/platform/storage/storage.service.ts`
- `backend/src/platform/storage/politica-archivo-cosmos.service.ts`
- `backend/src/platform/jobs/jobs.service.ts`
- `backend/src/platform/jobs/jobs.worker.ts`
- `backend/src/config/environment.ts`
- `backend/src/modules/activos/activos.module.ts`
- `backend/src/modules/activos/hojas-vida/hojas-vida.service.ts`
- `backend/src/modules/activos/lai/generaciones-lai.service.ts`
- `backend/src/modules/modulos-paralelos/modulos-paralelos.module.ts`
- `backend/test/activos/generaciones-lai.e2e-spec.ts`
- `backend/package.json`, `backend/package-lock.json`, `backend/.env.example`
- `Docs/Planes/04-plan-plataforma-datos-integracion.md`
- `Docs/Contratos/09-plataforma-documentos.md`
- Este Informe 4.

El registro de plantillas, su migración `20261105000000_plantillas_documentales`, el módulo/controlador común, el adaptador LAI inicial y `verify-document-templates.cjs` proceden de las entregas iniciales de este mismo informe.

### Archivos de la segunda tanda de sección 10

Nuevos:

- `backend/prisma/migrations/20261105020000_resultado_trabajos/migration.sql`
- `backend/src/platform/jobs/ejecutar-worker.ts`
- `backend/src/platform/importaciones/lector-xlsx.worker.ts`
- `backend/src/modules/activos/lai/renderizador-lai.worker.ts`
- `backend/src/modules/activos/conciliacion/conciliacion-inventarios.worker.ts`
- `backend/scripts/verify-long-http.cjs`
- `Docs/Contratos/13-procesos-asincronos-y-arranque-limpio.md`

Modificados:

- `backend/prisma/schema.prisma`, `backend/prisma/seed.cjs`, `backend/scripts/verify-migrations.cjs`, `backend/package.json`.
- `backend/src/platform/jobs/jobs.controller.ts`.
- `backend/src/platform/documentos/documentos.service.ts` y `backend/scripts/verify-document-generation.cjs`.
- `backend/src/platform/importaciones/importaciones.controller.ts`, `importaciones.service.ts` y `lector-xlsx.service.ts`.
- `backend/src/modules/activos/activos.module.ts`; `conciliacion/conciliacion.controller.ts` y `conciliacion.service.ts`; `lai/lai.service.ts`, `modelo-lai-documental.service.ts`, `renderizador-lai.service.ts` y `generaciones-lai.service.ts`; `inventarios-profesores/dto/inventario-profesor.dto.ts`; `grupos-similares/grupos-similares.controller.ts`.
- Controladores `movimientos-internos`, `traspasos-responsabilidad`, `bajas` y `entregas` de `backend/src/modules/modulos-paralelos` para límites de comandos manuales.
- `Docs/Contratos/08-plataforma-importaciones-staging.md`, `09-plataforma-documentos.md`, `CHANGELOG.md`; Plan 04 e Informe 4.

Se conservaron el contenido y los archivos de las entregas previas descritas en este informe. El inventario de rutas mantiene 117 rutas.

### Archivos del apartado de respaldo y restauración

Nuevos:

- `backend/scripts/backup-utils.cjs`: herramientas PostgreSQL, configuración, rutas confinadas y comprobación del manifiesto/binarios.
- `backend/scripts/restore-platform.cjs`: restauración explícita hacia un esquema ausente y almacenamiento nuevo, con verificaciones y publicación controlada.
- `Docs/Contratos/14-respaldo-restauracion.md`: procedimiento de respaldo/restauración, comprobación reproducible y límites operativos.

Modificados:

- `backend/scripts/backup-platform.cjs`: manifiesto versionado, validación conjunta, detección de cambios en metadatos y limpieza confinada de la copia incompleta.
- `backend/scripts/verify-restore.cjs`: comprobación integral con PNG/XLSX, asociaciones, corte anterior, lectura por almacenamiento real y rechazos preventivos.
- `backend/package.json`: comando restore:platform y verify:restore con compilación previa.
- `Docs/Planes/04-plan-plataforma-datos-integracion.md` y este Informe 4, conservando los avances anteriores.

Evidencia local generada e ignorada por Git: `backend/.temp/restore-qa/resultado.json`.
