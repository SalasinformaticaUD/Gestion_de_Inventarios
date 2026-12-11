# Plan de implementación backend - Plataforma, datos e integración

Fecha base: 20/10/2026

Reconciliación de casillas — 09/11/2026: se separaron componentes implementados de acuerdos/aceptaciones pendientes. En particular, seed de 20 permisos, enums técnicos, CORS configurable, estructura modular, validación JWT, consulta de auditoría, validación básica de archivos, respaldo/restauración, métricas y alertas técnicas tienen marca propia y referencia. Las notas fechadas anteriores son históricas. Los acuerdos oficiales, catálogos adicionales y pruebas operativas conservan casillas abiertas. El número de casillas cambió por desglose y no representa una nueva métrica de entregables.

Este plan corresponde al frente de Plataforma, datos e integración definido para 1 persona. Su responsabilidad es preparar y mantener las capacidades transversales del monolito modular: NestJS, PostgreSQL, Prisma, autenticación y permisos de Cosmos, archivos, auditoría, notificaciones, trabajos asíncronos, importaciones, exportaciones, observabilidad y convenciones de API.

Este frente desbloquea a los demás, pero no es dueño de todas sus reglas. Plataforma entrega infraestructura y contratos; cada módulo funcional aporta sus validadores, adaptadores de importación y modelos documentales.

---

## 0. Reglas del frente

Actualización enfocada del 09/11/2026 (contrato 18): reconciliadas casillas de documentos/paquetes y mezcla de filas contra Informe 4; precedencia de las fuentes implementadas publicada; 10.000 filas extraídas en 729 ms con lector/hilo reales. HTTP ya mide consultas por ruta y Jobs ahora distingue categoría de importación/exportación por intento. Se añadieron eventos de caída/recuperación observada de PostgreSQL y fallo de reclamación con código fijo. Worker comprobado brevemente con persistencia simulada; quedan abiertas aceptación persistente, alertas de otras dependencias y monitoreo operativo. Build/lint correctos; no se ejecutaron suites extensas ni conexiones de aceptación. Las notas fechadas anteriores son historia y no sustituyen este estado ni el motor documental ya implementado.

- [x] Mantener una sola aplicación backend desplegable con módulos y dependencias explícitas.
- [ ] No conectar módulos directamente a bases ajenas ni compartir tablas mediante accesos informales.
- [ ] Integrarse con la autenticación y permisos de Cosmos; no crear un sistema de usuarios paralelo.
- [ ] Proteger secretos, tokens, archivos y datos personales.
- [ ] Definir contratos comunes antes de que cada frente invente uno diferente.
- [x] Tratar importaciones y exportaciones masivas implementadas como trabajos persistentes y reintentables (Jobs, staging, generaciones y paquetes; contratos 08/09/13/16).
- [x] Conservar originales, evidencias y documentos con metadatos verificables (ArchivoAlmacenado, SHA-256, referencias protegidas y capturas documentales; retención pendiente en 4.1/7).
- [ ] No incorporar reglas de negocio específicas dentro de utilidades genéricas.
- [x] No permitir edición o eliminación de auditoría desde la interfaz (AuditController solo GET; inmutabilidad descrita y acreditada en 5.1).
- [ ] Cada cambio transversal incluye prueba smoke/e2e, documentación y estrategia de compatibilidad.
- [ ] Cerrar cada fase con pruebas, e2e, compilación TypeScript y migraciones desde cero.

---

## 1. Semana 1 - Infraestructura base del monolito modular

Objetivo: dejar una API consistente para el trabajo paralelo.

### 1.1 Proyecto y configuración

Revisión actual del 09/11/2026: contrato 19. Se endurecieron FRONTEND_URL/JWKS y cabeceras Bearer; catálogo estático comprobado sin DB (20 permisos definidos/usados), arquitectura verificada y corrupción truncada convertida a error 400. Verificaciones enfocadas; acuerdos oficiales y aceptación de semanas 1/2 permanecen abiertos. No se marcan casillas de aprobación por estas correcciones.

- [x] Crear o ajustar proyecto NestJS con TypeScript.
- [x] Configurar `@nestjs/config` y validación de variables.
- [x] Crear `.env.example` sin secretos.
- [x] Definir al menos `DATABASE_URL`, `PORT`, `FRONTEND_URL`, configuración JWT Cosmos, almacenamiento y límites de archivos (definidas en .env.example y validateEnvironment; los valores oficiales y la aceptación del contrato Cosmos permanecen en 3.1).
- [x] Configurar CORS restringido al origen del frontend configurado (configureApp y validación FRONTEND_URL; rechazo de origen distinto comprobado previamente).
- [ ] Confirmar y configurar el origen oficial del frontend de Cosmos en el entorno de despliegue.
- [x] Definir prefijo y versionado de API (`/api/v1`).
- [x] Crear `GET /api/v1/health` con salud de proceso y PostgreSQL.

### 1.2 Convenciones HTTP

- [x] Configurar `ValidationPipe` con transformación y lista blanca para DTO de clases nuevos.
- [x] Crear formato uniforme de error con código, mensaje, detalles y correlación.
- [ ] Acordar respuesta, paginación, orden y filtros (convención propuesta a partir de Núcleo; falta acuerdo entre frentes).
- [ ] Acordar representación de fechas, zonas horarias, enums y cantidades (convención documentada; falta acuerdo entre frentes).
- [x] Documentar 400, 401, 403, 404, 409, 422 y 500.
- [x] Generar documentación OpenAPI o contrato equivalente.

### 1.3 Monolito modular

