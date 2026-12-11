# Informe 3 — Plataforma, datos e integración

| Campo | Información |
| --- | --- |
| Fecha | 3 de Noviembre de 2026 |
| Responsable | Juan Esteban Cañon Solorza |
| Rol | Monitor |
| Turno | 6:00 PM - 10:00 PM|
| Frente | Plataforma, datos e integración |

## Revisión de otros frentes

- El Informe 7 de Núcleo registra autorización Cosmos en lecturas, previsualizaciones y parte de las escrituras. Aún faltan rutas, validación de usuario activo y aceptación con JWKS y asignaciones oficiales.
- El Informe 4 de Módulos Paralelos acredita permisos y ámbitos en Movimientos, Bodega y Entregas, además de notificaciones individualizadas.
- El Informe 2 de Frontend completa secciones 0 a 4.3 del plan visual; otras vistas todavía dependen de mocks mientras se conectan contratos backend.
- El Informe 7 de Núcleo reportaba 17 migraciones en el esquema limpio de su verificación. Luego, al 3 de noviembre, se aplicaron las 19 migraciones actuales en la base PostgreSQL configurada; `prisma migrate status` informó esquema actualizado.

## Tareas completadas

- Se publicó `GET /api/v1/auditoria`, con permiso `AUDITORIA_CONSULTAR`, alcance administrativo cuando Cosmos está activo, filtros validados y paginación común. PostgreSQL rechaza `UPDATE` y `DELETE`; la API y la vista no ofrecen edición ni eliminación.
- La revisión cruzada reconcilió las tareas de consulta de inventario, movimientos, bodega y sus notificaciones con los informes de Núcleo y Módulos Paralelos.
- Se cerraron y marcaron en Plan 04 las rutas de elementos, verificación e inventarios de profesor que cuentan con permisos, actor JWT y ámbito correspondiente.
- Se publicó `GET /api/v1/sesion` con ID técnico, permisos y ámbitos del JWT. Los logs HTTP incluyen correlación, duración, módulo y usuario técnico sin token ni cuerpo.
- Se implementaron carga y descarga protegidas de archivos, asociación de evidencias desde el detalle de inventario y permisos por tipo de archivo.
- Ubicaciones, traspasos y bajas exigen administración global mientras se define el alcance delegado; las acciones de traspaso y baja validan además su permiso específico y toman actor del JWT. Los trabajos fallidos definitivamente publican `TRABAJO_FALLIDO`.

## Semanas 4 a 6: primera entrega

- Se añadieron consulta paginada y detalle de trabajos propios, cancelación de pendientes y descarga autorizada. Las respuestas no exponen parámetros ni lease y los trabajos ajenos no son visibles.
- `JobsService.conLease` verifica token y vencimiento con bloqueo antes de confirmar efectos en la base. El worker inicia después de que los módulos registran sus adaptadores.
- Se implementó staging persistente con referencia al original, huella SHA-256, advertencia de reimportación y lector XLSX con límites y coordenadas de hoja, fila y columna.
- El preprocesamiento persistente guarda filas en lotes, registra adaptadores versionados, clasifica con motivos, acepta decisiones individuales o por lote y consolida cada fila en su propia transacción. Sin adaptador, la fuente queda `NO_RECONOCIDA` y no se consolida.
- Se implementaron las siete rutas HTTP propuestas en 8.2 del Plan 04, más decisiones por lote. Exigen JWT, administración global y propiedad del lote.
- Se conectó el primer adaptador funcional desde Núcleo: `INVENTARIO_PROFESOR` v1. Valida profesor, fecha y mapeo por hoja; conserva la placa original, detecta placas repetidas y no confirma identidad cuando falta placa.
- Por decisión del usuario, consolidar inventario de profesor crea un borrador. La publicación es explícita, completa e idempotente: exige decisión para todas las filas, consolidación exitosa de las confirmadas y conserva las omitidas con su procedencia. La publicación crea una versión oficial y no ejecuta conciliación automática de responsabilidades.

## Persistencia y comprobación

Se creó un respaldo antes de aplicar las migraciones pendientes. Se aplicaron las dos migraciones anteriores que faltaban y las nuevas `20261103000000_importaciones_staging` y `20261103010000_borrador_inventario_profesor`. La base configurada quedó con 19 migraciones aplicadas. Se añadió el archivo de bloqueo Prisma con proveedor PostgreSQL.

Prisma se regeneró reutilizando una copia del motor de la misma versión porque Windows mantenía ocupada la DLL del cliente. Compilación, lint y validación del esquema pasaron. Un smoke en esquema temporal comprobó clasificación, decisiones, rechazo de publicación prematura, borrador sin cambio de la versión vigente, publicación idempotente, procedencia, aviso de huella repetida y aislamiento de trabajos por autor. No se ejecutaron pruebas unitarias.

## Pendientes y siguiente orden

1. Completar los adaptadores de 8.3 en orden: LAI y verificaciones; hojas de vida y mantenimientos; históricos de traspasos y bajas; inventario de bodega.
2. Acordar con Núcleo el contrato de consolidación de elementos, la precedencia de fuentes históricas y la representación de `Pendiente de ubicación` (decisiones abiertas 5 y 15). Esas definiciones impiden cerrar los adaptadores y el alta migratoria de elementos; el alta manual actual no define ese comportamiento.
3. Completar coincidencias sin placa, precedencia por fuente y comprobaciones de volumen, varias hojas, fallos parciales y reinicio.
4. Definir retención institucional antes de habilitar limpieza automática.
5. Después de completar el flujo de importación, avanzar a la sección 9: documentos, exportaciones y plantillas institucionales.

También siguen pendientes la aceptación de autenticación con Cosmos oficial, la validación del usuario activo, malware, consultas HTTP de alertas y notificaciones, y documentos generados. El trabajo de importación común sí está implementado; los adaptadores funcionales restantes aún no.

