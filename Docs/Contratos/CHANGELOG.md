# Registro de cambios de contratos

## 2026-11-13 — Bodega única y autorización de trabajos

El [contrato 38](38-cosmos-bodega-y-autorizacion-jobs.md) define el ámbito BODEGA por permiso de acción y la consulta de autorización vigente de Cosmos por autor para el worker. Incluye credencial de servicio, tratamiento de denegación e indisponibilidad y pasos de despliegue.

## 2026-11-13 — Ámbito de aula desde el responsable de Cosmos

El [contrato 37](37-cosmos-ambito-aulas.md) integra el responsable de `GET /aulas` en el ámbito de Inventarios en modo ME. `GET /api/v1/sesion` expone los UUID efectivos de Inventarios. La correspondencia usa UUID comunes o el mapa explícito `COSMOS_AULAS_MAP`. Bodega y autorización del autor de Jobs quedan pendientes.

## 2026-11-13 — Cierre de implementación de migración histórica de Núcleo

Las propuestas LAI sin placa incluyen coincidencias de serie y marca o modelo sobre los atributos guardados, además del nombre. La serie permite encontrar candidatos aunque hayan cambiado de aula. En solicitudes de baja, la revisión de identidad conserva la fila pendiente si la cantidad requiere corrección. Los adaptadores de mantenimientos y datos técnicos históricos releen las celdas de origen antes de consolidar.

## 2026-11-13 — Homologación de mantenimientos y datos técnicos históricos

El [contrato 36](36-homologacion-mantenimientos-datos-tecnicos.md) añade propuestas y revisión explícita para MANTENIMIENTO y HOJA_VIDA_HISTORICA. Los adaptadores revalidan la identidad bajo bloqueo antes de consolidar. Se conserva el mapeo del XLSM y la precedencia de los datos vigentes.

## 2026-11-13 — Homologación de verificaciones históricas

El [contrato 35](35-homologacion-verificaciones-historicas.md) publica propuestas y vínculo manual en verificaciones históricas. El mapa XLSX admite campos de identidad adicionales. El historial expone la fecha original y la precisión de día cuando corresponda. LAI, traspasos y bajas admiten resolver placas repetidas con serie. Se mantienen la confirmación, la auditoría, el acceso global por autor y las reglas de precedencia por fuente.

## 2026-11-11 — RF-079: migración con ubicación pendiente

Publicado [contrato 27](27-ubicacion-pendiente-migracion.md): adaptador ELEMENTO_MIGRACION v1 en staging existente y POST /api/v1/elementos/migracion/registros/:registroId/ubicacion. Alta de migración explícita con ubicación null/procedencia/alerta; confirmación global JWT con justificación y auditoría transaccional. Alta manual sigue requiriendo ubicación. Sin enum/DTO de estado físico nuevo; sin permisos delegados nuevos. LAI que completa null seguro resuelve alerta. Reintentos conservan origen y no duplican asignación. Sin migración/dependencia nueva; aceptación persistente pendiente. Métricas 30/32 y 9/32 conservadas.


## 2026-11-10 — Incorporación de LAI histórico

Publicado [contrato 26](26-importacion-lai-historico.md): GET /lai/importaciones/archivos/:archivoId/normalizado, GET /lai/importaciones/:id/previsualizacion y POST /lai/importaciones/:id/registros/:registroId/revisar. Adaptador LAI_HISTORICO v1 consume staging/confirmación/consolidación/Jobs vigentes; fuente original, mapeo 306 y revisión explícita. Añade AntecedenteLai persistente inmutable; no cambia DTO de estados ni genera responsabilidad desde literales. Sin Frontend en esta ronda. Migración y aceptación PostgreSQL pendientes; ver continuidad para EPERM de Prisma y resultados simulados.


## 2026-11-10 — Catálogo autorizado de grupos y fotografías

Publicado [contrato 25](25-catalogo-grupos-fotografias.md): GET /api/v1/grupos-similares con buscar por nombre y GET /api/v1/grupos-similares/:grupoId/fotografias, ambos paginados {items,total,pagina,tamano}, tamaño máximo 100, orden con desempate ID, filtros validados y autorización previa al conteo. Ámbito completo de integrantes; vacíos conforme a excepciones existentes. Fotografías y metadatos exigen autoría salvo administrador y visibilidad de todos los grupos del archivo, conservando la restricción de vacíos de Storage incluso con aulas=*. Descarga revalida. POST de creación/asociación/carga sin cambio.

Frontend busca y selecciona catálogo/fotos, consulta metadatos y descarga sin introducir IDs de grupo/foto; conserva creación y carga explícitas. Cancelación/descarte de respuestas previas, refresco tras escrituras y manejo de errores/clave de correlación. 24 unitarias backend + 11 HTTP aprobadas con simulaciones; Frontend 221/221 (14 nuevas), tipos/lint/build correctos. Seis casos PostgreSQL preparados, no ejecutados por falta de base exclusiva confirmada. Sin migraciones/dependencias nuevas. Matriz 30/32 y 9/32 sin cambios.

## 2026-11-10 — PATCH de ubicaciones: tipo conservado cuando existe uso

Decisión funcional aprobada para Núcleo, sustentada en RF-010, RNF-05, 13.1 y 14: PATCH /api/v1/ubicaciones/:id admite cambiar tipo solo sin referencias de negocio. Con uso admite renombrar y enviar el tipo actual. Si combina nombre con reclasificación prohibida, rechaza todo sin modificaciones ni auditoría de éxito. Error 409 / UBICACION_TIPO_CON_REFERENCIAS con mensaje y correlación públicos. No cambia autorización global, actor JWT ni auditoría transaccional. Véase el complemento HTTP del contrato 07 para referencias y concurrencia.

Migración necesaria: 20261110000000_proteger_tipo_ubicacion_documental, sin cambios schema.prisma/datos existentes; coordina las referencias JSON documentales con el bloqueo de ubicación. No aplicada en esta ronda: falta base exclusiva confirmada para verificación. Nuevos comandos backend verify:ubicaciones-tipo (17 unitarias + 8 HTTP aprobadas) y verify:ubicaciones-db-e2e (12 casos preparados, guard rechazó antes de conectar). Build/tipos/lint correctos. 09 mantiene sus demás pendientes y aceptación; métricas 30/32 y 9/32 sin cambios. Sin modificación Frontend ni nuevos endpoints.

## 2026-11-10 — Consumo de evidencias en verificación y nuevas hojas de vida

Frontend de detalle permite seleccionar evidencias del historial del elemento con verificacionId nulo y enviar evidenciaIds al POST /elementos/:id/verificaciones existente. El servidor mantiene la autoridad transaccional. Sin nuevas restricciones de mantenimiento ni actor enviado por cliente.

Expediente permite preparar otra generación individual mediante POST /documentos/generaciones, tipo HOJA_VIDA, con otra claveIdempotencia y los datos ya guardados. Los reintentos conservan la clave original. Consulta/descarga por ID existentes, validando metadatos.elementoId y resultadoArchivoId. HojaVidaApi.consultar admite AbortSignal opcional; se tipa metadatos del DTO ya publicado. La lista de resultados conocidos es local a la pantalla y conserva anteriores al solicitar otro PDF. No cambia el contrato HTTP backend ni la persistencia de instantáneas. Seguimiento secuencial cancelable; sin creación automática tras edición/mantenimiento.