- [x] Crear estructura técnica de módulos de dominio (catálogo, tokens públicos, composición y verificación de arquitectura implementados).
- [ ] Registrar aprobación explícita de estructura y responsabilidades entre los frentes.
- [x] Consolidar el catálogo técnico de módulos, propietarios, contratos y superficies públicas (architecture.modules.json; composición Nest y consumidores reales verificados).
- [x] Definir módulos compartidos mínimos sin crear un contenedor genérico de toda la lógica.
- [x] Prohibir importaciones directas de repositorios Prisma pertenecientes a otro módulo (lint comprueba imports, exports, `import()` y `require()` con rutas literales; prueba negativa incluida).
- [x] Definir interfaces de servicios internos y reglas para evitar ciclos (ACTIVOS_API, BODEGA_API y CONSULTAS_OPERATIVAS_API, interfaces comunes de extensión; resolución TypeScript, límites y grafo completo en lint, con 139 archivos verificados).

Criterio de cierre: cualquier frente puede crear un módulo que herede configuración, validaciones, errores y documentación comunes.

Actualización del 05/11/2026: se cerró la parte implementable de 1.3. Activos publica solo ACTIVOS_API; Bodega y consultas operativas cuentan con contratos consumidos y tokens exportados. El verificador comprueba límites, superficie NestJS y ciclos de ejecución. Compilación, lint, composición e integración PostgreSQL correctos; rollback de insumo/kardex/auditoría comprobado. No se ejecutaron pruebas unitarias. La aprobación explícita entre frentes permanece abierta; contrato y responsabilidades en `Docs/Contratos/10-monolito-modular-contratos-internos.md`.

---

## 2. Semana 1 - PostgreSQL y Prisma compartido

Objetivo: centralizar persistencia y migraciones.

- [x] Crear la base de datos `gestion_de_inventarios` en PostgreSQL.
- [x] Crear `PrismaModule` y `PrismaService`.
- [x] Configurar conexión mediante `DATABASE_URL`, cierre ordenado y cliente generado.
- [x] Aplicar la migración inicial de Prisma `20261021000000_nucleo_activos_integridad` (migración N.º 1).
- [x] Definir convención inicial de nombres, UUIDs, timestamps y vigencia temporal.
- [x] Preparar migraciones reproducibles desde un esquema vacío y comprobarlas con `npm run verify:migrations`.
- [x] Crear seed mínimo de permisos del módulo: 20 códigos/descripciones en permissions.json y seed.cjs con upsert transaccional idempotente. Aplicación PostgreSQL e idempotencia acreditadas previamente; revisión estática actual: 20 definidos/usados.
- [x] Definir tipos y estados técnicos actuales mediante enums del esquema Prisma y sus migraciones; no requieren filas ficticias de seed.
- [ ] Identificar y acordar otros catálogos/datos técnicos necesarios con los frentes; agregar seed únicamente para catálogos aprobados que lo requieran.
- [x] Implementar índices iniciales de placa, ubicación, responsable, trabajos, notificaciones y kardex (schema/migraciones; ocho prefijos físicos acreditados previamente).
- [ ] Acordar índices iniciales para placa, ubicación, responsable, trabajos, notificaciones y kardex (8 prefijos de índices requeridos comprobados en PostgreSQL por verify:week1-catalogs; falta registrar validación con los frentes).
- [x] Definir patrón de transacciones que permita operaciones entre módulos mediante servicios de aplicación (Movimientos usa `ActivosApi` con el mismo cliente; verificado en PostgreSQL temporal).
- [x] Crear pruebas de conexión, migración y rollback (incluye respaldo y restauración de un esquema temporal tras un cambio posterior).

Criterio de cierre: los módulos usan una única infraestructura Prisma sin crear clientes o conexiones propias.

Verificación del 26/10/2026: `npx prisma migrate status` conectó a la base `gestion_de_inventarios` en PostgreSQL e informó que las cuatro migraciones existentes están aplicadas y que el esquema está actualizado. La ejecución desde un esquema vacío también pasó; la prueba de reversión operativa permanece pendiente.

Avance de Semana 1 del 26/10/2026: compilación, lint, 64 pruebas unitarias y 24 e2e exitosas; `npm run verify:migrations` aplicó cuatro migraciones en un esquema temporal vacío, verificó el seed idempotente de 20 permisos y comprobó rollback transaccional. La migración del catálogo y el seed también se aplicaron a `gestion_de_inventarios`. Contratos y decisiones iniciales en `Docs/Contratos/01-plataforma-semana-1.md`. Siguen pendientes los acuerdos con los frentes y Cosmos, los índices de modelos futuros y la prueba operativa de reversión de un despliegue.

Actualización del 27/10/2026: se verificó una operación real entre Movimientos y Activos sobre PostgreSQL temporal (`npm run verify:platform-transactions`), se amplió y probó el lint de límites entre módulos, y `npm run verify:restore` restauró un respaldo de un esquema temporal después de introducir un cambio. El respaldo de la base configurada se guardó en `.temp/` antes de aplicar las migraciones 7 a 14; `prisma migrate status` confirmó las 14 migraciones. La restauración comprobada fue de un esquema de prueba, no de la base operativa completa.

Revisión cruzada del 03/11/2026: el Informe 7 de Núcleo reporta que `verify:migrations` aplicó 17 migraciones desde un esquema vacío. Esto confirma reproducibilidad del estado actual de migraciones, pero no informa que las 17 estén aplicadas en la base configurada. Los informes 3 y 4 de Módulos Paralelos verifican guardas, actores, permisos y ámbitos en movimientos, bodega y entregas, e integración idempotente de notificaciones. El Informe 7 de Núcleo confirma avances de autorización en lecturas, previsualizaciones y parte de las escrituras; quedan rutas y aceptación con Cosmos real. El Informe 2 de Frontend completa las secciones 0 a 4.3 del plan visual, aunque indica que los módulos distintos a activos aún usan mocks mientras se publican contratos backend.

---

## 3. Semana 1 y 2 - Identidad, permisos y ámbito Cosmos

Objetivo: autorizar cada acción con el mismo modelo del ecosistema Cosmos.

### 3.1 Integración

