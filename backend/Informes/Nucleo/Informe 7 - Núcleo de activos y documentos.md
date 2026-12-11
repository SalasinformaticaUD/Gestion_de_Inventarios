# Informe 7 — Núcleo de activos y documentos

| Campo | Información |
| --- | --- |
| Fecha | 31 de octubre de 2026 |
| Responsable | Esteban Bautista |
| Rol | Desarrollador Backend |
| Jornada y duración | No informadas; no se atribuye un horario |
| Frente | Núcleo de activos y documentos |

## Propósito de la jornada

Revisar el estado posterior al Informe 6, contrastar el plan del Núcleo con el código y las pruebas, y avanzar en las integraciones que ya permiten los contratos disponibles. Esta ronda se concentró en la autorización de lecturas de activos, ubicaciones y previsualizaciones documentales, sin cambiar reglas de negocio ni generar documentos institucionales.

## Actividades realizadas

1. **Revisión del estado acumulado.** Se inspeccionaron el plan, la trazabilidad RF, las decisiones abiertas, el catálogo de permisos, los controladores y los servicios del Núcleo. Se confirmó que Plataforma ya publica `CosmosJwtGuard`, `PermisosGuard`, `UsuarioActual` y `AutorizacionCosmosService`. El informe anterior describía la falta de esos componentes; el pendiente actual es su conexión y el alcance de los permisos en cada ruta. Se comprobó también que Storage deniega por defecto la lectura de archivos.

2. **Verificación de cambios que el Informe 6 dejó sin confirmar.** La base actual inicia la responsabilidad del alta manual en `SIN_FUNCIONARIO`; las pruebas de filtros e historia pasaron en la ejecución actual. La vista agrupada por profesor distingue confirmados, pendientes, inconsistencias y bajas; sus unitarias y E2E generales pasaron. Esto acredita los escenarios cubiertos, aunque no convierte las exportaciones ni los datos institucionales en pruebas completas. La bandeja de pendientes RF-012 conserva un defecto: `severidad` y `estadoRevision` se aplican a las alertas después de paginar y contar elementos; por tanto, sus filtros y el total aún no quedan verificados.

3. **Autorización de LAI.** `GET /lai/previsualizacion` emplea los guards de Cosmos, exige `DOCUMENTO_LAI_GENERAR` y valida el ámbito del `aulaId` solicitado. Se probaron 401 sin token, 403 sin permiso, 403 fuera del aula y respuesta autorizada. Cuando `COSMOS_AUTH_REQUIRED=false`, los guards mantienen el comportamiento previo de desarrollo.

4. **Autorización de hojas de vida.** Las tres lecturas de hojas de vida exigen `DOCUMENTO_HOJA_VIDA_GENERAR`. Elegibilidad y previsualización de lote validan el aula solicitada. La consulta individual valida la ubicación actual del elemento dentro de su transacción `RepeatableRead`, evitando que una comprobación previa use una instantánea distinta. Una unitaria comprueba el rechazo de un elemento ubicado en otra aula.

5. **Lecturas de elementos por ámbito.** `GET /elementos`, `GET /elementos/:id` y `GET /elementos/:id/historial` exigen JWT y `INVENTARIO_CONSULTAR` con autenticación activa. Para usuarios sin ámbito global, Prisma restringe por las aulas del token antes de obtener la página, el total, el detalle o el historial. Una E2E con PostgreSQL creó elementos en dos aulas y comprobó que el listado y su total incluyen solo el permitido, que el detalle ajeno no se entrega y que el historial ajeno devuelve 404. La ubicación actual es el criterio de acceso empleado por estas lecturas; la política para elementos en tránsito o sin ubicación permanece abierta.

6. **Ubicaciones paginadas por ámbito.** `GET /ubicaciones` exige `INVENTARIO_CONSULTAR`. La lista y el total paginado se limitan en Prisma a los IDs de aula autorizados; conserva `{ items, total, pagina, tamano }` y el tamaño máximo existente. Se añadieron pruebas de la consulta y del guard HTTP.

7. **Documentación del avance.** Se actualizaron el plan, `decisiones-abiertas.md`, `trazabilidad-rf.md` y el changelog de contratos. El plan separa el mantenimiento ya implementado y probado de su adaptación pendiente al motor documental. También reconoce el formato público de errores y la paginación ya disponibles y las mediciones históricas con volumen representativo. Ninguna casilla de autorización integral, generación documental o integración externa se marcó como terminada por estas protecciones parciales.

## Validaciones ejecutadas

Los siguientes resultados se obtuvieron después de los cambios de esta ronda. Las E2E de autorización sustituyen el verificador JWT para probar guards, permisos y ámbitos; no equivalen a una prueba contra un JWKS real.

| Validación | Resultado |
| --- | --- |
| `npm run build` | Correcto |
| `npm run lint` | Correcto; límites entre módulos verificados por el script existente |
| `npm test -- --runInBand` | 124 pruebas aprobadas en 27 suites; cuatro más que la base de 120 |
| `npm run test:e2e -- --runInBand` | 35 aprobadas y 31 omitidas; nueve aprobadas más que la base de 26 |
| `npm run verify:activos-db-e2e` | 23/23 aprobadas en PostgreSQL; una más que la base de 22 |
| `npm run verify:migrations` | 17 migraciones aplicadas desde esquema vacío; seed de 20 permisos, rollback e inmutabilidad de auditoría verificados |
| `npm run verify:activos-api` | Recorrido PostgreSQL correcto de observación, evidencia, verificación, movimiento, traspaso, conciliación, fotografía, hoja de vida, baja, historia y auditoría |
| `npm run verify:migracion-historial` | Cuatro evidencias conservadas; seis eventos consecutivos y rollback verificados |
| Piloto de volumen de 10.000 y 100.000 | No se repitió en esta ronda; las mediciones del Informe 6 y de `trazabilidad-rf.md` son históricas |