Verificación: Frontend 207/207 (14 nuevas), comando focal verify:verificaciones-generaciones 33/33, tipos/lint dirigido/build correctos; servicio elementos 25/25 y verify:hoja-vida-pdf correctos con persistencia simulada. Aceptación integrada pendiente.

## 2026-11-07 — Frontend de importación de bodega

Nueva ruta /inventarios/bodega/importacion conectada a INVENTARIO_BODEGA v1 y APIs existentes de archivos, staging y trabajos. Mapeo explícito, decisiones por fila, selección paginada, clave de lote conservada al reintentar, seguimiento recuperable por URL y resultados reales por fila. No usa mocks ni actor del cuerpo. Accesos desde Bodega e Importaciones; se retira la opción local ENTRADA_BODEGA del selector genérico. Sin cambios de DTO/backend, permisos, dependencias o migraciones. 23 pruebas de cliente/reglas/regresión y build/tipos/lint puntuales correctos; aceptación con servidor/worker/BD/Cosmos reales y archivo institucional pendiente.

## 2026-11-07 — Protección concurrente de Bodega/Entregas

Sin cambios de rutas ni DTO: apertura, reabastecimiento y ajuste bloquean el insumo antes de leer. Confirmar entrega bloquea cabecera y conjunto de insumos en orden fijo, relee saldo y mantiene kardex/auditoría atómicos. Repetir confirmación de la misma entrega no vuelve a descontar ni notificar. Las solicitudes nuevas de reabastecimiento siguen siendo ingresos distintos, sin inventar idempotencia por contenido. Comandos verify:bodega-concurrencia y verify:bodega-db-e2e; 36 unitarias y 2 E2E simuladas correctas. Nueve casos PostgreSQL pendientes: el verificador rechazó ausencia de base exclusiva confirmada antes de conectar. Sin migración nueva.

## 2026-11-07 — Importación inicial de bodega

Se conserva INVENTARIO_BODEGA v1 y su mapeo por hoja/columnas. Se completan límites de factor/saldo y concordancia de categoría al consolidar; resultado añade saldoInicialNormalizado. Nuevas pruebas de validación, duplicados, reintento por registro y transacción con BodegaApi/BodegaService; 29/29 casos puntuales, tipos/lint correctos. No se amplían permisos ni se suman existencias de insumos existentes. Archivo institucional y aceptación PostgreSQL pendientes. Contrato 08 y procedimiento en Docs/ModulosParalelos/consumo-bodega-y-recuperacion.md.

## 2026-11-06 — Núcleo, bloque técnico histórico del 32

Fuente HOJA_VIDA_HISTORICA v1 sobre BD, columnas A/E/F/P/T. Extracción pasiva y determinista del XLSM grande, staging y consolidación conservadora por identidad única, discrepancias y procedencia por campo bajo GET /hojas-vida/elementos/:elementoId/procedencia. No cambia HOJA_VIDA v1. Contrato 17. Sin migraciones; métricas 30/32 implementados y 9/32 aceptación suficiente, 32 parcial.


## 2026-11-06 — Entregable 29, Backend

HOJA_VIDA admite solicitud.aulaId de forma compatible con elementoId. Trabajo coordinador, selección/capturas inmutables, excluidos y control de placas duplicadas, PDFs hijos, estadoResultado y descargas individuales. Sin nuevas rutas, migraciones, ZIP ni Frontend. Contrato 16 para consumo y aceptación pendiente. Métrica técnica 30/32; aceptación suficiente permanece 9/32.


## 2026-11-06 — Entregable 28

HOJA_VIDA sin plantillaId usa la referencia PDF adjunta; solicitud/estado/descarga por el contrato documental común. DOCX/XLSX con plantillaId conservados. Sin migraciones nuevas. Contrato 15 detalla campos, procedencia, métricas y aceptación protegida pendiente.


## 2026-11-05 — Segunda tanda de sección 10

- Conciliación de inventario y decisiones de importación por lote responden 202 con trabajo; el lote documental devuelve un padre consultable en /trabajos/:id. Los resultados por índice se entregan al procesar, no en la respuesta inicial. Ver contrato 13.
- Columna nullable Trabajo.resultado; migración aditiva 23. Seed técnico verificado dos veces desde cero sin datos ficticios.
- Previsualización LAI/captura versionada: máximo 1.000 elementos con rechazo explícito; la generación LAI anterior conserva procesamiento completo en segundo plano. Comandos manuales acotados a 100 entradas.


## 2026-11-04 — Generación real LAI desde formato 306

- Nuevas rutas: POST `/api/v1/lai/generaciones` (202), GET `/api/v1/lai/generaciones/:id`, GET `/api/v1/lai/generaciones/:id/descarga`. JWT obligatorio, permiso DOCUMENTO_LAI_GENERAR, aula autorizada y propiedad del trabajo; sin usuario devuelve 503 incluso si Cosmos está desactivado. Descarga 409 mientras no exista resultado completado. Estado/progreso/error/correlationId mantienen el contrato de Jobs y se añaden metadatos documentales.
- Solicitud: aulaId UUID, fechaCorte ISO con zona y claveIdempotencia (1..128 caracteres). Opcionales: administrativos (nombreFuncionario, sede, edificio, ualAsociada, codigoEspacio, revisorNombre/revisorDocumento, profesionalNombre/profesionalDocumento, coordinadorNombre/coordinadorDocumento) y secciones [{elementoId, seccion: EQUIPOS|MOBILIARIO|EPC}]. No se admite actor del cuerpo ni filtros que omitan elementos físicos del aula. Los administrativos tienen límite técnico de 500 caracteres; hasta 1.000 clasificaciones explícitas y límite común de Jobs de 64 KiB. No es un límite al inventario seleccionado.

```json
{"aulaId":"11111111-1111-4111-8111-111111111111","fechaCorte":"2026-11-04T12:00:00.000Z","claveIdempotencia":"lai-aula-corte-01","administrativos":{"sede":"Sede indicada","revisorNombre":"Revisor indicado"},"secciones":[]}
```

