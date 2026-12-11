# Informe 5 — Plataforma, datos e integración

| Campo | Información |
| --- | --- |
| Fecha | 9 de noviembre de 2026 |
| Responsable | Juan Esteban Cañon Solorza |
| Rol | Monitor |
| Turno | No especificado para esta sesión |
| Frente | Plataforma, datos e integración |

Consolidado de la sesión de revisión previa del Plan 04, verificaciones enfocadas y preparación de semanas posteriores. Conserva la identificación del responsable del informe anterior; no atribuye horas no indicadas. Los avances de Núcleo/Frontend se consultaron como contexto y no se suman como entregables nuevos de Plataforma.

## Propósito y revisión previa

Se contrastaron el Plan 04 completo, el Informe 4 anterior, contratos, continuidad y estado general del código. Se revisaron pendientes por semana para distinguir implementación, aceptación, acuerdos institucionales y actividades operativas. Se evitó repetir implementaciones existentes o presentar una casilla abierta como ausencia total de código.
  
## Actividades realizadas

1. Se reconciliaron casillas atrasadas de documentos/paquetes y mezclas de filas contra evidencia histórica. Se desglosaron tareas compuestas: seed mínimo de 20 permisos frente a catálogos adicionales; CORS configurable frente a origen oficial; estructura técnica frente a aprobación; JWT frente a usuario activo; consulta de auditoría frente a asignación Cosmos; validación básica frente a malware; respaldo técnico frente a retención/simulacro. Se marcaron los componentes respaldados y conservaron abiertos los acuerdos y aceptaciones. El cambio de cantidad de casillas no representa más entregables ni porcentaje de avance.
2. Se documentó precedencia de las fuentes implementadas, conservación de valores, conflictos y reejecución en el contrato 18. Se consolidó el recorrido común de carga, staging, revisión, confirmación, consolidación, Jobs, generación y descarga para consumidores.
3. Se revisó la instrumentación existente. Jobs añadió categoría de importación/exportación por intento; HTTP ya mide duración por ruta. Se añadieron eventos técnicos de caída/recuperación observada de PostgreSQL y fallo de reclamación de trabajos con código fijo. Estos logs no constituyen monitoreo externo ni alerta persistente cuando la propia base está caída.
4. Se endureció Storage frente a nombres reservados Windows, rutas, ADS/dos puntos, comodines, caracteres de control/formato Unicode, punto final y longitud excesiva. Los errores del detector MIME ante contenido truncado ahora devuelven 400 FORMATO_ARCHIVO_INVALIDO. La identificación de firma no certifica integridad completa ni malware.
5. Se revisaron semanas 1 y 2 con el estado actual: configuración FRONTEND_URL rechaza credenciales, parámetros y fragmentos; JWKS rechaza protocolos y componentes inadecuados; Bearer malformado o de tipo inesperado se rechaza con 401. El auditor de permisos incorporó --sin-db para comprobar catálogo y usos sin conectar PostgreSQL. No se inventaron claims de usuario activo o acceso a Inventarios.
6. Se buscó administración Cosmos en los proyectos disponibles. Software Monitorías contiene CRUD de roles/permisos/usuarios, pero usa identidad propia y JWT con secreto compartido; no se acreditó que sea la autoridad Cosmos compatible con JWKS de Inventarios. No se conectaron escrituras ni se alteraron permisos de otro aplicativo. La integración administrativa continúa pendiente de identificar el proveedor/contrato oficial.
7. Se adelantó la primera pareja de semanas 9/10: preflight local de configuración y procedimiento de importación controlada con dueños funcionales. El verificador no conecta servicios ni imprime credenciales. La ejecución con variables disponibles rechazó la falta de destinos/configuración confirmados; no hubo despliegue ni importación institucional.
8. Se adelantó la segunda pareja: resumidor p95 de logs por escenario y comprobación puntual de JobsService/AlertasService. Se verificó cálculo nearest-rank, reintento, agotamiento con alerta, repetición y protección ante lease ajeno. Las mediciones sintéticas no se presentan como rendimiento institucional.
9. Se elaboraron guía operativa y checklist de entrada/salida/reversión del piloto. Se contrastaron comandos con el código y se corrigieron advertencias sobre parada real de instancias, ausencia de enableShutdownHooks en main, migrate status con pendientes esperadas y esquema public en restauración. Las dos tareas documentales quedaron marcadas; las casillas de ejecución del checklist permanecen abiertas.
10. Se ejecutaron exportaciones PDF sintéticas con el renderer existente y verificaciones de permiso/propiedad/ámbito. Se conservaron cinco PDF con huellas registradas en contrato 24. Renderizado/reapertura reales; Prisma, Storage, lease e identidades simulados según escenario. Se registraron subtareas técnicas completadas sin cerrar aceptación del piloto.