- [ ] Confirmar emisor, firma, claims y renovación del JWT común.
- [x] Implementar validación de token JWT mediante firma/JWKS, emisor y audiencia (CosmosJwtService). Contrato/configuración y aceptación oficial pendientes en la casilla anterior.
- [ ] Validar usuario activo con la fuente/claim oficial de Cosmos una vez acordada.
- [x] Crear decorador/helper de usuario actual (`UsuarioActual` está disponible y lo consumen Núcleo y Módulos Paralelos).
- [ ] Implementar guard de acceso al aplicativo de Inventarios.
- [x] Implementar guard de acción y ámbito: global, aulas asignadas o bodega (guard y servicio comunes publicados; Módulos Paralelos los usa en movimientos y bodega, Núcleo los integra parcialmente; sigue abierta la cobertura de todas las rutas).
- [x] Mantener profesor responsable como persona separada del usuario Cosmos (profesor institucional y usuario autenticado son entidades distintas, confirmadas en los flujos de inventarios oficiales y traspasos).

Revisión cruzada al 03/11/2026: el contrato de claims y configuración JWT está documentado en `Docs/Contratos/05-autenticacion-cosmos.md`, y Módulos Paralelos reporta JWT firmado mediante JWKS, guards de actor/permiso/ámbito y E2E de movimientos y bodega. Núcleo ya consume esos guards en lecturas y previsualizaciones, y reporta autorización parcial de escrituras. No se cierra la integración común: el entorno de ejemplo mantiene `COSMOS_AUTH_REQUIRED=false`, faltan pruebas con JWKS/asignaciones oficiales y aún hay rutas sin guard. Las casillas anteriores describen cobertura de toda la plataforma, no solo existencia de los componentes.

### 3.2 Permisos mínimos

- [x] Consultar inventario (elementos, historial, ubicaciones y previsualizaciones protegidos por permiso y ámbito; Informe 7 de Núcleo).
- [x] Crear/editar elemento (rutas con `ELEMENTO_CREAR`/`ELEMENTO_EDITAR`, actor JWT y comprobación de aula dentro de la operación).
- [x] Verificar inventario (ruta con `INVENTARIO_VERIFICAR`, actor JWT y ámbitos de ubicación vigente y observada).
- [x] Iniciar, confirmar y resolver movimiento según ámbito (recorrido E2E con varios orígenes, confirmación parcial, novedad y resolución; Informe 4 de Módulos Paralelos).
- [x] Gestionar inventarios de profesor (lecturas y carga protegidas por `INVENTARIO_PROFESOR_GESTIONAR`; actor de escritura tomado del JWT).
- [x] Generar cada tipo de documento (autorización por permisos específicos de LAI, hoja de vida, traspaso y baja, con ámbito/administración global según el tipo; la aprobación de plantillas corresponde a la sección 9).
- [ ] Aplicar traspaso firmado y baja (rutas protegidas con permisos específicos y actor JWT; por ahora se exige administrador global hasta definir el ámbito para usuarios delegados).
- [x] Consultar, ingresar, entregar y ajustar bodega (permisos por ámbito y recorrido E2E de Bodega/Entregas; Informe 4 de Módulos Paralelos).
- [x] Consultar auditoría con AUDITORIA_CONSULTAR y administración global (AuditController, PermisosGuard y AdministradorGlobalGuard).
- [ ] Integrar administración/asignación de permisos con Cosmos. Revisión local del 09/11: Software Monitorías contiene CRUD de roles/permisos/usuarios, pero utiliza JWT con secreto compartido; no se acreditó que sea la autoridad Cosmos compatible con JWKS de Inventarios. CosmosAsignacionesService solo consulta destinatarios. Falta identificar el proyecto/contrato oficial de administración; no se conectan escrituras a otro aplicativo por similitud de nombres.

### 3.3 Pruebas

- [ ] Ruta sin token, token inválido y usuario inactivo.
- [x] Acción sin permiso (403 verificado en LAI y otros contratos; informes 4 de Módulos Paralelos y 7 de Núcleo).
- [x] Acción fuera del ámbito de aula rechazada (403 verificado en operaciones de movimiento y lecturas; informes 4 y 7).
- [x] Administrador con alcance global (HTTP de reportes globales: administrador sin ámbitos asignados obtiene 200; lector sin administración global recibe 403. Identidades de control, sin aceptación oficial Cosmos).
- [x] Permisos devueltos al frontend sin exponer datos innecesarios (`GET /api/v1/sesion` devuelve ID, permisos y ámbitos efectivos del JWT, sin perfil ni token).

Criterio de cierre: los demás frentes pueden proteger controladores y servicios sin reimplementar autorización.

Estado comprobado por otros frentes: Movimientos Internos, Bodega y Entregas tienen pruebas de permisos por actor y ámbito; Núcleo añade pruebas con guards para lecturas, escrituras y previsualizaciones. La aceptación contra Cosmos real, la verificación de usuario activo y la cobertura total de rutas permanecen pendientes.

---

## 4. Semana 2 - Archivos y evidencias

Objetivo: almacenar de forma segura originales, fotografías, firmas y documentos generados.

### 4.1 Servicio común

- [x] Definir interfaz de almacenamiento independiente del proveedor físico.
- [x] Generar identificadores no predecibles y rutas lógicas por tipo de recurso.
- [x] Guardar nombre original, MIME detectado, tamaño, huella, autor y fecha.
- [x] Validar extensión, firma de contenido y tamaño (StorageService; comprobaciones enfocadas y evidencia previa; no certifica integridad completa por formato).
- [ ] Integrar escáner de malware según infraestructura disponible.
- [ ] Evitar ejecución y acceso directo no autorizado (almacenamiento no expuesto por la API; falta validar aislamiento del proveedor y despliegue).
- [x] Implementar descarga autorizada y, cuando aplique, URL temporal (`GET /api/v1/archivos/:id` exige JWT y permite al administrador o al autor con permiso vigente; almacenamiento local entrega respuesta adjunta sin URL temporal).
- [x] Implementar y comprobar respaldo/restauración conjuntos de base y archivos (contrato 14; esquema y almacenamiento temporales).
- [ ] Definir plazos institucionales de retención y completar el simulacro de recuperación de la operación.