Las 31 omitidas de la suite E2E general incluyen la prueba nueva de PostgreSQL; esa prueba sí pasó mediante `verify:activos-db-e2e`. Los conteos de distintos comandos comparten escenarios y no deben sumarse como pruebas únicas.

## Estado acumulado del módulo al cierre

El Núcleo mantiene CRUD, historia secuenciada, evidencias referenciadas, verificaciones, inventarios oficiales versionados, conciliación, previsualización de LAI y hojas de vida, fotografías compartidas y mantenimientos. La base actual superó las pruebas señaladas. Se añadieron controles de lectura por JWT, permiso y ámbito a elementos, ubicaciones y previsualizaciones documentales. No se añadieron migraciones ni se modificó el motor de negocio validado.

La autorización es **parcial**: las escrituras y varios contratos de Persona B y C todavía no usan el actor del JWT ni verifican su ámbito. `COSMOS_AUTH_REQUIRED=false` continúa en el archivo de ejemplo de entorno; las pruebas con guards activos no sustituyen una prueba de despliegue con Cosmos real.

## Pendientes y motivos

| Pendiente | Motivo o dependencia |
| --- | --- |
| Autorización de escrituras de elementos y ubicaciones | El actor aún procede del cuerpo. El ámbito debe comprobarse dentro de la transacción que bloquea y modifica el elemento, incluyendo ubicación observada o destino cuando corresponda. Falta resolver elementos en tránsito o sin ubicación. |
| Autorización de profesores, inventarios oficiales, conciliación, mantenimientos y grupos | El catálogo contiene permisos, pero falta cerrar su asignación por ruta y los ámbitos de profesores vinculados a varias aulas o grupos con elementos de varios ámbitos. |
| RF-012: filtros completos de pendientes | `severidad` y `estadoRevision` se aplican después del conteo y la paginación de elementos. Deben incorporarse a la selección previa y probarse junto con origen, campo faltante y alertas múltiples. |
| Actor autenticado y pruebas Cosmos reales | Falta sustituir `actorId` del cuerpo y probar integración con JWT/JWKS y asignaciones reales; las E2E nuevas simulan solo la verificación del token. |
| Carga y lectura autorizada de binarios | `StorageService` existe, pero la política de lectura configurada deniega y falta un flujo HTTP autorizado para evidencias, fotografías y originales. |
| Generación y descarga de LAI y hojas de vida | Faltan motor documental, plantillas institucionales aprobadas y almacenamiento de resultados. Las previsualizaciones no producen archivos finales. |
| Consolidación de Importaciones y ubicación pendiente | No hay contrato de entrada consolidada ni decisión aprobada sobre el estado `PENDIENTE_DE_UBICACION`; el alta manual conserva su rechazo. |
| Fuente oficial posterior a un traspaso firmado | La política automática sigue sin aprobarse. El conflicto y la resolución manual auditada permanecen disponibles. |
| Integración completa con Frontend y RF-001 a RF-032 | Frontend conserva mocks y no se demostró un recorrido completo con API real, archivos y permisos. Varios RF siguen parciales por esas dependencias. |
| Búsqueda textual a escala | La propuesta `pg_trgm` requiere decisión sobre extensión, permisos de migración y costo; no se añadió un índice sin evidencia institucional. |
| Estado de Git del proyecto | El repositorio raíz muestra `backend/` como no rastreado y existe un Git interno sin commits. No se regularizó en esta ronda ni se hizo commit o push. |

## Próximos pasos

1. Definir y probar la política de ámbito para escrituras y para elementos sin aula actual; después conectar permisos y extraer el actor del JWT en la misma transacción funcional.
2. Corregir RF-012 para filtrar antes de contar y paginar, con pruebas combinadas en PostgreSQL.
3. Coordinar con Plataforma la política de archivos y una prueba con Cosmos real; con Importaciones, el contrato de consolidación; y con el área institucional, las plantillas documentales.
4. Conectar Frontend a los contratos paginados y repetir el recorrido de aceptación sobre datos y archivos reales.

## Referencias

Rutas relativas al repositorio:

- `Docs/Planes/02-plan-nucleo-activos-documentos.md`.
- `Docs/Nucleo/decisiones-abiertas.md` y `Docs/Nucleo/trazabilidad-rf.md`.
- `Docs/Contratos/CHANGELOG.md`.
- `backend/prisma/permissions.json` y `backend/prisma/schema.prisma`.
- `backend/src/modules/activos/activos.module.ts`.
- `backend/src/modules/activos/elementos/elementos.controller.ts` y `elementos.service.ts`.
- `backend/src/modules/activos/ubicaciones/ubicaciones.controller.ts` y `ubicaciones.service.ts`.
- `backend/src/modules/activos/lai/lai.controller.ts`.
- `backend/src/modules/activos/hojas-vida/hojas-vida.controller.ts` y `hojas-vida.service.ts`.
- `backend/test/activos/lai-autorizacion.e2e-spec.ts` y `elementos.db.e2e-spec.ts`.
- `backend/src/modules/activos/conciliacion/conciliacion.service.ts`.

Fuentes de consolidación: Informe 6, plan y documentación del Núcleo, inspección del código actual y resultados de las verificaciones ejecutadas en esta ronda.