- Clave repetida con mismos parámetros reutiliza el trabajo; con otros parámetros devuelve 409 CLAVE_LAI_CON_OTROS_PARAMETROS. La clasificación no definida queda en la sección EPC del modelo, sin inferir categorías por nombre. Una clasificación de un elemento no seleccionado hace fallar el trabajo; no agrega ni elimina inventario.
- Se reutiliza el DTO de previsualización y su lectura RepeatableRead. LaiService.capturar devuelve internamente DTO, nombre de aula e identidad de filas en la misma instantánea; previsualizar conserva su respuesta. GeneracionLai conserva una instantánea por trabajo: evita cambiar filas en reintentos y no sobrecarga los parámetros acotados de Jobs. Actor/corte/filtros/parámetros se conservan en Trabajo; versión/tipo/huella de plantilla, instantánea y fecha de generación, en GeneracionLai.
- JobsWorker ejecuta LAI_GENERAR; ExcelJS produce el XLSX; Storage guarda DOCUMENTO antes de publicar resultado. La asociación resultado/fecha/auditoría usa conLease. Reintento después de asociación reutiliza resultado; error antes de asociación intenta descartar solo el archivo nuevo. FK Restrict protege un resultado ya confirmado. Un corte abrupto entre almacenamiento y asociación puede dejar un archivo huérfano no publicado; no se implementa barrido ni política de retención nueva.
- Descarga conserva propiedad y permiso vigente. La política Storage también comprueba DOCUMENTO_LAI_GENERAR y aula para archivos asociados a LAI, evitando eludir ámbito por `/archivos/:id` o `/trabajos/:id/descarga` con otro permiso documental. Administradores conservan la política global existente.
- Plantilla: LAI/306-referencia-1.1-r1, huella del archivo de referencia conservada, aprobación institucional NO confirmada. Se preservan cinco hojas, columnas A:K, tres secciones, encabezados/códigos, combinadas, estilos, logos, orientación horizontal y ajuste a una página de ancho. Datos de ejemplo y comentarios personales se limpian; fórmulas VLOOKUP/IF del ejemplo se reemplazan por valores del DTO, no por reglas de equipos constantes. No había totales agregados que reproducir. Se retira el autofiltro del bloque de ejemplo; no se aplica como filtro global de tres secciones. La imagen de celda F1, cuyo caché original era #VALUE!, se representa con el PNG incrustado como dibujo portable. El driver binario de impresora y comentarios modernos no se reproducen; se conserva configuración portable y queda pendiente impresión nativa.
- Placa → A, descripción oficial/literal del DTO → C, nombre operativo → D, responsable confirmado → G. Serial, marca/modelo, estado sin proyección histórica, marcas Físico/ARKA/ERP y observaciones sin fuente definida quedan vacíos. No se inventa verificación ni firma. El nombre del aula llena D9; otros campos administrativos requieren parámetros explícitos. Fecha de corte en Actualizado; fecha de generación en metadatos. Advertencias no bloquean ni excluyen filas; no se imprime ID interno. Texto extenso usa filas de continuación sin recorte ni repetir placa.
- Migración nueva 20261104090000_generacion_lai (GeneracionLai → Trabajo, FK Restrict). Requiere aplicar migración y regenerar Prisma en el entorno antes de uso. Comando puntual: npm run verify:nucleo-lai. Aceptación PostgreSQL/Cosmos/Excel nativo pendiente.

## 2026-11-04 — Actor auditado e importación histórica de mantenimientos

- Profesores: POST/PATCH `/api/v1/profesores-responsables` conserva el permiso `INVENTARIO_PROFESOR_GESTIONAR`; UsuarioActual llega al servicio. CREATE/UPDATE y valores anteriores/posteriores se auditan en la misma transacción. PATCH bloquea el profesor antes de leer el valor anterior.
- Mantenimiento: POST `/api/v1/elementos/:id/mantenimientos` audita CREATE incluso sin transición; PATCH `/api/v1/mantenimientos/:id` audita descripción/resultado anteriores y posteriores. El actor autenticado prevalece sobre cualquier actor del cuerpo. Responsable técnico y actor siguen separados; no se duplican eventos de estado. La compatibilidad local sin Cosmos se conserva: profesores y correcciones sin usuario no inventan actor; el alta local usa el actor del comando existente. Esto no acredita autenticación productiva.
- Fuente `MANTENIMIENTO`, adaptador versión `1`, disponible en el pipeline común, reservado actualmente a administrador global y propietario de la importación. Mapeo explícito por hoja/columnas; `elementoId` (UUID) o `placa` normalizada exacta, o ambas concordantes. Solo elementos existentes vigentes. Fórmulas y datos inválidos quedan en revisión. Resultado es opcional conforme al DTO; no se deduplica por fecha. Usar fechas de texto ISO en el XLSX evita interpretaciones locales.
- Carga por POST `/api/v1/archivos` (multipart `archivo`, `tipo=IMPORTACION`), creación por POST `/api/v1/importaciones`, POST `/:id/procesar`, GET `/:id/registros`, POST `/:id/registros/:registroId/decision` con `{"decision":"CONFIRMAR"}`, POST `/:id/consolidar` con `registros` y `claveIdempotencia`. Jobs se consulta en GET `/api/v1/trabajos/:id`. Únicamente filas LISTA confirmadas; las inválidas no bloquean filas independientes. La importación conserva el autor autenticado que confirma; no usa identidad técnica del worker.

Ejemplo del cuerpo de creación de importación (reemplazar archivoId por el UUID de la carga):

```json
{"archivoId":"11111111-1111-4111-8111-111111111111","fuente":"MANTENIMIENTO","opciones":{"hojas":[{"nombre":"Histórico","filaEncabezado":1,"columnas":{"placa":"A","realizadoEn":"B","tipo":"C","descripcion":"D","responsable":"E","resultado":"F"}}]}}
```

- `crearEnTransaccion` recibe la transacción de la fila: mantenimiento, auditorías y RegistroImportacion.resultado se confirman juntos. Revalida identidad y vigencia bajo bloqueo; no acepta estado operativo desde el XLSX. La idempotencia corresponde al registro consolidado del motor, no a una semejanza entre acontecimientos.
- GET `/api/v1/mantenimientos/:id/procedencia` exige INVENTARIO_CONSULTAR y ámbito del elemento. Responde `{ mantenimientoId, procedencia }`; procedencia contiene `registroId, importacionId, archivoId, fuente, versionAdaptador, hoja, fila, consolidadoEn`, o null para captura manual. No expone celdas ni descarga un original ajeno. Reutiliza resultado JSON y relaciones vigentes; no hay migración. Listado de mantenimientos e historial ya contienen su ID; la previsualización de hoja de vida añade `mantenimientoId` para consultar ese origen. El binario sigue sujeto a Storage.
- Comprobación reproducible: `npm run verify:nucleo-mantenimientos`, tipos sin emisión y lint. PostgreSQL, HTTP/JWT real, lease y rollback persistente siguen pendientes de aceptación.

## 2026-11-04 — Contratos de catálogo, recuperación y auditoría

- ActivosApi añade `profesoresPorIds` y `ubicacionesPorIds`: DTO escalares explícitos por conjunto, con transacción opaca opcional e inclusión de catálogos históricos. `resumenPorIds` admite `bloquear=false` para vistas de lectura; los comandos mantienen bloqueo predeterminado. Movimientos/Traspasos conservan sus campos públicos usando estos contratos y una instantánea RepeatableRead.
- Las cargas asociadas de evidencias/fotos persisten intención de recuperación antes del disco en Trabajo, con UUID/ruta/autor/correlación. Jobs recupera leases vencidos y reintenta hasta tres veces; registra resultado o alerta TRABAJO_FALLIDO. FK Restrict conserva archivos asociados, ENOENT es idempotente y colisión exclusiva cancela limpieza. No existe atomicidad disco/BD. Los trabajos internos de recuperación no admiten cancelación por usuario.
- POST/PATCH de ubicaciones mantienen autorización global; actor JWT y valores anteriores/posteriores quedan auditados en la misma transacción. Sin cambios de campos de respuesta.
- Sin migraciones ni dependencias nuevas. Aceptación PostgreSQL/Cosmos real pendiente; garantías y procedimiento en continuidad.

## 2026-11-04 — Originales oficiales, fotografías y búsqueda por ID