## Comprobaciones y evidencia

| Comprobación enfocada | Resultado y alcance |
| --- | --- |
| Build, lint y TypeScript sin emisión | Correctos en los cierres de código; arquitectura de 151 archivos y dos dominios verificada. No se reejecutaron por redactar este informe. |
| verify-platform-focused.cjs | Lector/hilo real: 10.000 filas, tres columnas, 729 ms inicialmente y 692 ms en revisión. Worker y health reales con persistencia/dependencia simuladas. |
| Objetivo de 10.000 filas | Se corrigió la casilla a pendiente: extraer no mide validación y staging completos ni prueba el objetivo integral de cinco minutos. |
| verify-storage-focused.cjs | Diez nombres maliciosos, vacío, exceso y frontera de 1 MiB, MIME falso, XLSX corrupto y PNG truncado; rechazos esperados sin escrituras de los escenarios. |
| verify-week12-focused.cjs y catálogos --sin-db | Configuración, cabeceras, permisos, actor, ámbitos y paginación correctos. 20 permisos definidos/usados; no consulta catálogo aplicado ni índices físicos. |
| preflight-piloto.cjs | Self-check sintético correcto; entorno disponible rechazado por configuración/destinos sin confirmar. No aprovisiona ni acredita conectividad. |
| resumir-metricas-piloto.cjs | 20 valores sintéticos de 1 a 20 ms producen p95 de 19 ms; valida cálculo, no rendimiento del aplicativo. |
| verify-alertas-recuperacion-focused.cjs | Servicios reales con doble de persistencia; reintento, alerta terminal, repetición y lease ajeno correctos. No acredita rollback/locks PostgreSQL. |
| verify-hoja-vida-pdf.cjs --lote | PDF con foto, sin foto, 22 mantenimientos, dos resultados por lote, exclusiones, captura estable, reintento y fallo parcial. Reapertura PDF real; persistencia simulada. |
| Usuarios y ámbitos técnicos | Acceso permitido y rechazos por permiso/actor/propiedad/ámbito; 401/403/404 según recorrido. No sesiones oficiales Cosmos ni aceptación HTTP integral. |

No se ejecutaron suites extensas, migraciones, aceptación PostgreSQL ni cargas sobre la base operativa en esta sesión. Las verificaciones persistentes del Informe 4 del 5 de noviembre son evidencia histórica y no se presentan como reejecutadas. No se suman métricas de 30/32 del Núcleo al Plan 04.

## Estado de las semanas 9 y 10

Completadas como documentos: guía de despliegue/migraciones/respaldo/restauración/diagnóstico y checklist de piloto/reversión. Preparadas y comprobadas parcialmente: configuración piloto, cálculo p95, alertas/recuperación simuladas, exportaciones sintéticas y permisos técnicos. Continúan abiertas las tareas integrales de ambiente real, importaciones con dueños, métricas representativas, recuperación persistente, exportaciones institucionales y usuarios oficiales.

## Pendientes y continuidad

- Confirmar proyecto/contrato oficial Cosmos, origen Frontend, identidad activa, acceso al aplicativo y administración de permisos.
- Proporcionar destinos separados y responsables del piloto; ejecutar preflight y comprobar servicios reales antes de cargar muestras autorizadas.
- Completar preprocesamiento con staging, concurrencia/reinicio abrupto y fallos reales en base exclusiva confirmada; no usar DATABASE_URL operativa como sustituto.
- Completar controles HTTP y corrupción interna por formato, malware/aislamiento desplegado, revisión integral de secretos y retención acordada.
- Resolver contratos históricos pendientes y validación institucional de documentos con sus frentes; no inferir identidad ni efectos temporales.

## Archivos de esta sesión

Código modificado: backend/src/config/environment.ts, platform/auth/cosmos-jwt.guard.ts, platform/health.controller.ts, platform/jobs/jobs.worker.ts y platform/storage/storage.service.ts. Auditor existente ampliado: backend/scripts/verify-week1-catalogs.cjs.

Scripts nuevos: verify-platform-focused.cjs, verify-storage-focused.cjs, verify-week12-focused.cjs, preflight-piloto.cjs, resumir-metricas-piloto.cjs y verify-alertas-recuperacion-focused.cjs, dentro de backend/scripts.

Documentación: Plan 04; contratos 18 a 24 y continuidad 18; CHANGELOG y backend/README.md. Evidencia PDF local en backend/.temp/hv-pdf-qa, excluida de Git; huellas de la ejecución en contrato 24. No hubo nuevas dependencias ni migraciones en esta tanda.

---


