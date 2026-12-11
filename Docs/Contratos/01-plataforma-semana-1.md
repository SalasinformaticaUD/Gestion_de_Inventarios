# Contratos de plataforma — Semana 1

Fecha: 26/10/2026. Implementación en `backend/`.

## Arranque y HTTP

- Una aplicación NestJS desplegable. La configuración se lee de `.env` o del entorno y se valida al arrancar. `DATABASE_URL` es obligatorio; `PORT` (3000), `FRONTEND_URL` (http://localhost:3001), `STORAGE_ROOT` (`./storage`) y `MAX_FILE_SIZE_MB` (10) tienen valores de desarrollo. Las variables `COSMOS_JWT_*` quedan reservadas hasta confirmar el contrato de identidad con Cosmos.
- CORS acepta únicamente el origen configurado en `FRONTEND_URL`.
- Rutas públicas de desarrollo bajo `/api/v1`; `GET /api/v1/health` comprueba el proceso y ejecuta `SELECT 1` en PostgreSQL. OpenAPI se publica en `/api/docs` y `/api/docs-json`.
- `ValidationPipe` transforma DTO de clases, aplica lista blanca y rechaza campos extra. Los DTO existentes de Núcleo siguen con sus validadores propios y deberán migrarse de forma coordinada.
- Los errores HTTP devuelven `{ statusCode, code, message, details, correlationId }`. `code` usa mayúsculas con guion bajo. `x-correlation-id` entrante se conserva si cumple el formato permitido; de otro modo se genera uno nuevo. Los errores inesperados devuelven 500 sin exponer detalles internos.
- Códigos estándar: 400 solicitud inválida, 401 sin autenticación, 403 sin permiso, 404 recurso ausente, 409 conflicto, 422 datos no procesables, 500 error interno. Una dependencia esencial caída devuelve 503.

## Datos y convenciones

- Núcleo ya usa `pagina` (predeterminado 1) y `tamano` (predeterminado 25, máximo 100), y responde `{ items, total, pagina, tamano }`. El parser compartido está en `src/platform/pagination.ts`. Se propone esta forma para los demás frentes; falta acordarla antes de exigirla a todos los módulos. Un cambio del endpoint existente requiere una versión nueva.
- Se propone usar fechas ISO 8601 en UTC, persistidas como `timestamptz`; intervalos temporales `[vigenteDesde, vigenteHasta)` y `vigenteHasta = null` para vigencia abierta.
- Se propone usar UUID para identificadores internos, enums en mayúsculas, cantidades enteras para unidades y decimales con precisión definida por cada dominio; nunca `float` para dinero.
- Se propone ordenar listados por fecha de creación descendente, con `id` como desempate. Los filtros deben ser explícitos; no interpretar texto libre como SQL. Estas reglas aún no están aplicadas a todos los endpoints.
- Índices actuales: placa normalizada vigente, ubicación, profesor responsable y períodos de vigencia. Cuando se introduzcan los modelos restantes, crear índices compuestos para `Trabajo(estado, creadoEn)` y `Trabajo(autorId, creadoEn)`, `Notificacion(destinatarioId, leidaEn, creadaEn)` y `Kardex(recursoId, creadoEn)`. Los nombres finales de columnas dependen de los contratos de esos módulos.

## Módulos y transacciones

- `PlatformModule` contiene salud y convenciones transversales; `PrismaModule` expone un solo `PrismaService`; `ActivosModule` conserva sus controladores, servicios y modelos. Los módulos futuros deben exponer servicios o contratos públicos, nunca importar repositorios internos de otro módulo. `npm run lint` comprueba que las importaciones entre módulos apunten únicamente a `contracts/` y usen `import type`, evitando ciclos de ejecución.
- La coordinación entre módulos ocurre en un servicio de aplicación. Ese servicio inicia `prisma.$transaction(async tx => ...)` y pasa el contexto transaccional a las operaciones internas; no se abren transacciones anidadas ni se usa el cliente global dentro de la operación coordinada.
- Las migraciones SQL son incrementales y se aplican con `prisma migrate deploy`. `npm run verify:migrations` crea un esquema temporal vacío, aplica todas las migraciones, verifica su registro, ejecuta dos veces el seed y comprueba un rollback transaccional antes de eliminar ese esquema. No ejecuta reset sobre la base operativa.
- `PermisoAplicacion` contiene solo códigos y descripciones de acciones. `npm run seed` hace upsert idempotente de 20 definiciones técnicas. No crea usuarios ni asigna permisos. El mapeo con claims de Cosmos requiere su contrato oficial.
- Prisma no genera migraciones descendentes automáticamente. La reversión operativa requiere respaldo previo y una migración correctiva o restauración controlada. El 27/10/2026 se comprobó `pg_dump`/`pg_restore` sobre un esquema temporal con una modificación posterior al respaldo; la recuperación completa de la base operativa no se ha ensayado.

## Compatibilidad

El nuevo prefijo se aplica al arranque normal de la API. Las pruebas antiguas que crean la aplicación NestJS directamente mantienen sus rutas previas; los nuevos consumidores deben usar `/api/v1`. Los contratos de Núcleo existentes se mantienen hasta acordar una transición versionada.


## Actualización del monolito modular — 05/11/2026

La estructura, catálogo de interfaces, superficies NestJS y reglas actuales están en `10-monolito-modular-contratos-internos.md`. Activos exporta únicamente ACTIVOS_API; Módulos Paralelos publica BODEGA_API y CONSULTAS_OPERATIVAS_API. Ambos tienen consumidores concretos. Lint incorpora un grafo de dependencias resuelto con TypeScript, contratos declarados y detección de ciclos de ejecución. La composición y el rollback por contrato se verificaron en PostgreSQL temporal. Sigue pendiente la aprobación explícita entre frentes de las responsabilidades documentadas.