- La carga directa de instantánea oficial exige `ArchivoAlmacenado` IMPORTACION del actor; un administrador autenticado puede asociar archivos de otro autor. La publicación desde Importaciones conserva el autor del trabajo y la transacción ya existente.
- Nuevos `GET /inventarios-profesores/:id/original` y `/original/descarga`: metadatos de la versión y binario, respectivamente. Exigen identidad, `INVENTARIO_PROFESOR_GESTIONAR`, vínculo real del original y autoría o administrador. Incluyen versiones anteriores; no alteran fuentes. La búsqueda de placas mantiene prioridad de ruta estática.
- Nuevos `POST /grupos-similares/:grupoId/fotografias/archivos` (multipart `archivo`, ELEMENTO_EDITAR), `GET /grupos-similares/:grupoId/fotografias/:fotoId` y `/descarga` (INVENTARIO_CONSULTAR). Identidad obligatoria. Asociación y descarga comprueban todos los ámbitos del grupo y autoría del archivo o administrador. La ruta anterior de asociación por referencia se conserva y exige también propiedad. No se habilita lectura entre autores. Las descargas genéricas de fotos verifican asociación y ámbitos.
- Evidencias y fotos comparten helper de almacenamiento/compensación del archivo nuevo; no hay atomicidad disco/BD. La foto se comparte por grupo; la referencia repetida conserva idempotencia. Una nueva carga crea un archivo nuevo.
- `GET /elementos?buscar=<UUID>` incorpora coincidencia exacta por ID interno sin distinguir mayúsculas; conserva búsqueda textual por nombre/placa, ámbitos, filtros y paginación.
- Tipos, lint y pruebas puntuales ejecutados; aceptación PostgreSQL/Cosmos real pendiente. No se añadieron migraciones ni dependencias.

## 2026-11-04 — Carga y recuperación de evidencias

- `POST /elementos/:elementoId/evidencias/archivos`: multipart con campo `archivo`, máximo HTTP 10 MiB; Storage valida además límite configurado, contenido detectado y extensión. Exige Cosmos e `ELEMENTO_EDITAR`; devuelve la evidencia auditada con actor JWT.
- `GET /elementos/:elementoId/evidencias/archivos/:evidenciaId`: metadatos sin ruta física. La misma ruta con `/descarga`: binario adjunto con `private, no-store`. Exigen `INVENTARIO_CONSULTAR`, asociación al elemento, ámbito y autoría o administrador.
- La asociación por referencia conserva el contrato y rechaza archivos de otro autor con Cosmos activo salvo administrador. La descarga genérica de evidencias valida también asociación y ámbitos.
- Si falla la asociación se compensa solo el archivo nuevo. Disco y base no son atómicos. Aceptación PostgreSQL y Cosmos real pendiente.

## 2026-11-03 — Trabajos propios, staging e inventario oficial en borrador

- Se publican consultas, descarga y cancelación de trabajos propios, sin exponer parámetros ni leases.
- Nuevas rutas de importación, registros, decisiones por fila/lote y consolidación asíncrona; requieren JWT, administración global y propiedad.
- Se registra `INVENTARIO_PROFESOR` v1: consolidación en borrador y publicación completa explícita en un trabajo separado, según decisión del usuario.
- Contrato y límites en `08-plataforma-importaciones-staging.md`. Migraciones de staging y borradores aplicadas; total configurado: 19.

## 2026-11-03 — Sesión, archivos y protección de escrituras

- `GET /api/v1/sesion` devuelve identificador técnico, permisos y ámbitos efectivos del JWT, sin devolver token ni perfil personal; responde 503 cuando la autenticación Cosmos está desactivada.
- `POST /api/v1/archivos` recibe `multipart/form-data` con `archivo` y `tipo`, exige JWT y permiso de carga, y devuelve ID y metadatos sin ruta de almacenamiento. `GET /api/v1/archivos/:id` entrega un adjunto al administrador o al autor que conserve permiso para ese tipo. El proveedor local no genera URL temporal.
- `POST` y `PATCH` de ubicaciones, y las rutas de traspasos y bajas, exigen administrador global con Cosmos activo. Las acciones de traspaso y baja declaran los permisos técnicos correspondientes y toman el actor del JWT. En desarrollo con autenticación desactivada conservan el comportamiento previo.
- Los logs HTTP incluyen módulo e identificador técnico del usuario autenticado, sin registrar token ni cuerpo. Los trabajos fallidos definitivamente publican la alerta `TRABAJO_FALLIDO`.

## 2026-11-03 — Consulta administrativa de auditoría

- `GET /api/v1/auditoria` devuelve `{ items, total, pagina, tamano }` y admite filtros opcionales `actorId`, `accion`, `entidad`, `entidadId`, `correlationId`, `desde` y `hasta`. `pagina` inicia en 1 y `tamano` por defecto es 50, máximo 100.
- Con Cosmos activo, exige JWT, `AUDITORIA_CONSULTAR` y usuario administrador global (`ADMINISTRADOR` o `PERMISOS_ADMINISTRAR`). La ruta es de solo lectura. En desarrollo con `COSMOS_AUTH_REQUIRED=false` conserva el modo local sin autenticación.
- Filtros inválidos, acciones no catalogadas y rangos de fechas invertidos responden 400.
- Los eventos de auditoría siguen siendo inmutables: la base rechaza `UPDATE` y `DELETE`, y el contrato HTTP de auditoría solo publica lectura.

## 2026-11-03 — Escrituras autenticadas y filtros de depuración

- Con Cosmos activo, `POST /elementos` exige `ELEMENTO_CREAR`; `PATCH /elementos/:id`, observaciones y evidencias exigen `ELEMENTO_EDITAR`; las verificaciones exigen `INVENTARIO_VERIFICAR`. El actor se obtiene de `sub` y prevalece sobre cualquier `actorId` del cuerpo. El ámbito de la ubicación vigente se valida dentro de la transacción; la verificación valida también la ubicación observada. Los elementos sin ubicación actual requieren administrador o ámbito global.
- La carga de inventario oficial, los comandos y lecturas de conciliación, y las lecturas y escrituras de inventarios oficiales y del catálogo de profesores exigen `INVENTARIO_PROFESOR_GESTIONAR`, permiso global según el requisito de gestión. El actor de los comandos procede del JWT. El acceso por aula de solo lectura para esos contratos requiere una política institucional adicional; no se concedió acceso global mediante `INVENTARIO_CONSULTAR`.
- Los mantenimientos usan `INVENTARIO_CONSULTAR` para la lectura y `ELEMENTO_EDITAR` para crear o actualizar. Los grupos de similares y sus fotografías exigen `ELEMENTO_EDITAR` y ámbito para todos los elementos del grupo. La comprobación de escritura ocurre tras los bloqueos de los elementos afectados.
- `GET /conciliacion/pendientes` rechaza `origen`, `campoFaltante`, `severidad` y `estadoRevision` inválidos con `CAMPO_INVALIDO`. Los filtros de alerta se aplican antes del total y la página. `origen` se refiere a la asignación de responsabilidad vigente; una asignación histórica no da coincidencia. Las alertas del elemento se ordenan por severidad (ALTA, MEDIA, BAJA), fecha de creación descendente e ID descendente. La envoltura y parámetros de paginación se conservan.
- Con Cosmos desactivado se conserva la compatibilidad temporal de desarrollo con `actorId` en el cuerpo. La aceptación funcional de estos cambios queda pendiente.

## 2026-10-31 — Autorización de previsualizaciones documentales

- Con `COSMOS_AUTH_REQUIRED=true`, `GET /lai/previsualizacion` exige JWT, permiso `DOCUMENTO_LAI_GENERAR` y ámbito del `aulaId` solicitado.
- `GET /hojas-vida/elegibles`, `GET /hojas-vida/previsualizacion-lote` y `GET /hojas-vida/elementos/:elementoId` exigen JWT y `DOCUMENTO_HOJA_VIDA_GENERAR`. Las consultas por aula validan el ámbito solicitado; la consulta individual valida la ubicación actual dentro de su transacción de lectura. Sin permiso o ámbito devuelven 403 con el filtro público de errores.
- Los DTO de respuesta no cambiaron. En desarrollo, los guards conservan el comportamiento existente cuando `COSMOS_AUTH_REQUIRED=false`. Las demás rutas de Núcleo siguen pendientes de integración de permisos y actor autenticado.

