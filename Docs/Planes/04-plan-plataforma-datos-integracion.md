# Plan de implementación backend - Plataforma, datos e integración

Fecha base: 20/10/2026

Este plan corresponde al frente de Plataforma, datos e integración definido para 1 persona. Su responsabilidad es preparar y mantener las capacidades transversales del monolito modular: NestJS, PostgreSQL, Prisma, autenticación y permisos de Cosmos, archivos, auditoría, notificaciones, trabajos asíncronos, importaciones, exportaciones, observabilidad y convenciones de API.

Este frente desbloquea a los demás, pero no es dueño de todas sus reglas. Plataforma entrega infraestructura y contratos; cada módulo funcional aporta sus validadores, adaptadores de importación y modelos documentales.

---

## 0. Reglas del frente

- [x] Mantener una sola aplicación backend desplegable con módulos y dependencias explícitas.
- [ ] No conectar módulos directamente a bases ajenas ni compartir tablas mediante accesos informales.
- [ ] Integrarse con la autenticación y permisos de Cosmos; no crear un sistema de usuarios paralelo.
- [ ] Proteger secretos, tokens, archivos y datos personales.
- [ ] Definir contratos comunes antes de que cada frente invente uno diferente.
- [ ] Tratar importaciones y exportaciones masivas como trabajos persistentes y reintentables.
- [ ] Conservar originales, evidencias y documentos con metadatos verificables.
- [ ] No incorporar reglas de negocio específicas dentro de utilidades genéricas.
- [ ] No permitir edición o eliminación de auditoría desde la interfaz.
- [ ] Cada cambio transversal incluye prueba smoke/e2e, documentación y estrategia de compatibilidad.
- [ ] Cerrar cada fase con pruebas, e2e, compilación TypeScript y migraciones desde cero.

---

## 1. Semana 1 - Infraestructura base del monolito modular

Objetivo: dejar una API consistente para el trabajo paralelo.

### 1.1 Proyecto y configuración

- [x] Crear o ajustar proyecto NestJS con TypeScript.
- [x] Configurar `@nestjs/config` y validación de variables.
- [x] Crear `.env.example` sin secretos.
- [ ] Definir al menos `DATABASE_URL`, `PORT`, `FRONTEND_URL`, configuración JWT Cosmos, almacenamiento y límites de archivos (variables disponibles; falta el contrato JWT de Cosmos).
- [ ] Configurar CORS restringido al frontend de Cosmos (restricción por `FRONTEND_URL` implementada; falta confirmar el origen real).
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

- [ ] Crear estructura de módulos de dominio aprobada (estructura inicial disponible; falta validación de los otros frentes).
- [x] Definir módulos compartidos mínimos sin crear un contenedor genérico de toda la lógica.
- [x] Prohibir importaciones directas de repositorios Prisma pertenecientes a otro módulo (lint comprueba imports, exports, `import()` y `require()` con rutas literales; prueba negativa incluida).
- [ ] Definir interfaces de servicios internos y reglas para evitar ciclos (reglas y comprobación entre módulos disponibles; faltan contratos para los demás módulos).

Criterio de cierre: cualquier frente puede crear un módulo que herede configuración, validaciones, errores y documentación comunes.

---

## 2. Semana 1 - PostgreSQL y Prisma compartido

Objetivo: centralizar persistencia y migraciones.

- [x] Crear la base de datos `gestion_de_inventarios` en PostgreSQL.
- [x] Crear `PrismaModule` y `PrismaService`.
- [x] Configurar conexión mediante `DATABASE_URL`, cierre ordenado y cliente generado.
- [x] Aplicar la migración inicial de Prisma `20261021000000_nucleo_activos_integridad` (migración N.º 1).
- [x] Definir convención inicial de nombres, UUIDs, timestamps y vigencia temporal.
- [x] Preparar migraciones reproducibles desde un esquema vacío y comprobarlas con `npm run verify:migrations`.
- [ ] Crear seed mínimo de permisos del módulo, tipos y datos técnicos necesarios (catálogo de 20 permisos creado; falta confirmar tipos y datos técnicos con Cosmos y los módulos).
- [ ] Acordar índices iniciales para placa, ubicación, responsable, trabajos, notificaciones y kardex (ya existen índices técnicos para todos; falta validarlos con los frentes).
- [x] Definir patrón de transacciones que permita operaciones entre módulos mediante servicios de aplicación (Movimientos usa `ActivosApi` con el mismo cliente; verificado en PostgreSQL temporal).
- [x] Crear pruebas de conexión, migración y rollback (incluye respaldo y restauración de un esquema temporal tras un cambio posterior).