### 4.2 Casos cubiertos

- [x] Archivos originales de importación (el staging conserva la referencia al XLSX y verifica tamaño y SHA-256 al leerlo).
- [x] Evidencias de elemento y mantenimiento (carga y descarga protegidas de evidencias; asociación desde mantenimiento mediante evidenciaIds).
- [x] Fotografías compartidas (carga protegida de `FOTOGRAFIA` y asociación por referencia única al grupo de similares).
- [x] Traspasos firmados y evidencias de baja (carga protegida de tipos `TRASPASO`/`BAJA` y asociación con `ArchivoAlmacenado`; preparación y aplicación siguen limitadas a administración global).
- [x] Documentos y paquetes generados (evidencia persistente del Informe 4 del 05/11; reconciliada el 09/11, sin reejecución).

### 4.3 Pruebas

- [x] Tipo permitido y rechazado.
- [x] Doble archivo con la misma huella.
- [x] Descarga con y sin permiso (HTTP de evidencias: descarga autorizada 200, sin token 401 y sin permiso 403; E2E focalizado del 05/11/2026, identidad Cosmos sustituida en entorno de prueba).
- [x] Archivo ausente o almacenamiento temporalmente fallido.

Criterio de cierre: ningún módulo necesita conocer rutas físicas ni implementar cargas por su cuenta.

---

## 5. Semana 2 y 3 - Auditoría, correlación y observabilidad

Objetivo: reconstruir operaciones críticas y diagnosticar fallos.

### 5.1 Auditoría

- [x] Crear servicio para actor, acción, entidad, identificador, valores anterior/nuevo, fuente, fecha y correlación.
- [x] Sanitizar tokens, secretos y binarios.
- [x] Definir acciones estándar: CREATE, UPDATE, VERIFY, IMPORT, CONSOLIDATE, MOVE, CONFIRM, RESOLVE, TRANSFER, APPLY, DISCHARGE, RESTOCK, OPEN, DELIVER, ADJUST, EXPORT y PERMISSION_CHANGE.
- [x] Exponer `GET /auditoria` con filtros y permiso global de solo lectura (filtros por actor, acción, entidad, correlación y rango de fechas; respuesta paginada; exige `AUDITORIA_CONSULTAR` y administración global con Cosmos activo).
- [x] Impedir update/delete desde API y UI (la tabla tiene trigger PostgreSQL inmutable; la API expone solo GET de lectura y la vista de auditoría no ofrece acciones de edición o eliminación).

### 5.2 Observabilidad

- [x] Generar identificador de correlación por solicitud y trabajo (se propaga al encolar desde HTTP y se genera UUID fuera de una solicitud; probado en PostgreSQL).
- [x] Registrar errores estructurados, duración, usuario técnico y módulo (logs HTTP incluyen correlación, duración, módulo e ID técnico del JWT sin nombre, token ni cuerpo).
- [x] Instrumentar tiempos de importación/exportación por intento y consultas HTTP por ruta (JobsWorker, CorrelationMiddleware y duración de preprocesamiento; contrato 18).
- [ ] Medir latencia completa, percentil 95 y objetivos con carga representativa (incluye espera de cola y preprocesamiento completo).
- [x] Definir logs sin datos personales o contenido de archivos innecesario.
- [x] Publicar TRABAJO_FALLIDO al agotar intentos/lease (JobsService y AlertasService); registrar fallo de polling y caída/recuperación observada de PostgreSQL (contrato 18).
- [ ] Completar alertas/monitoreo operativo de otras dependencias y su canal de atención.

Criterio de cierre: una operación crítica puede rastrearse desde la solicitud hasta el cambio de datos y el archivo resultante.

Avance del 26/10/2026: almacenamiento y auditoría compartidos implementados, con seis migraciones aplicadas. Compilación, lint, 70 pruebas unitarias y 25 e2e exitosas; la inmutabilidad de auditoría se verificó en PostgreSQL. Detalle y límites en `Docs/Contratos/02-plataforma-semana-2.md`. La autorización Cosmos, el escáner de malware y la conexión de los flujos de Núcleo permanecen pendientes.

Avance del 27/10/2026: `backup:platform` respalda PostgreSQL y archivos referenciados bajo una ventana sin escrituras; verifica cada huella antes de copiar. `verify:restore` restauró conjuntamente un esquema temporal y su archivo, y verificó la huella recuperada. Se completó y probó la correlación por solicitud y trabajo. Siguen abiertas la definición institucional de retención y las rutas protegidas por Cosmos.

---

## 6. Semana 3 - Alertas y notificaciones

Objetivo: ofrecer un mecanismo común sin mezclar condición vigente con evento informativo.

### 6.1 Modelo

- [x] `Alerta`: condición accionable, severidad, recurso, responsable/ámbito, estado y resolución.
- [x] `Notificacion`: evento para usuario o audiencia, fecha, lectura y enlace de contexto.
- [x] Evitar duplicados mediante clave de condición/evento idempotente.
- [x] Mantener historial aunque una notificación se marque leída.

### 6.2 Contratos propuestos

- [x] `GET /alertas?estado=&tipo=&severidad=&ambito=` (administración global).
- [x] `POST /alertas/:id/resolver` autorizado y auditado para TRABAJO_FALLIDO (AlertasController). Otras condiciones exigen resolución desde su módulo de origen; el endpoint rechaza su resolución genérica.
- [x] `GET /notificaciones?leida=&tipo=` (destinatario individual del JWT; audiencias pendientes).
- [x] `PATCH /notificaciones/:id/leida` (destinatario individual del JWT; audiencias pendientes).
- [x] `PATCH /notificaciones/leer-todas` (destinatario individual del JWT; audiencias pendientes).