## 2026-10-31 — Lecturas de inventario por ámbito

- Con `COSMOS_AUTH_REQUIRED=true`, `GET /elementos`, `GET /elementos/:id`, `GET /elementos/:id/historial` y `GET /ubicaciones` exigen JWT y `INVENTARIO_CONSULTAR`.
- Para un usuario sin ámbito global, el listado y el total se calculan en PostgreSQL únicamente sobre las aulas indicadas por su token. Detalle e historial de elementos ajenos devuelven 404. El listado de ubicaciones conserva la envoltura paginada y limita sus `items` y `total` a los IDs autorizados. Los administradores y el ámbito `*` conservan alcance global.
- Los campos de respuesta no cambiaron. Las escrituras y las consultas de profesores, inventarios y conciliación aún requieren autorización y tratamiento del actor autenticado.

## 2026-10-28 — Vista agrupada por profesor (RF-021)

- `GET /profesores-responsables/:id/elementos` incorpora el parámetro opcional `?agrupado=true`.
  - Sin el parámetro (`agrupado=false` o ausente), conserva retrocompatibilidad devolviendo la lista plana de elementos activos asignados actualmente al profesor.
  - Con `agrupado=true`, devuelve una estructura agrupada completa que diferencia:
    - `confirmados`: elementos vigentes con asignación activa en estado `CONFIRMADO`.
    - `pendientes`: elementos vigentes asociados al inventario o asignaciones del profesor en estado `PENDIENTE`.
    - `inconsistencias`: elementos vigentes asociados al inventario o asignaciones del profesor en estado `INCONSISTENCIA`.
    - `bajas`: elementos históricos asociados al profesor con estado administrativo `DADO_DE_BAJA` o vigencia finalizada.
    - `totales`: conteo consolidado por cada una de las 4 categorías.

## 2026-10-28 — Versionado concurrente de inventarios oficiales

- `POST /inventarios-profesores` conserva su solicitud y respuesta. Dos cargas simultáneas del mismo profesor se serializan antes de leer la última instantánea: ambas pueden quedar registradas en versiones consecutivas, con una sola vigente y las dos auditadas.
- La conciliación conserva sus resultados y su contrato; la lectura de filas candidatas y fuentes vigentes se resuelve en una consulta dentro de la transacción del elemento.

## 2026-10-27 — Orden de historial y bloqueo explícito

- `GET /elementos/:id/historial` devuelve `secuencia` y `fechaRegistro` en cada evento y ordena por secuencia descendente. `registradoEn` conserva la fecha efectiva usada anteriormente; una fecha efectiva antigua no altera el orden de registro. En eventos anteriores a la migración se aproximó el orden por fecha histórica e ID, pues el orden original no estaba almacenado.
- `ActivosApi.bloquearConjunto(ids, tx)` permite bloquear explícitamente IDs únicos en orden ascendente dentro de la transacción del consumidor. Los consumidores que encadenen comandos sobre varios elementos deben bloquear primero todo el conjunto en esa misma transacción.
- El bloqueo debe ocurrir antes de las lecturas que determinan los cambios, no solamente antes de escribir. Movimientos y Bajas emplean `resumenPorIds(ids, tx)` y Traspasos `detallesPorIds(ids, tx)`, que bloquean el conjunto; un consumidor sin esas lecturas debe llamar `bloquearConjunto` explícitamente.
- La consulta de historial utiliza una instantánea `RepeatableRead` para leer los eventos y sus secuencias de forma coherente.

## 2026-10-27 — Paginación, evidencias y bloqueos

- `GET /ubicaciones` devuelve `{ items, total, pagina, tamano }`; por defecto usa `pagina=1`, `tamano=25`, máximo 100, con orden por tipo, nombre e ID. **Cambio incompatible:** antes devolvía un arreglo; los consumidores deben leer `items` y recorrer páginas cuando corresponda.
- Las evidencias nuevas conservan además `archivoAlmacenadoId` como clave foránea interna. La solicitud y respuesta HTTP conservan `referenciaAlmacenamiento`; referencias históricas sin archivo de tipo `EVIDENCIA` quedan sin vínculo, sin borrar sus datos.
- `ActivosApi.resumenPorIds` y `detallesPorIds` adquieren los bloqueos en orden ascendente cuando reciben una transacción; conservan el orden de resultados solicitado. Las lecturas sin transacción no adquieren bloqueos.

## 2026-10-27 — Evidencias y concurrencia

- `POST /elementos/:id/evidencias` exige que `referenciaAlmacenamiento` sea el UUID de un `ArchivoAlmacenado` existente de tipo `EVIDENCIA`. El nombre y MIME deben coincidir con los metadatos del archivo. Rechaza referencias libres, archivos de otro tipo y metadatos incongruentes. La validación no proporciona carga ni lectura autorizada; la clave foránea se incorporó en la migración posterior documentada arriba.
- `GET /conciliacion/conflictos/:id` incluye el estado, severidad y fechas de las alertas de conciliación del elemento; la bandeja general autorizada de Plataforma sigue pendiente.
- `GET /inventarios-profesores/buscar-placa/:placa` incluye la versión y fecha de fuente del inventario y el identificador y nombre del profesor para cada coincidencia vigente.
- Los comandos internos de ubicación, responsabilidad y vigencia, la edición y mantenimiento comparten el bloqueo de la fila del elemento antes de leer su estado. La conciliación también bloquea y reintenta hasta dos veces conflictos de serialización. Las pruebas con PostgreSQL cubren verificaciones cruzadas con edición, baja y movimiento, así como conciliaciones simultáneas.

## 2026-10-27 — Integración interna del Núcleo