Criterio de cierre: los módulos usan una única infraestructura Prisma sin crear clientes o conexiones propias.

Verificación del 26/10/2026: `npx prisma migrate status` conectó a la base `gestion_de_inventarios` en PostgreSQL e informó que las cuatro migraciones existentes están aplicadas y que el esquema está actualizado. La ejecución desde un esquema vacío también pasó; la prueba de reversión operativa permanece pendiente.

Avance de Semana 1 del 26/10/2026: compilación, lint, 64 pruebas unitarias y 24 e2e exitosas; `npm run verify:migrations` aplicó cuatro migraciones en un esquema temporal vacío, verificó el seed idempotente de 20 permisos y comprobó rollback transaccional. La migración del catálogo y el seed también se aplicaron a `gestion_de_inventarios`. Contratos y decisiones iniciales en `Docs/Contratos/01-plataforma-semana-1.md`. Siguen pendientes los acuerdos con los frentes y Cosmos, los índices de modelos futuros y la prueba operativa de reversión de un despliegue.

Actualización del 27/10/2026: se verificó una operación real entre Movimientos y Activos sobre PostgreSQL temporal (`npm run verify:platform-transactions`), se amplió y probó el lint de límites entre módulos, y `npm run verify:restore` restauró un respaldo de un esquema temporal después de introducir un cambio. El respaldo de la base configurada se guardó en `.temp/` antes de aplicar las migraciones 7 a 14; `prisma migrate status` confirmó las 14 migraciones. La restauración comprobada fue de un esquema de prueba, no de la base operativa completa.

---

## 3. Semana 1 y 2 - Identidad, permisos y ámbito Cosmos

Objetivo: autorizar cada acción con el mismo modelo del ecosistema Cosmos.

### 3.1 Integración

- [ ] Confirmar emisor, firma, claims y renovación del JWT común.
- [ ] Validar token y usuario activo.
- [ ] Crear decorador/helper de usuario actual.
- [ ] Implementar guard de acceso al aplicativo de Inventarios.
- [ ] Implementar guard de acción y ámbito: global, aulas asignadas o bodega.
- [ ] Mantener profesor responsable como persona separada del usuario Cosmos.

### 3.2 Permisos mínimos

- [ ] Consultar inventario.
- [ ] Crear/editar elemento.
- [ ] Verificar inventario.
- [ ] Iniciar, confirmar y resolver movimiento según ámbito.
- [ ] Gestionar inventarios de profesor.
- [ ] Generar cada tipo de documento.
- [ ] Aplicar traspaso firmado y baja.
- [ ] Consultar, ingresar, entregar y ajustar bodega.
- [ ] Consultar auditoría y administrar permisos.

### 3.3 Pruebas

- [ ] Ruta sin token, token inválido y usuario inactivo.
- [ ] Acción sin permiso.
- [ ] Acción permitida fuera del ámbito de aula.
- [ ] Administrador con alcance global.
- [ ] Permisos devueltos al frontend sin exponer datos innecesarios.

Criterio de cierre: los demás frentes pueden proteger controladores y servicios sin reimplementar autorización.

---

## 4. Semana 2 - Archivos y evidencias

Objetivo: almacenar de forma segura originales, fotografías, firmas y documentos generados.

### 4.1 Servicio común