### 6.3 Integración

- [x] Publicar interfaz para que cada módulo cree, actualice o resuelva condiciones (servicio interno exportado y probado en PostgreSQL).
- [x] Dirigir movimiento al destino y novedad al origen (Módulos Paralelos consulta asignaciones Cosmos y envía avisos individuales idempotentes a participantes; Informe 3 y E2E de Informe 4).
- [x] Dirigir stock a usuarios de bodega (Módulos Paralelos resuelve usuarios por ámbito de bodega y notifica actor y encargados; Informe 4).
- [ ] Dirigir conflictos y datos pendientes a usuarios con ámbito aplicable.
- [ ] Permitir avisos globales administrativos.

Criterio de cierre: frontend obtiene bandejas personalizadas y cada aviso explica la acción o evento con enlace al contexto.

Avance del 27/10/2026, actualizado el 03/11/2026: `NotificacionesService` publica eventos idempotentes, lista por destinatario o audiencia y registra lectura individual sin eliminar eventos. Módulos Paralelos ya lo integra con asignaciones Cosmos para movimientos, novedades, entregas y ámbito de bodega, con notificaciones individuales tras confirmar la transacción. Siguen pendientes bandejas HTTP protegidas, conflictos y datos pendientes, y avisos globales.

---

## 7. Semanas 3 y 4 - Motor de trabajos asíncronos

Objetivo: controlar procesos largos sin bloquear la solicitud HTTP.

- [x] Modelar trabajo con tipo, parámetros seguros, estado, progreso, intentos, error, resultado, autor y correlación (migración `20261027080000_trabajos_persistentes`).
- [x] Estados mínimos: Pendiente, Procesando, Completado, Fallido y Cancelado cuando sea seguro.
- [x] Implementar ejecución dentro del mismo despliegue con persistencia de estado (`JobsWorker` ejecuta manejadores registrados y guarda progreso y finalización; probado en PostgreSQL).
- [x] Evitar doble ejecución mediante bloqueo/idempotencia (reclamo SKIP LOCKED, lease y efectos transaccionales protegidos en manejadores actuales).
- [x] Recuperar trabajos interrumpidos de forma segura al reiniciar (lease recuperable, staging único por hoja/fila y publicación de inventario de profesor idempotente; los efectos de futuros manejadores deben conservar esta regla).
- [x] Limitar concurrencia y tamaño para proteger la API (máximo dos trabajos activos por proceso y parámetros JSON de hasta 64 KiB).
- [x] Exponer consulta de trabajos propios y descarga autorizada (`GET /trabajos`, `GET /trabajos/:id`, `GET /trabajos/:id/descarga`; solo autor y permiso vigente sobre el archivo; sin parámetros ni lease en las respuestas).
- [ ] Definir retención de resultados y limpieza segura.
- [ ] Probar reintento, reinicio, fallo parcial y progreso.

Criterio de cierre: importaciones y exportaciones masivas pueden ejecutarse, observarse y reintentarse sin mantener una petición abierta.

Avance del 27/10/2026: se aplicó el modelo persistente de trabajos y se exportó `JobsService`. En PostgreSQL aislado se probaron clave idempotente, reclamo con bloqueo, progreso, reintento, recuperación de lease vencido y cancelación de trabajo pendiente propio. Aún no hay manejadores de negocio para importaciones o exportaciones, rutas autorizadas ni limpieza de resultados; el criterio de cierre sigue pendiente.

Continuación del 27/10/2026: `JobsWorker` consulta trabajos registrados cada segundo, ejecuta como máximo dos por proceso, renueva el lease y persiste progreso y resultado. Una prueba con manejador real verificó finalización en segundo plano. Todavía faltan manejadores de importación/exportación y protección de efectos externos ante reintentos.

Actualización del 03/11/2026: se publicaron las consultas paginadas de trabajos propios, descarga autorizada y cancelación de pendientes. `JobsService.conLease` bloquea el trabajo y verifica el token y vencimiento antes de confirmar efectos de base de datos. Los manejadores de staging, consolidación y publicación de inventarios de profesor ya lo consumen. La retención sigue pendiente de plazos institucionales; la garantía para efectos externos de futuros manejadores y las pruebas completas de reinicio permanecen abiertas.

---

## 8. Semanas 4 a 6 - Plataforma de importación y staging

Objetivo: migrar fuentes existentes conservando originales, decisiones y procedencia.

### 8.1 Flujo común

- [x] Recibir archivo y tipo de fuente declarado/detectado (archivo previamente almacenado y fuente declarada; formato inicial admitido: XLSX).
- [x] Calcular huella y advertir reimportación (SHA-256 del original; aviso de anteriores del mismo autor y fuente).
- [x] Conservar original antes de transformar (clave foránea a `ArchivoAlmacenado`; no se modifica el original).
- [x] Extraer hojas, columnas y filas mediante adaptador por tipo (lector XLSX, con coordenadas originales y límites de hojas, filas, columnas y tamaño descomprimido).
- [x] Guardar staging sin consolidar automáticamente (`Importacion` y `RegistroImportacion`, con procesamiento persistente por lotes).
- [x] Ejecutar validadores aportados por el módulo de destino (registro versionado de adaptadores y primer consumidor real en inventarios de profesores).
- [x] Clasificar Lista, Incompleta, Duplicada, En conflicto o No reconocida (clasificación y motivos persistentes; fuente sin adaptador queda `NO_RECONOCIDA`).
- [x] Permitir confirmación individual o por lote (decisiones de hasta 100 filas; solo filas `LISTA` admiten confirmación).
- [x] Consolidar filas seleccionadas de forma independiente (una transacción por fila, con lease y marca de consolidación para impedir duplicados).
- [x] Conservar archivo, versión, hoja, fila, valores y decisión (original y normalizados separados, versión del adaptador, actor y fecha de decisión, resultado y auditoría).