- `GET /elementos/:id/historial` incluye asignaciones históricas de responsabilidad y mantenimientos junto con estados, ubicaciones, observaciones, evidencias y verificaciones. Se comprobó el orden y la presencia de esos eventos en PostgreSQL.
- `Docs/Nucleo/precedencia-y-depuracion.md` registra las reglas implementadas y el procedimiento de resolución manual, con límites de autorización y documentos aún pendientes.
- Las versiones oficiales nuevas guardan `archivoOriginalId` como clave foránea a `ArchivoAlmacenado` de tipo `IMPORTACION`, manteniendo `referenciaArchivo` en el contrato actual. Se verificó el archivo físico y su lectura con huella en PostgreSQL; el acceso HTTP autorizado depende de Plataforma.
- `POST /conciliacion/inventarios/:inventarioId` considera placas de la versión vigente y su predecesora inmediata. Reconsidera altas y retiros de la fuente nueva sin volver a procesar placas presentes únicamente en versiones más antiguas; se verificó con tres versiones en PostgreSQL.
- Las consultas de elegibilidad, hoja de vida individual y previsualización por aula usan una instantánea `RepeatableRead`; ubicación, responsable, fotografía y mantenimientos se leen de un estado coherente.
- `GET /lai/previsualizacion` consulta el aula y sus fuentes oficiales en una instantánea `RepeatableRead`; carga las descripciones en un lote y las asocia por profesor y placa para evitar lecturas mezcladas o consultas por elemento.
- `POST /grupos-similares/:id/fotografia` exige un UUID de `ArchivoAlmacenado` de tipo `FOTOGRAFIA` con nombre y MIME coherentes. Guarda la relación por clave foránea y reutiliza el mismo registro si se envía dos veces. El binario se comprobó en PostgreSQL con `StorageService` y dos hojas de vida que comparten su identificador.
- `GET /hojas-vida/previsualizacion-lote?aulaId=` devuelve un DTO por elemento elegible y las exclusiones con causa. Conserva el espacio de fotografía vacío cuando falta, sin bloquear la preparación del lote.
- La previsualización del LAI deja vacía la descripción de una placa con responsabilidad confirmada cuando no hay una única descripción oficial aplicable. Devuelve advertencias `DESCRIPCION_OFICIAL_NO_DISPONIBLE` y `DESCRIPCION_OFICIAL_AMBIGUA`; no selecciona arbitrariamente una fila ni presenta el nombre operativo como descripción oficial.
- La conciliación sincroniza alertas persistentes por falta de coincidencias, coincidencias múltiples y conflicto temporal. La clave única evita duplicados al reejecutar; un cambio de condición o una resolución manual cierra la alerta anterior en la misma transacción. La resolución manual acepta un conflicto temporal abierto aunque el traspaso conserve responsabilidad `CONFIRMADO`.
- `POST /inventarios-profesores` acepta como `referenciaArchivo` el UUID de un archivo de tipo `IMPORTACION` ya almacenado; rechaza una referencia inválida o inexistente antes de cerrar la versión vigente y registra la importación en auditoría dentro de la transacción. La carga autorizada y recuperación del binario original continúan pendientes de Plataforma.
- `ActivosApi` publica consultas de resumen y detalle por identificadores, y comandos de ubicación, responsabilidad y vigencia. Movimientos, Traspasos y Bajas consumen las consultas y los comandos con la transacción del proceso.
- Los cambios de Movimientos conservan tránsito y novedad; Traspasos pasa la fecha efectiva firmada y el responsable anterior esperado.
- `AuditService` registra observaciones, evidencias, verificaciones y comandos internos en la misma transacción. Se verificó el flujo en un esquema temporal de PostgreSQL.
- La conciliación registra regla, candidatos, fechas y resultado en auditoría. Si el traspaso firmado es posterior a la fuente oficial vigente, lo conserva; si la fuente es posterior o falta fecha firmada, deja el conflicto temporal pendiente de resolución manual.
- `POST /conciliacion/conflictos/:id/resolver` confirma un profesor mediante una decisión manual justificada y auditable. Una reejecución de conciliación conserva esa decisión.
- `GET /conciliacion/conflictos/:id` incluye la asignación vigente y la última decisión auditada, con regla y fechas de las fuentes candidatas.
- La carga y lectura autorizada de archivos mediante `StorageService` sigue pendiente.

## 2026-10-26 — Semana 4 del Núcleo de activos y documentos

- `POST /conciliacion/elementos/:id` compara la placa con filas de instantáneas vigentes y registra una asignación de responsabilidad y un estado histórico cuando cambia el resultado. La misma entrada no duplica asignaciones.
- `POST /conciliacion/inventarios/:inventarioId` reconsidera elementos con placas presentes en todas las versiones del profesor, incluidas las retiradas de la versión nueva.
- `GET /conciliacion/pendientes`, `GET /conciliacion/conflictos/:id` y `GET /profesores-responsables/:id/elementos` exponen consultas para depuración y vistas por responsable.
- Una asignación existente con fuente `TRASPASO` se conserva. Falta acordar y modelar la prueba de firma y la precedencia temporal antes de automatizar su reemplazo.
- El envío de alertas y la resolución manual de conflictos siguen pendientes de las interfaces y reglas de Plataforma.

## 2026-10-26 — Semanas 5 y 6 del Núcleo de activos y documentos

- `GET /lai/previsualizacion` consulta ubicación y responsabilidad a la fecha de corte; toma la descripción de una instantánea oficial aplicable y devuelve filas y advertencias sin identificadores internos.
- `GET /hojas-vida/elegibles` evalúa los elementos vigentes de un aula; `GET /hojas-vida/elementos/:elementoId` arma una vista con ubicación, responsable, fotografía de grupo y mantenimientos actuales.
- `GET` y `POST /elementos/:id/mantenimientos` y `PATCH /mantenimientos/:id` registran el mantenimiento y permiten corregir descripción o resultado. Un estado operativo resultante se registra con su historial en la misma transacción.
- `POST /grupos-similares` asocia elementos vigentes de forma transaccional y `POST /grupos-similares/:id/fotografia` registra una referencia compartida por el grupo. El archivo binario aún requiere el servicio de almacenamiento.
- La generación y descarga de archivos, la conservación de fotografías y los trabajos asíncronos siguen pendientes de Plataforma y de sus contratos documentales y de almacenamiento.

## 2026-10-26 — Semana 3 del Núcleo de activos y documentos

- Los ocho endpoints de profesores responsables e inventarios oficiales del plan están implementados bajo `/api/v1`.
- Las respuestas de metadatos de inventario incluyen `autorId` junto con profesor, referencia del archivo, fecha de fuente y fecha de carga.
- La búsqueda por placa usa instantáneas vigentes; las versiones anteriores siguen disponibles por `GET /inventarios-profesores/:id` y `GET /inventarios-profesores/:id/filas`.
- La conservación del archivo binario original y la conciliación efectiva quedan pendientes de almacenamiento y del servicio de conciliación, respectivamente.

## 2026-10-26 — Semana 2 del Núcleo de activos y documentos

- Los GET, POST y PATCH de elementos y ubicaciones del plan están disponibles bajo `/api/v1` en el arranque normal.
- `GET /elementos/:id/historial` incluye evidencias y los cinco valores de cada registro de estado, junto con ubicación, observaciones y verificaciones en orden cronológico descendente.
- `GET /elementos` conserva `pagina`, `tamano` y la respuesta `{ items, total, pagina, tamano }` por compatibilidad con el contrato existente.
- `POST /elementos/:id/evidencias` registra una referencia de almacenamiento; el archivo debe cargarse por el servicio de almacenamiento cuando esté integrado.
- Se verificó el flujo de historial antes y después de una verificación: conserva el estado previo y agrega el estado posterior y el evento de verificación.
- La integración de auditoría y almacenamiento sigue pendiente del contrato y los servicios de Plataforma descritos en `00-acuerdos-plataforma.md`.

## 2026-10-21 — Semana 1 del Núcleo de activos y documentos

- Se amplió `ActivosApi` con `ElementoDetalle`, estados actuales, ubicación y responsable actuales.
- Se definió el comando `CambioResponsabilidadCmd` y el método interno `cambiarResponsabilidad`.
- Los comandos de ubicación, responsabilidad y vigencia usan `TransaccionActivos`, un marcador opaco que evita el acoplamiento a Prisma.
- `buscarPorPlaca` conserva su firma pública y documenta que la implementación normaliza la entrada antes de consultar.
- No se renombraron campos ni códigos de error públicos ya publicados.


## 2026-11-07 — Consumo Frontend real: operaciones de Bodega y LAI XLSX

Sin nuevos endpoints ni cambios de contrato backend. `/inventarios/bodega` consume GET `/bodega/insumos`, GET kardex por insumo, POST aperturas/reabastecimientos/ajustes, GET/POST `/bodega/entregas`, GET detalle y POST confirmar por ID. Se reemplaza el formulario de demostración que usaba `/bodega/operaciones`. Actor desde sesión; las existencias mostradas son respuesta del servidor.