- [x] Definir interfaz de almacenamiento independiente del proveedor físico.
- [x] Generar identificadores no predecibles y rutas lógicas por tipo de recurso.
- [x] Guardar nombre original, MIME detectado, tamaño, huella, autor y fecha.
- [ ] Validar extensión, firma de contenido, tamaño y malware según infraestructura disponible (las tres primeras verificaciones existen; falta escáner de malware).
- [ ] Evitar ejecución y acceso directo no autorizado (almacenamiento no expuesto por la API; falta validar aislamiento del proveedor y despliegue).
- [ ] Implementar descarga autorizada y, cuando aplique, URL temporal (lectura interna denegada por defecto; falta política Cosmos y ruta HTTP).
- [ ] Definir retención, respaldo y restauración (respaldo conjunto y restauración probados en esquema temporal; faltan plazos institucionales de retención y una prueba operativa completa).

### 4.2 Casos cubiertos

- [ ] Archivos originales de importación.
- [ ] Evidencias de elemento y mantenimiento.
- [ ] Fotografías compartidas.
- [ ] Traspasos firmados y evidencias de baja.
- [ ] Documentos y paquetes generados.

### 4.3 Pruebas

- [x] Tipo permitido y rechazado.
- [x] Doble archivo con la misma huella.
- [ ] Descarga con y sin permiso (lectura interna probada; falta endpoint protegido por Cosmos).
- [x] Archivo ausente o almacenamiento temporalmente fallido.

Criterio de cierre: ningún módulo necesita conocer rutas físicas ni implementar cargas por su cuenta.

---

## 5. Semana 2 y 3 - Auditoría, correlación y observabilidad

Objetivo: reconstruir operaciones críticas y diagnosticar fallos.

### 5.1 Auditoría

- [x] Crear servicio para actor, acción, entidad, identificador, valores anterior/nuevo, fuente, fecha y correlación.
- [x] Sanitizar tokens, secretos y binarios.
- [x] Definir acciones estándar: CREATE, UPDATE, VERIFY, IMPORT, CONSOLIDATE, MOVE, CONFIRM, RESOLVE, TRANSFER, APPLY, DISCHARGE, RESTOCK, OPEN, DELIVER, ADJUST, EXPORT y PERMISSION_CHANGE.
- [ ] Exponer `GET /auditoria` con filtros y permiso global de solo lectura.
- [ ] Impedir update/delete desde API y UI.

### 5.2 Observabilidad

- [x] Generar identificador de correlación por solicitud y trabajo (se propaga al encolar desde HTTP y se genera UUID fuera de una solicitud; probado en PostgreSQL).
- [ ] Registrar errores estructurados, duración, usuario técnico y módulo (errores y duración cubiertos; falta identidad técnica de Cosmos).
- [ ] Medir tiempos de importación, exportación y consultas críticas.
- [x] Definir logs sin datos personales o contenido de archivos innecesario.
- [ ] Preparar alertas técnicas para trabajos fallidos y dependencias no disponibles.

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

- [ ] `GET /alertas?estado=&tipo=&severidad=&ambito=`
- [ ] `POST /alertas/:id/resolver` mediante servicios autorizados.
- [ ] `GET /notificaciones?leida=&tipo=`
- [ ] `PATCH /notificaciones/:id/leida`
- [ ] `PATCH /notificaciones/leer-todas`

### 6.3 Integración

- [x] Publicar interfaz para que cada módulo cree, actualice o resuelva condiciones (servicio interno exportado y probado en PostgreSQL).
- [ ] Dirigir movimiento al destino y novedad al origen.
- [ ] Dirigir stock a usuarios de bodega.
- [ ] Dirigir conflictos y datos pendientes a usuarios con ámbito aplicable.
- [ ] Permitir avisos globales administrativos.

Criterio de cierre: frontend obtiene bandejas personalizadas y cada aviso explica la acción o evento con enlace al contexto.

Avance del 27/10/2026: `NotificacionesService` publica eventos idempotentes, lista por destinatario o audiencia y registra lectura individual sin eliminar eventos. La migración `20261027070000_notificaciones` se aplicó y se probó con PostgreSQL temporal. No se exponen todavía rutas HTTP: su filtrado por usuario y audiencia necesita identidad y ámbitos confiables de Cosmos.

---

## 7. Semanas 3 y 4 - Motor de trabajos asíncronos

