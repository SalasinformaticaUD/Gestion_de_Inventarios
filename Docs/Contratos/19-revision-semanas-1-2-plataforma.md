# Revisión actual de semanas 1 y 2 — Plataforma

## Búsqueda de administración Cosmos en proyectos disponibles

Se revisaron Inventarios, Software Monitorias y SoftwareHorasMonitores. Software Monitorias contiene roles.controller/service, permisos y usuarios con relaciones Rol/Permiso; sus rutas requieren ADMINISTRACION_* y AuthTokenService firma/verifica con secreto compartido. Esto no acredita que sea la autoridad Cosmos de Inventarios, cuyo CosmosJwtService requiere JWKS/issuer/audience. No se copian roles ni se conecta su CRUD sin identificar el proveedor oficial y el mapeo de aplicación/usuarios.

Inventarios contiene catálogo local de acciones y CosmosAsignacionesService con POST configurado para consultar usuarios por aulas/bodegas; no administra asignaciones ni registra permisos. La casilla 3.2 permanece pendiente por falta de contrato oficial identificable en los proyectos revisados. Para continuar se necesita ubicación del proyecto central o contrato de sus endpoints y autenticación administrativa, incluida actualización/revocación de los permisos efectivos. Revisión de solo lectura de proyectos vecinos; cambios únicamente documentales en Inventarios, sin llamadas remotas ni modificaciones de asignaciones.

## Reconciliación posterior de casillas del Plan 04

Se corrigió el seguimiento documental: seed mínimo de permisos pasa a X con evidencia en seed.cjs/permissions.json y verificación histórica PostgreSQL; 20 permisos definidos/usados reconfirmados sin DB. Enums actuales e índices implementados se distinguen de catálogos adicionales y acuerdo de índices. También se desglosaron CORS configurable/origen oficial, estructura técnica/aprobación, JWT/usuario activo, consulta de auditoría/asignación Cosmos, validación básica/malware y respaldo/retención operativa.

Revisión del resto del plan: reglas transversales de Jobs, metadatos y auditoría sin edición se alinearon con sus secciones ya implementadas. Instrumentación y alertas existentes se marcaron separadamente de p95 representativo y monitoreo de otras dependencias. La ruta de resolución de alertas se marca para su alcance vigente autorizado TRABAJO_FALLIDO; otras condiciones requieren sus módulos. No se habilita resolución genérica de conflictos.

Continúan abiertas las casillas de aceptación integral, secretos, cargas/corrupción completas, recuperación persistente, integración oficial Cosmos, orígenes históricos sin contrato, formatos aprobados y piloto. Las X técnicas existentes no acreditan por sí solas despliegue ni aceptación institucional. No hubo cambios de código ni conexión DB en esta reconciliación. Conteo documental resultante: 148 X y 54 pendientes, incluyendo reglas/revisiones recurrentes y tareas desglosadas; no usarlo como porcentaje de avance.

Fecha: 09/11/2026. Complementa contrato 11 con el estado general actual; no sustituye aprobación institucional ni modifica acuerdos de negocio.

## Estado consultado y correcciones

Se consultaron configuración, configureApp, filtros HTTP, paginación, guards Cosmos/permisos/ámbitos, catálogos, contratos de dominio y Storage. Se preservan las respuestas paginadas y los listados array contratados: convertirlos todos a un único formato rompería consumidores. Los errores comunes ya entregan statusCode/code/message/details/correlationId. Fechas se serializan como ISO desde Date; no se cambia el significado de fechas históricas ni se normalizan silenciosamente estados ajenos.

- CORS: FRONTEND_URL ahora rechaza credenciales, query y fragmento, además de rutas; conserva normalización a origin y restricción existente en configureApp. El origen oficial sigue pendiente.
- JWKS: configuración rechaza esquemas distintos de HTTP(S), credenciales y fragmentos antes del arranque. No se impone un claim inventado de usuario activo o acceso al aplicativo.
- Authorization: encabezados no string, Bearer vacío o con espacios internos se rechazan con 401. Evita un TypeError/500 ante valores inesperados. Sesiones Bearer válidas conservan el recorrido existente.
- Catálogos: verify-week1-catalogs.cjs admite --sin-db. Comprueba permisos declarados/usados sin abrir Prisma; el modo original de consulta a DB se conserva explícitamente separado. Resultado: 20 definidos, 20 usados y ninguno ausente del catálogo.
- Storage: excepciones del detector de firma en contenido truncado producen 400 FORMATO_ARCHIVO_INVALIDO. No certifica integridad completa ni malware.
- Límites de dominios: verificadores de imports/arquitectura correctos (151 archivos, dos dominios); búsqueda directa de prisma/tx sobre elemento/ubicacion/profesorResponsable en Módulos Paralelos sin coincidencias. No demuestra ausencia de todo acceso indirecto/SQL ni cierra aprobación interfrentes. Las políticas de infraestructura conservan sus consultas autorizadoras existentes.

## Compatibilidad HTTP actual

| Familia | Contrato que se conserva |
| --- | --- |
| Elementos / ubicaciones | items,total,pagina,tamano; tamaño máximo 100; filtros según cada DTO. |
| Trabajos / importaciones / auditoría | Paginación y propiedad/autorización según contrato del recurso; no se exponen parámetros internos de Jobs. |
| Mantenimientos / previsualizaciones | Listados/DTO propios existentes; no se añade envelope para aparentar homologación. |
| Fechas / enums / cantidades | Se conservan valores del dominio y validadores existentes. Falta acuerdo final entre frentes y auditoría completa de todos los parsers de fecha/cantidad. |

## Comprobación breve

Desde backend: npm run build; node scripts/verify-week12-focused.cjs; node scripts/verify-week1-catalogs.cjs --sin-db; node scripts/verify-storage-focused.cjs; npm run lint; npx tsc --noEmit --incremental false --project tsconfig.json.

Configuración válida/inválida, producción sin auth, cabeceras malformadas, auth sin configurar, permisos insuficientes, actor ajeno, aulas y tamaño de página comprobados. Guards/validadores reales con contexto/configuración simulados; no es HTTP ni verificación criptográfica JWKS oficial. Storage comprueba PNG truncado además de sus escenarios anteriores. Sin base operativa, nuevas migraciones ni suites extensas.

## Pendientes por semana

Semana 1: confirmar origen CORS; acuerdo de convenciones y responsabilidad de dominios; definir catálogos restantes y validar índices físicos/rendimiento con los frentes. No se añaden índices ni datos institucionales sin brecha acreditada.

Semanas 1 y 2: contrato oficial de issuer/audience/JWKS/renovación, usuario activo y asignación a Inventarios; permisos delegados de traspasos/bajas; administración de permisos Cosmos y pruebas oficiales. Las correcciones técnicas no cierran esas casillas.

Semana 2: proveedor de malware, aislamiento desplegado, plazos de retención y simulacro operativo. No se automatiza borrado. Continúan comprobaciones HTTP y corrupción interna por formato del apartado de endurecimiento.