La sección LAI en `/inventarios/documentos` sustituye el CSV local por POST `/lai/generaciones`, GET estado y GET descarga binaria autenticada del XLSX. Conserva metadatos/advertencias y no anuncia éxito antes de COMPLETADO. Consulta todas las páginas de `/ubicaciones` para ofrecer aulas; este catálogo exige INVENTARIO_CONSULTAR adicional al permiso DOCUMENTO_LAI_GENERAR y al ámbito del generador. Rechazos de autorización se muestran sin reemplazarlos por datos ficticios. Clave de solicitud reutilizada al reintentar el mismo formulario mientras la pantalla está montada; ID visible para consulta manual posterior. No hay generación ni almacenamiento binario local simulado.


## 2026-11-07 — Frontend de fotografías y expediente técnico real

Sin cambios de contrato backend: Documentos consume POST `/grupos-similares`, POST `/grupos-similares/:grupoId/fotografias/archivos`, GET metadatos y GET descarga por fotografía. Reutiliza carga/asociación existente sin un segundo POST de referencia libre ni actor enviado en cuerpo. No hay GET de catálogo de grupos: la interfaz solicita IDs reales y muestra el ID creado.

El expediente reutiliza el panel existente de hoja de vida y agrega GET detalle de elemento, historial (conservando secuencia/fechas del servidor), POST multipart `/elementos/:id/evidencias/archivos` y descarga autorizada de evidencias. La selección de elementos ahora permite búsqueda y paginación de cien con total, en lugar de limitar el acceso al primer lote. Se retiran las fotografías y el expediente ficticios de la vista documental, preservando los contratos de mantenimiento y generación PDF ya conectados.


## 2026-11-07 — Frontend: hojas de vida por aula

Se añade el panel real HojasVidaAulaPanel en Documentos, sin cambios backend. Consulta GET `/hojas-vida/previsualizacion-lote?aulaId=...` y solicita POST `/documentos/generaciones` con `{ tipo: "HOJA_VIDA", solicitud: { aulaId, claveIdempotencia } }`, que usa el adaptador HOJA_VIDA_AULA existente. Consulta estado por ID del lote; muestra totales, captura, exclusiones/motivos y estados/errores de cada hijo. Descarga cada PDF hijo mediante el contrato documental existente, solo si está COMPLETADO y tiene descarga. No se ofrece ZIP ni descarga del padre, porque el backend exige resultados individuales.

Aulas del catálogo real recorriendo todas sus páginas (INVENTARIO_CONSULTAR); generación sujeta a DOCUMENTO_HOJA_VIDA_GENERAR y ámbito. Se comunica el límite existente de 100 elementos vigentes por aula; se conserva la decisión del servidor sobre elegibilidad, ausencia de fotografía y selección definitiva. Clave estable para reintentar la misma solicitud mientras el panel permanezca montado, cerrojo frente al doble envío y ninguna repetición automática de escrituras. Una nueva generación requiere acción explícita tras terminar el lote anterior. Los errores de seguimiento permiten retomar manualmente por ID.


## 2026-11-07 — Frontend de responsables oficiales y conciliación

Sin nuevos endpoints ni cambios backend. La vista `/inventarios/responsables` sustituye profesores/inventarios/elementos ficticios por GET/POST/PATCH `/profesores-responsables`, consulta de versiones por profesor, elementos `?agrupado=true`, filas de versión y descarga autenticada del original. Se conservan versiones históricas consultables. La carga/publicación desde staging de profesores no se conectó en este bloque y no se muestra un formulario de carga simulado.

ConciliacionReal usa GET `/conciliacion/pendientes` paginado (25), filtros publicados de origen/campo faltante/severidad/estado; GET detalle de conflicto con fuentes/versiones/fechas/última decisión/alertas; POST conciliación individual y POST resolución con profesor explícito/justificación. POST conciliación de inventario usa clave estable por inventario, seguimiento GET `/trabajos/:id`, consulta manual por ID y acción explícita para una nueva corrida después del estado terminal. El detalle final se actualiza desde el servidor; no se decide precedencia ni se fabrican estados en el cliente. La bandeja real también sustituye la sección local de depuración renderizada en Importaciones, sin conectar los demás formularios locales de esa vista.

Los clientes nuevos usan API real incluso con el modo de demostración general habilitado. Actor desde JWT, control backend de administración global y permiso INVENTARIO_PROFESOR_GESTIONAR; errores con código/correlación. No hay reintentos automáticos de escrituras. La interfaz indica consultar listado/trabajo tras perder una respuesta. No se ampliaron autorizaciones ni reglas de resolución.


## 2026-11-07 — Carga oficial de profesores desde staging en Frontend

Nuevo panel ImportacionProfesores dentro de Responsables oficiales, enlazado desde Importaciones. Se retira INVENTARIO_PROFESOR del selector de carga de demostración. Sin cambios backend: carga multipart `/archivos` tipo IMPORTACION; POST `/importaciones` con fuente INVENTARIO_PROFESOR, profesorResponsableId, fechaFuente YYYY-MM-DD y mapeo explícito de 1–20 hojas (nombre exacto, encabezado, columnas distintas placa/descripcion A–ZZ).

Procesamiento mediante Jobs existente; filas paginadas de 50 con originales, normalizados, clasificación, motivos, decisión y error. CONFIRMAR solo para LISTA; OMITIR explícito para filas no incluidas. La consolidación de seleccionadas confirmadas crea el borrador, sin publicar. GET `/inventarios-profesores/importaciones/:id/borrador` consulta estado/ID publicado; POST `/publicar` es una acción separada con confirmación expresa. El servidor exige todas las filas decididas, confirmadas consolidadas sin error y alguna fila confirmada. La interfaz no considera PUBLICADO el lote por el mero estado COMPLETADO de un trabajo.

Se conserva el ID del archivo ya cargado si falla registrar staging; ID de importación y trabajo visibles y consultables manualmente. Claves estables por selección durante reintentos de consolidación; tras estado terminal se permiten nuevas solicitudes explícitas para filas aún sin consolidar. No hay reintentos automáticos de escrituras. Publicación reutiliza la idempotencia backend por importación, sin crear otra versión desde el cliente. Autor desde sesión y administración global/propiedad del staging; catálogo de profesores y consultas posteriores además conservan INVENTARIO_PROFESOR_GESTIONAR. Conciliación posterior separada.


## 2026-11-07 — Frontend de Auditoría conectado

La ruta `/inventarios/auditoria` sustituye los eventos de demostración por GET `/auditoria`, sin cambios backend. Filtros exactos publicados: actorId, accion, entidad, entidadId, correlationId, desde, hasta; página y tamaño de 25/50/100 (máximo 100). Acciones conforme al catálogo actual de AuditService. Fechas de entrada en hora local del navegador convertidas a ISO UTC; resultados mostrados en America/Bogota con fecha original en detalle.

Detalle obtenido de la misma respuesta paginada: identidad del evento, actor, fuente/correlación y valoresAntes/valoresDespues, conservando las redacciones del servidor. No se inventan nombres de usuario, IP de origen, módulos ni un endpoint adicional de detalle. No hay edición ni eliminación de eventos. Se usa request con credenciales/correlación, siempre API real; AbortSignal y descarte de respuestas obsoletas al cambiar consulta/desmontar. Error de red o permisos no se muestra como una lista vacía exitosa ni activa demostraciones. Se retira el perfil/fecha ficticios de la cabecera de Auditoría.