Objetivo: controlar procesos largos sin bloquear la solicitud HTTP.

- [x] Modelar trabajo con tipo, parámetros seguros, estado, progreso, intentos, error, resultado, autor y correlación (migración `20261027080000_trabajos_persistentes`).
- [x] Estados mínimos: Pendiente, Procesando, Completado, Fallido y Cancelado cuando sea seguro.
- [x] Implementar ejecución dentro del mismo despliegue con persistencia de estado (`JobsWorker` ejecuta manejadores registrados y guarda progreso y finalización; probado en PostgreSQL).
- [ ] Evitar doble ejecución mediante bloqueo/idempotencia.
- [ ] Recuperar trabajos interrumpidos de forma segura al reiniciar.
- [x] Limitar concurrencia y tamaño para proteger la API (máximo dos trabajos activos por proceso y parámetros JSON de hasta 64 KiB).
- [ ] Exponer consulta de trabajos propios y descarga autorizada.
- [ ] Definir retención de resultados y limpieza segura.
- [ ] Probar reintento, reinicio, fallo parcial y progreso.

Criterio de cierre: importaciones y exportaciones masivas pueden ejecutarse, observarse y reintentarse sin mantener una petición abierta.

Avance del 27/10/2026: se aplicó el modelo persistente de trabajos y se exportó `JobsService`. En PostgreSQL aislado se probaron clave idempotente, reclamo con bloqueo, progreso, reintento, recuperación de lease vencido y cancelación de trabajo pendiente propio. Aún no hay ejecutores registrados, rutas autorizadas ni limpieza de resultados; el criterio de cierre sigue pendiente.

Continuación del 27/10/2026: `JobsWorker` consulta trabajos registrados cada segundo, ejecuta como máximo dos por proceso, renueva el lease y persiste progreso y resultado. Una prueba con manejador real verificó finalización en segundo plano. Todavía faltan manejadores de importación/exportación y protección de efectos externos ante reintentos.

---

## 8. Semanas 4 a 6 - Plataforma de importación y staging

Objetivo: migrar fuentes existentes conservando originales, decisiones y procedencia.

### 8.1 Flujo común

- [ ] Recibir archivo y tipo de fuente declarado/detectado.
- [ ] Calcular huella y advertir reimportación.
- [ ] Conservar original antes de transformar.
- [ ] Extraer hojas, columnas y filas mediante adaptador por tipo.
- [ ] Guardar staging sin consolidar automáticamente.
- [ ] Ejecutar validadores aportados por el módulo de destino.
- [ ] Clasificar Lista, Incompleta, Duplicada, En conflicto o No reconocida.
- [ ] Permitir confirmación individual o por lote.
- [ ] Consolidar filas seleccionadas de forma independiente.
- [ ] Conservar archivo, versión, hoja, fila, valores y decisión.

### 8.2 Contratos propuestos

- [ ] `POST /importaciones`
- [ ] `GET /importaciones`
- [ ] `GET /importaciones/:id`
- [ ] `GET /importaciones/:id/registros`
- [ ] `POST /importaciones/:id/procesar`
- [ ] `POST /importaciones/:id/consolidar`
- [ ] `POST /importaciones/:id/registros/:registroId/decision`

### 8.3 Adaptadores funcionales

- [ ] Inventarios oficiales de profesores: con Núcleo.
- [ ] LAI y verificaciones: con Núcleo.
- [ ] Hojas de vida y mantenimientos: con Núcleo.
- [ ] Traspasos y bajas históricos: con Módulos paralelos.
- [ ] Inventario de bodega: con Módulos paralelos.

### 8.4 Reglas críticas

- [ ] Normalizar placa solo para comparación y conservar original.
- [ ] Proponer coincidencias sin placa, nunca confirmarlas como identidad automáticamente.
- [ ] No sobrescribir silenciosamente información vigente.
- [ ] Permitir filas incompletas y `Pendiente de ubicación` solo durante migración.
- [ ] Un error de fila no revierte otras filas válidas.
- [ ] Explicar reglas de precedencia aplicadas.

