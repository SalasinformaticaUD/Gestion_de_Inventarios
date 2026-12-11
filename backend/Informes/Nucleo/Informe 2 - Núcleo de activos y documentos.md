# Informe 2 — Núcleo de activos y documentos

| Campo | Información |
| --- | --- |
| Fecha | 21 de octubre de 2026 |
| Responsable | Julian Dario Romero Buitrago |
| Rol | Monitor |
| Turno | 12:00 p. m. a 6:00 p. m. |
| Frente | Núcleo de activos y documentos — Persona A |

## Propósito del turno

Verificar el avance real frente al plan de implementación del Núcleo y preparar la base de persistencia requerida para continuar el desarrollo de inventario general, ubicaciones y verificaciones.

## Actividades realizadas

### 1. Revisión del plan y de los documentos de decisión

Se revisaron el plan `Docs/Planes/02-plan-nucleo-activos-documentos.md`, las reglas del frente, el documento de estados y transiciones, los contratos compartidos y el informe anterior.

Las casillas del plan se ajustaron para reflejar evidencia comprobable:

- Se conservaron marcadas las tareas de estados, transiciones y contratos compartidos que ya cuentan con código y pruebas.
- Las tareas iniciales del modelo e integridad se dejaron pendientes cuando todavía no existía una migración ni validación del esquema que permitiera afirmarlas como completadas.
- Los endpoints de la Semana 2 permanecen pendientes. No se marcó como terminado ningún endpoint por el solo hecho de que existan tipos o archivos de dominio.

Los documentos Markdown continúan siendo la fuente de coordinación del frente: las reglas delimitan el alcance de Persona A, el documento de estados define las transiciones autorizadas y el plan solo se actualiza cuando hay implementación y verificación asociada. El cambio de contrato quedó registrado también en `Docs/Contratos/CHANGELOG.md`.

### 2. Base de persistencia con Prisma

Se regularizó la configuración de Prisma para utilizar la distribución estándar de Prisma ORM 6.19.0 y se agregó el cliente de Prisma como dependencia del proyecto.

En `prisma/schema.prisma` se dejó definido el generador del cliente, la fuente de datos PostgreSQL y el modelo relacional del Núcleo. El esquema contiene las entidades de elementos, ubicaciones, asignaciones de ubicación y responsable, profesores, inventarios, historial de estados, observaciones, evidencias, verificaciones, grupos de elementos, fotografías, hojas de vida y mantenimientos, junto con sus relaciones e índices.

También se creó la migración inicial `prisma/migrations/20261021000000_nucleo_activos_integridad/migration.sql`. Esta incorpora las tablas, claves foráneas e índices derivados del esquema y añade restricciones de integridad para:

- Mantener única la placa normalizada de un elemento vigente.
- Evitar traslapes temporales en asignaciones de ubicación del mismo elemento.
- Evitar traslapes temporales en asignaciones de responsable del mismo elemento.

La migración requiere PostgreSQL con la extensión `btree_gist`. Se validó la estructura de Prisma y se generó el cliente, pero no se aplicó la migración a una base de datos real porque no se contó con una instancia PostgreSQL ni una cadena `DATABASE_URL` operativa del entorno.

### 3. Contratos y dominio compartidos

Se revisó y amplió el contrato público de activos para que otros módulos puedan consumirlo sin depender de Prisma ni de las tablas internas. El contrato incluye resúmenes, detalle de elemento, búsqueda por placa normalizada y comandos de cambio de ubicación, responsabilidad y vigencia. Los comandos mantienen fuente, identificador de fuente, actor y una transacción desacoplada mediante `unknown`.

Se preservaron las funciones puras del dominio para normalizar placas y validar transiciones de estado. Las tablas de transición permanecen inmutables y restringen cada cambio al módulo autorizado.

## Validaciones ejecutadas

| Validación | Resultado |
| --- | --- |
| `npm run build` | Exitosa |
| `npm test -- --runInBand` | Exitosa: 4 suites y 11 pruebas aprobadas |
| `npm run lint` | Exitosa |
| `npx prisma validate --schema prisma/schema.prisma` | Exitosa |
| `npx prisma generate` | Exitosa; cliente Prisma 6.19.0 generado |

Las pruebas ejecutadas cubren el dominio de estados, transiciones, normalización de placa y la forma del contrato público. No se ejecutaron pruebas de integración contra PostgreSQL ni pruebas HTTP, dado que los controladores, servicios y endpoints de la Semana 2 aún no se han implementado.

## Estado actual y pendientes reales

El dominio, los estados, las transiciones, los contratos compartidos y la base declarativa de Prisma están disponibles y verificados en compilación, lint, pruebas unitarias y validación de esquema.

Permanecen pendientes de la Semana 2 los once endpoints previstos para elementos y ubicaciones, incluidos sus DTO, controladores, servicios, autorización, adaptadores de persistencia, manejo uniforme de errores, historial operativo y pruebas de integración y API. También falta aplicar la migración en una instancia PostgreSQL configurada y crear una implementación concreta de `ActivosApi` respaldada por persistencia.

No se declara implementado ni validado ningún endpoint durante este turno.

## Archivos principales intervenidos

- `backend/prisma/schema.prisma`
- `backend/prisma/migrations/20261021000000_nucleo_activos_integridad/migration.sql`
- `backend/package.json`
- `backend/package-lock.json`
- `backend/src/modules/activos/contracts/activos-api.ts`
- `backend/src/modules/activos/contracts/activos-api.spec.ts`
- `backend/src/modules/activos/domain/transiciones.spec.ts`
- `Docs/Contratos/CHANGELOG.md`
- `Docs/Planes/02-plan-nucleo-activos-documentos.md`

## Cierre

El turno dejó una base de datos declarativa y un cliente Prisma validados localmente, además de una revisión del plan que evita reportar avances sin evidencia. La siguiente etapa requiere implementar y verificar los endpoints de la Semana 2 sobre una base PostgreSQL disponible.