Autorización existente: Cosmos, administración global y AUDITORIA_CONSULTAR. Sin ampliación de permisos. Comando focal frontend: `npm run verify:auditoria`.


## 2026-11-09 — Consumo Frontend de mantenimiento: evidencias, corrección y procedencia

Sin cambios de contrato backend. POST /elementos/:id/mantenimientos transmite evidenciaIds seleccionados, antes siempre []; el listado conserva sus evidencias para consulta/descarga autorizada. PATCH /mantenimientos/:id envía solo descripción/resultado modificados y no vacíos. GET /mantenimientos/:id/procedencia muestra metadatos o procedencia nula sin ampliar acceso al archivo original. Se reutilizan actor/permisos/ámbito/auditoría y errores públicos existentes. Comando frontend npm run verify:mantenimientos. Aceptación HTTP/PostgreSQL/Cosmos/Storage pendiente.


## 2026-11-09 — Corrección Frontend de previsualización LAI

Sin cambios backend. El panel utiliza GET /lai/previsualizacion con aulaId UUID y fechaCorte ISO UTC; elimina el listado general por nombre de aula y su posible origen mock. Previsualización y solicitud de generación comparten los criterios de aula/corte. La tabla usa el DTO documental de filas/valores/fuentes/advertencias y conserva vacíos. Cambios de filtros invalidan la vista y se descartan respuestas canceladas. Errores no activan fallback; advertencias no bloquean generación. Comando frontend npm run verify:previsualizacion-lai. Aceptación persistente e institucional separadas.


## 2026-11-09 — Frontend real de inventario general y ubicaciones

Sin cambios backend. Listado usa filtros publicados por IDs y respuesta de resumen; detalle lee estados/ubicación/responsable reales. POST /elementos envía nombre/ubicacionId/placa/atributosTecnicos; PATCH envía solo campos permitidos y reconsulta detalle. Observaciones y verificaciones usan endpoints dedicados; historial y archivos usan recorridos existentes. /inventarios/ubicaciones sustituye la redirección por catálogo paginado, alta por tipo y renombrado sin cambio de tipo. Clientes siempre reales para estas vistas, actor/ámbito desde backend, sin reintentos automáticos. Se conservan filtros/página al volver de detalle mediante almacenamiento de consulta validada. Comando frontend npm run verify:inventario-ubicaciones. Aceptación integrada pendiente; Dashboard fuera del alcance.
# 09/11/2026 — Plataforma: revisión enfocada de pendientes anteriores

Contrato 18 consolida consumo HTTP, precedencia y verificación breve. Sin cambios de rutas, respuestas ni migraciones. Jobs registra categoría por intento y fallo de polling con código fijo; health emite eventos de indisponibilidad/recuperación de PostgreSQL. Plan 04 reconcilia evidencia del Informe 4 y marca extracción sintética de 10.000 filas (729 ms). Worker/health comprobados con dobles de persistencia/dependencia; aceptación PostgreSQL no ejecutada. Pendientes: reinicio/concurrencia real, demás dependencias, catálogos y acuerdos institucionales.



## 2026-11-10 — Frontend: procedencia técnica histórica por campo

Sin cambios backend. El expediente consume GET /hojas-vida/elementos/:elementoId/procedencia con sesión/ámbito del contrato 17. Presenta valor histórico y vigente guardado, archivo derivado, hoja/fila, importación/registro, versión, consolidación y metadatos XLSM sin confluirlos ni otorgar descarga. Distingue lista vacía de errores y cancela consultas del elemento anterior. Comando frontend npm run verify:procedencia-tecnica. Aceptación persistente pendiente; no se amplía el origen histórico.


## 2026-11-10 — Frontend real de alertas y notificaciones

Sin cambios backend. /inventarios/alertas usa GET /alertas y GET /notificaciones independientemente, con filtros/DTO reales y sin gateway mock. POST /alertas/:id/resolver solo reconoce TRABAJO_FALLIDO abierto; no se usa /acciones ni se resuelven conflictos genéricamente. PATCH individual de lectura seguido de consulta, y PATCH /notificaciones/leer-todas colectivo del destinatario JWT, incluyendo pendientes fuera de filtros. Sin actor/usuario/audiencia libre ni estados optimistas. Se conservan enlaces de origen, se rechazan destinos inseguros y se abre el módulo disponible para detalles de Movimientos/Entregas aún sin página propia. Comando frontend npm run verify:alertas-notificaciones. Aceptación persistente pendiente.

## 2026-11-11 — Solicitud histórica DOCX (parcial)

Contrato [28](28-solicitudes-historicas-traspaso.md): POST /solicitudes-historicas/traspasos incorpora en staging sin aplicar. Resolución manual y vínculo operativo pendientes; siete pruebas focales aprobadas, aceptación integrada pendiente. Sin migraciones.


## 2026-11-11 — Lectura delegada y Cosmos

Contrato [29](29-lectura-oficial-delegada-cosmos.md): consultas oficiales por aula, revalidación Storage y comprobación adicional /auth/me configurable. RF-079 exclusivamente global, decisión cerrada. Jobs/revocación por identidad siguen pendientes de contrato. Métricas sin cambio.


## 2026-11-11 — Revisión de solicitudes Word

Contrato28 ampliado: selección auditada de bienes/profesores y GET preparación. No aplica operación ni altera fuente. Contrato29 aclara incompatibilidad HMAC/JWKS y falta de ámbito/consulta de servicio para Jobs. 30/32 y9/32 conservados.


## 2026-11-11 — Solicitudes de baja y propuestas RF-073

Contrato [30](30-solicitudes-baja-propuestas.md): ingreso PDF de baja como solicitud pendiente, revisión y propuestas textuales sin placa en solicitudes. Sin aplicación histórica ni migración. Python/pypdf como dependencia de ejecución explícita. 30/32 y9/32 conservados.


## 2026-11-11 — RF-073 LAI y validación explícita de fechas

Contrato [31](31-lai-sin-placa-ejemplos-historicos.md): propuestas LAI sin placa y elementoId opcional en revisión, snapshot solo servidor y revalidación. Verificación actual rechaza fecha/revisor históricos con400, sin importar retrospectivamente. Ejemplos ficticios distinguidos de evidencia real. Matriz sin cambio.


## 2026-11-11 — Modo ME de autenticación oficial

COSMOS_AUTH_MODE=ME consume directamente /auth/me para el Bearer real, deriva cuenta/permisos actuales sin clave compartida local ni JWKS previo. Ámbitos vacíos si no los publica Cosmos; Jobs por autor pendiente. Configuración validada y HTTPS en producción. Contrato31 complementa y supera el bloqueo del consumidor del29, sin cerrar aceptación.


## 2026-11-13 — Soporte de solicitudes históricas

Contrato [32](32-soporte-solicitudes-historicas.md). Revisión documental de traspaso y baja con fecha efectiva, autor, huella y auditoría. Preparación muestra los faltantes; 32 conserva estado parcial.


## 2026-11-13 — Diagnóstico temporal y verificación documental

Contrato [33](33-diagnostico-temporal-verificaciones-documentales.md). Preparación añade diagnóstico por bien. Importaciones admite VERIFICACION_HISTORICA v1 como antecedente documental.


## 2026-11-13 — Aplicación histórica de solicitudes y verificaciones

Contrato [34](34-aplicacion-historica.md). Traspaso y baja aplicables por conjunto compatible. Verificación histórica disponible en historial con procedencia y precedencia de hechos posteriores. Pruebas funcionales diferidas.