### 8.5 Pruebas

- [ ] Archivo de 10.000 filas dentro del objetivo de 5 minutos para preprocesamiento.
- [ ] Archivo duplicado por huella.
- [ ] Archivo con varias hojas y encabezados irregulares.
- [ ] Mezcla de filas válidas, incompletas y conflictivas.
- [ ] Consolidación parcial y reintento idempotente.
- [ ] Trazabilidad hasta la celda/fila cuando sea posible.

Criterio de cierre: los archivos actuales pueden cargarse por etapas sin perder su origen ni obligar a recapturar todo.

---

## 9. Semanas 5 a 7 - Motor de documentos y exportaciones

Objetivo: generar formatos institucionales en su tipo original y listos para presentar.

### 9.1 Responsabilidad compartida

- [ ] Plataforma administra plantillas, versiones, renderizado, almacenamiento, trabajos y descarga.
- [ ] Núcleo entrega modelos de datos para LAI y hojas de vida.
- [ ] Módulos paralelos entrega modelos de datos para traspasos y bajas.
- [ ] Cada frente valida el contenido de su documento.
- [ ] Plataforma valida estructura técnica y calidad de salida.

### 9.2 Capacidades

- [ ] Registrar plantilla, tipo original, código institucional, versión y vigencia.
- [ ] Generar XLSX como XLSX y DOCX como DOCX.
- [ ] Soportar documento individual y paquete masivo.
- [ ] Dejar vacíos los valores no disponibles.
- [ ] Preservar encabezados, anchos, saltos, imágenes y estilos.
- [ ] Registrar filtros, usuario, fecha, plantilla y elementos incluidos.
- [ ] Validar contenido esperado antes de publicar el resultado.
- [ ] Crear comparación visual o render de control para plantillas críticas.

### 9.3 Contratos comunes

- [ ] `POST /documentos/generaciones`
- [ ] `GET /documentos/generaciones/:id`
- [ ] `GET /documentos/generaciones/:id/descarga`
- [ ] `GET /documentos/plantillas?tipo=`
- [ ] Administración de plantillas restringida y auditada.

### 9.4 Pruebas

- [ ] Archivo abre sin reparación en la aplicación correspondiente.
- [ ] Campos faltantes quedan vacíos.
- [ ] Texto largo no se corta ni desborda.
- [ ] Fotografías mantienen proporción.
- [ ] Lote grande no bloquea la sesión.
- [ ] Comparación visual con cada plantilla aprobada.

Criterio de cierre: los archivos producidos no requieren edición manual de contenido o maquetación antes de presentarse.

---

## 10. Semanas 7 y 8 - Integración general y endurecimiento

- [ ] Todos los módulos usan Prisma, archivos, auditoría, auth y errores comunes.
- [ ] No quedan rutas funcionales sin guard y ámbito.
- [ ] No quedan procesos largos ejecutándose dentro de una petición bloqueante.
- [ ] Las migraciones y seeds corren desde cero.
- [ ] Se prueban respaldo y restauración de base y archivos.
- [ ] Se prueban límites, MIME real, archivos corruptos y nombres maliciosos.
- [ ] Se prueban concurrencia, idempotencia y recuperación de trabajos.
- [ ] Se verifica que logs y auditoría no guarden secretos.
- [ ] Se publica documentación para frontend y módulos internos.

Criterio de cierre: los frentes funcionales pueden integrarse sin conocimiento informal de infraestructura.

---

## 11. Semanas 9 y 10 - Migración piloto y operación

- [ ] Preparar ambiente piloto y variables seguras.
- [ ] Ejecutar importaciones reales controladas con los dueños funcionales.
- [ ] Medir consultas comunes en percentil 95 y trabajos masivos.
- [ ] Validar alertas técnicas y recuperación de errores.
- [ ] Ejecutar exportaciones reales y conservar resultados.
- [ ] Probar permisos con usuarios y ámbitos diferentes.
- [ ] Documentar despliegue, migraciones, respaldo, restauración y diagnóstico.
- [ ] Elaborar checklist de salida y reversión del piloto.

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