### 8.2 Contratos propuestos

- [x] `POST /importaciones`
- [x] `GET /importaciones`
- [x] `GET /importaciones/:id`
- [x] `GET /importaciones/:id/registros`
- [x] `POST /importaciones/:id/procesar`
- [x] `POST /importaciones/:id/consolidar`
- [x] `POST /importaciones/:id/registros/:registroId/decision`

Las rutas anteriores usan `/api/v1`, JWT, administración global y propiedad del lote. `POST /importaciones/:id/decisiones` aplica decisiones por lote. La consolidación rechaza fuentes sin adaptador o versiones distintas a la usada al procesar.

### 8.3 Adaptadores funcionales

- [x] Inventarios oficiales de profesores: con Núcleo (adaptador `INVENTARIO_PROFESOR` v1, mapeo explícito por hoja, borrador y publicación completa en un trabajo separado).
- [ ] LAI y verificaciones: con Núcleo (pendiente contrato de incorporación histórica sin alterar ubicación/estado vigente; decisiones 5 y 15).
- [x] Hojas de vida y mantenimientos: con Núcleo (HOJA_VIDA v1 crea expediente técnico de elementos vigentes identificados exactamente, sin reemplazar datos existentes; MANTENIMIENTO v1 registra antecedentes sin transiciones de estado. Pipeline real comprobado el 05/11/2026).
- [ ] Traspasos y bajas históricos: con Módulos paralelos (falta acordar precedencia, evidencia y efectos temporales; los servicios operativos actuales aplican cambios vigentes y no constituyen una migración histórica).
- [x] Inventario de bodega: con Módulos paralelos (INVENTARIO_BODEGA v1: altas en categoría existente, saldo inicial/kardex en la transacción de fila, confirmación explícita; insumos existentes quedan en conflicto, sin reemplazo ni reabastecimiento).

### 8.4 Reglas críticas

- [x] Normalizar placa solo para comparación y conservar original (adaptador de profesores reutiliza la regla de Núcleo y conserva el literal).
- [ ] Proponer coincidencias sin placa, nunca confirmarlas como identidad automáticamente.
- [x] No sobrescribir silenciosamente información vigente (consolidar profesores crea borrador; publicar exige resolver todas las filas y crea una versión oficial auditada sin borrar versiones anteriores).
- [ ] Permitir filas incompletas y `Pendiente de ubicación` solo durante migración.
- [x] Un error de fila no revierte otras filas válidas (la consolidación registra fallo por fila y mantiene las transacciones de las demás).
- [x] Explicar reglas de precedencia aplicadas a las fuentes implementadas (contrato 18; otros orígenes conservan decisiones pendientes).

### 8.5 Pruebas

- [ ] Archivo de 10.000 filas dentro del objetivo de 5 minutos para preprocesamiento completo. Extracción del lector comprobada: 729 ms, tres columnas sintéticas, hilo real (09/11). Falta medir validación y staging completos; esta evidencia parcial no cierra la casilla.
- [x] Archivo duplicado por huella (smoke con copia binaria del mismo XLSX y advertencia de reimportación).
- [x] Archivo con varias hojas y encabezados irregulares (XLSX real con encabezados desplazados, huecos y coordenadas originales; verificado el 05/11/2026).
- [x] Mezcla de filas válidas, incompletas y conflictivas (pipeline acreditado en Informe 4; reconciliación documental del 09/11).
- [x] Consolidación parcial y reintento idempotente (smoke de borrador parcial y publicación repetida sin crear otra versión).
- [x] Trazabilidad hasta la celda/fila cuando sea posible (smoke comprueba hoja, fila, valores originales, placa literal y registro de staging en la fila oficial).

Criterio de cierre: los archivos actuales pueden cargarse por etapas sin perder su origen ni obligar a recapturar todo.

Avance del 03/11/2026: primera entrega de semanas 4 a 6, con 19 migraciones aplicadas en PostgreSQL, compilación y lint correctos. Por decisión del usuario, un inventario de profesor parcialmente consolidado permanece en borrador; solo se publica cuando no quedan filas pendientes y las confirmadas están consolidadas. Las omisiones son explícitas y quedan registradas. La publicación no concilia automáticamente la responsabilidad de los elementos. Un smoke en esquema temporal verificó el primer consumidor; no se ejecutaron pruebas unitarias. Contrato en `Docs/Contratos/08-plataforma-importaciones-staging.md`; el historial y los pendientes están consolidados en `backend/Informes/Datos/Informe 3 - Plataforma, datos e integración.md`.

Actualización del 05/11/2026: se completaron los adaptadores HOJA_VIDA e INVENTARIO_BODEGA y se verificó MANTENIMIENTO sobre PostgreSQL temporal, sin pruebas unitarias ni migraciones nuevas. Compilación y lint correctos; mezclas de clasificación, conflictos, procedencia y reintentos comprobados. Continúan pendientes LAI/verificaciones y traspasos/bajas históricos por sus contratos temporales. Siguen pendientes el contrato de consolidación de elementos con Núcleo, la precedencia de fuentes históricas y la representación de `Pendiente de ubicación` (decisiones abiertas 5 y 15 de Núcleo). La sección 9 de documentos/exportaciones aún no se inicia en esta entrega.

---

## 9. Semanas 5 a 7 - Motor de documentos y exportaciones

Objetivo: generar formatos institucionales en su tipo original y listos para presentar.

### 9.1 Responsabilidad compartida

- [x] Plataforma administra plantillas, versiones, renderizado, almacenamiento, trabajos y descarga (motor común, versiones persistentes, aprobación/retiro auditados y workers documentales).
- [x] Núcleo entrega modelos de datos para LAI y hojas de vida (adaptadores con captura consistente, elegibilidad, ámbito, datos técnicos, mantenimientos y fotografía asociada).
- [x] Módulos paralelos entrega modelos de datos para traspasos y bajas (adaptadores sobre servicios propios; alcance administrativo global).
- [ ] Cada frente valida el contenido de su documento (validadores funcionales y campos mínimos implementados; falta aceptación de los documentos sobre formatos institucionales aprobados).
- [x] Plataforma valida estructura técnica y calidad de salida (integridad OOXML/CRC, campos mínimos y marcadores resueltos antes de publicar; control visual técnico disponible; aceptación institucional pendiente en 9.4).

### 9.2 Capacidades

- [x] Registrar plantilla, tipo original, código institucional, versión y vigencia (registro persistente XLSX/DOCX, versión única por tipo y vigencia validada; 05/11/2026).
- [x] Generar XLSX como XLSX y DOCX como DOCX (renderizado real sobre el archivo original de plantilla; verificado con PostgreSQL, worker y almacenamiento reales).
- [x] Soportar documento individual y paquete masivo (lotes de hasta 50 solicitudes y ZIP asíncrono de hasta 100 documentos completados propios, con manifiesto y huellas).
- [x] Dejar vacíos los valores no disponibles (campos y fotografía ausentes comprobados sin undefined ni marcadores pendientes).
- [x] Preservar encabezados, anchos, saltos, imágenes y estilos (formatos soportados: conservación del DOCX original y estilos/dimensiones/impresión XLSX; continuaciones desplazan combinadas, imágenes y área de impresión. Las filas repetibles con combinadas propias se rechazan explícitamente).
- [x] Registrar filtros, usuario, fecha, plantilla y elementos incluidos (GeneracionDocumento conserva instantánea inmutable, versión/huella/aprobación al solicitar; paquetes agregan elementos y referencias a sus documentos).
- [x] Validar contenido esperado antes de publicar el resultado (campos mínimos por modelo, paquete Office válido y marcadores resueltos; plantilla incompatible falla sin publicar archivo).
- [x] Crear comparación visual o render de control para plantillas críticas (scripts de exportación Office y render PDF/PNG; control técnico inspeccionado de fixtures. La comparación institucional permanece en 9.4).

### 9.3 Contratos comunes

- [x] `POST /documentos/generaciones` (LAI, hojas de vida, traspasos y bajas; versiones de plantilla seleccionadas explícitamente).
- [x] `GET /documentos/generaciones/:id` (LAI, hojas de vida, traspasos y bajas; versiones de plantilla seleccionadas explícitamente).
- [x] `GET /documentos/generaciones/:id/descarga` (LAI, hojas de vida, traspasos y bajas; versiones de plantilla seleccionadas explícitamente).
- [x] `GET /documentos/plantillas?tipo=` (LAI, hojas de vida, traspasos y bajas; versiones de plantilla seleccionadas explícitamente).
- [x] Administración de plantillas restringida y auditada (registro, listado, descarga, aprobación y retiro exclusivos de administración global; auditoría transaccional e integridad de versiones).

- [x] `POST /documentos/generaciones/lote` (resultados independientes por solicitud; claves idempotentes por documento).
- [x] `POST /documentos/paquetes` (trabajo persistente de empaquetado; consulta/descarga por las rutas comunes).

### 9.4 Pruebas

- [ ] Archivo abre sin reparación en la aplicación correspondiente (DOCX sintéticos abiertos normalmente en Word; XLSX releídos correctamente y control preliminar exportado. Falta cerrar la comprobación nativa final en Excel: automatización COM rechazada y herramienta de control sin autorización).
- [x] Campos faltantes quedan vacíos (smoke DOCX/XLSX con datos y fotografía ausentes).
- [x] Texto largo no se corta ni desborda (fixtures: texto íntegro verificado, continuaciones XLSX bajo el límite de altura y control visual DOCX; formatos aprobados se revisan en el último punto).
- [x] Fotografías mantienen proporción (caja máxima 240 × 180 px, escala proporcional; fotografía 2:1 verificada en DOCX/XLSX y control visual).
- [x] Lote grande no bloquea la sesión (renderizado en worker_threads; paquete de 100 referencias completado con API de salud disponible).
- [ ] Comparación visual con cada plantilla aprobada (solo existe la referencia LAI XLSX sin aprobación; faltan originales aprobados de hojas de vida, traspasos y bajas, y su aceptación funcional).

Actualización del 05/11/2026: implementación técnica disponible y 22 migraciones aplicadas con respaldo previo. Verificaciones en esquema PostgreSQL temporal y almacenamiento real; no se ejecutaron pruebas unitarias. Los tres puntos sin marcar corresponden a aceptación funcional, apertura nativa final en Excel y comparación de formatos aprobados. Contrato y límites en `Docs/Contratos/09-plataforma-documentos.md`; evidencia e inventario de archivos en Informe 4. El criterio institucional de cierre todavía no se acredita.

Criterio de cierre: los archivos producidos no requieren edición manual de contenido o maquetación antes de presentarse.

---

## 10. Semanas 7 y 8 - Integración general y endurecimiento

- [x] Todos los módulos usan Prisma, archivos, auditoría, auth y errores comunes.
- [x] No quedan rutas funcionales sin guard y ámbito.

  Cierre técnico de esta tanda: contrato 12 e inventario de 117 rutas; identidad oficial/usuario activo/acceso al aplicativo permanecen pendientes en sección 3. Producción exige auth activa; el modo local de desarrollo conserva su excepción explícita.
- [x] No quedan procesos largos ejecutándose dentro de una petición bloqueante.
- [x] Las migraciones y seeds corren desde cero.

  Segunda tanda: conciliación, solicitudes documentales y decisiones por lote responden 202 con trabajo persistente; lectura XLSX/renderizado LAI por hilos y comandos manuales acotados. verify:migrations acreditó 23 migraciones, seed técnico exacto/idempotente de 20 permisos y 39 tablas de negocio vacías. Detalle, cambios HTTP y evidencia en contrato 13 e Informe 4. El acuerdo sobre otros catálogos de semana 1 continúa abierto.

- [x] Se prueban respaldo y restauración de base y archivos.

  Verificación conjunta con comandos reutilizables: 23 migraciones, 20 permisos, dos binarios leídos mediante StorageService, asociaciones FK, resultado de trabajo y auditoría recuperados; corrupción y destinos existentes rechazados. Esquema/almacenamiento temporales, sin restaurar la base operativa. Evidencia en contrato 14 e Informe 4. Retención y simulacro operativo completo de sección 3.5 continúan pendientes.

- [ ] Se prueban límites, MIME real, archivos corruptos y nombres maliciosos.

  Inicio del 09/11/2026: Storage rechaza nombres reservados Windows, ADS/dos puntos, caracteres de control/dirección Unicode, comodines, rutas, punto final y nombres mayores a 255 caracteres. `verify-storage-focused.cjs` comprobó diez nombres, vacío, exceso de 1 MiB, texto disfrazado de PDF y XLSX corrupto; cero escrituras. Build/lint correctos. La casilla integral sigue abierta: falta comprobar cargas válidas y límites exactos por tipo mediante HTTP, archivos truncados con firma válida y corrupción interna OOXML/ZIP; detección MIME no certifica integridad completa ni malware.
- [ ] Se prueban concurrencia, idempotencia y recuperación de trabajos.
- [ ] Se verifica que logs y auditoría no guarden secretos.
- [ ] Se publica documentación para frontend y módulos internos.

Criterio de cierre: los frentes funcionales pueden integrarse sin conocimiento informal de infraestructura.

---

## 11. Semanas 9 y 10 - Migración piloto y operación

- [ ] Preparar ambiente piloto y variables seguras.
- [x] Preparar preflight local de configuración piloto sin conexiones ni exposición de secretos (preflight-piloto.cjs; casos sintéticos verificados). No acredita aprovisionamiento/despliegue real.
- [ ] Ejecutar importaciones reales controladas con los dueños funcionales.

Primera tanda de semanas 9/10: contrato 20 contiene requisitos de entorno y recorrido de importación con evidencia por archivo/fila/trabajo. Preflight real rechazado por faltar destinos/configuración confirmados; no hubo conexión ni carga. Las dos casillas originales permanecen pendientes hasta disponer de ambiente separado, configuración Cosmos y dueño funcional participante. No se inició la siguiente pareja.
- [ ] Medir consultas comunes en percentil 95 y trabajos masivos.
- [x] Preparar resumen p95 de logs por escenario y comprobar cálculo nearest-rank con muestras sintéticas (resumir-metricas-piloto.cjs; contrato 21). Falta medición del piloto; Jobs mide intentos, no latencia total de lote.
- [ ] Validar alertas técnicas y recuperación de errores.
- [x] Comprobar JobsService/AlertasService reales con persistencia simulada: fallo reintentable, agotamiento con alerta, repetición y lease ajeno (verify-alertas-recuperacion-focused.cjs; contrato 21). Falta aceptación PostgreSQL/worker reales.
- [ ] Ejecutar exportaciones reales y conservar resultados.
- [x] Ejecutar exportaciones PDF sintéticas controladas y conservar cinco archivos con huellas; renderer/hilos reales y persistencia simulada (contrato 24). No cierra exportaciones del piloto real.
- [ ] Probar permisos con usuarios y ámbitos diferentes.
- [x] Comprobar permisos/propiedad/ámbitos con identidades técnicas: acceso permitido y rechazos 401/403/404 según recorrido; servicios y guards reales, sin Cosmos/HTTP oficiales (contrato 24). Aceptación de usuarios piloto pendiente.
- [x] Documentar despliegue, migraciones, respaldo, restauración y diagnóstico (guía operativa, contrato 22; contrastada con scripts actuales, no acredita despliegue ejecutado).
- [x] Elaborar checklist de entrada, salida y reversión del piloto (contrato 23; casillas de ejecución permanecen pendientes hasta el piloto).

---

## 12. Prioridades para una sola persona

La persona de Plataforma debe proteger el camino crítico y evitar convertirse en ejecutora de toda la lógica funcional.

### Prioridad 1 - Desbloqueo

1. NestJS, configuración y errores.
2. Prisma y migraciones.
3. Auth, permisos y ámbito.
4. Archivos y contratos transversales.

### Prioridad 2 - Trazabilidad

1. Auditoría y correlación.
2. Alertas/notificaciones.
3. Trabajos persistentes.

### Prioridad 3 - Datos y documentos

1. Staging común de importación.
2. Adaptadores con apoyo de cada frente funcional.
3. Motor de plantillas y exportaciones.

Si aparece un bloqueo, primero debe entregar una interfaz estable y una implementación mínima comprobable. El enriquecimiento puede continuar después sin detener a todos los equipos.

---

## 13. Integración semanal

- [ ] Publicar cambios de contratos transversales.
- [ ] Ejecutar pruebas unitarias, e2e, tipos y migraciones.
- [ ] Probar un consumidor real de cada servicio común nuevo.
- [ ] Revisar permisos, auditoría y correlación del flujo integrado.
- [ ] Verificar trabajos fallidos o atascados.
- [ ] Actualizar documentación de entorno, despliegue y operación.

---

## 14. Orden recomendado de entrega

1. Infraestructura NestJS y convenciones.
2. Prisma y migraciones.
3. Identidad, permisos y ámbito Cosmos.
4. Archivos y evidencias.
5. Auditoría, observabilidad y notificaciones.
6. Trabajos asíncronos.
7. Importación y staging.
8. Documentos y exportaciones.
9. Endurecimiento, piloto y operación.

Este orden entrega primero lo que desbloquea a los otros siete integrantes y deja las capacidades más variables —lectura de archivos y fidelidad documental— sobre una base trazable y recuperable.





