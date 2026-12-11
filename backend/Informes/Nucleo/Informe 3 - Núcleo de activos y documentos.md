# Informe 3 — Núcleo de activos y documentos

| Campo | Información |
| --- | --- |
| Fecha | 26 de octubre de 2026 |
| Responsable | Esteban Bautista |
| Rol | Monitor |
| Turno | 8:00 a. m. a 10:00 a. m. |
| Frente | Núcleo de activos y documentos — Persona A |

## Propósito del turno

Continuar el desarrollo de la Semana 2, verificar el estado real de los contratos de inventario y ubicar en el plan únicamente los avances respaldados por código y pruebas.

## Actividades realizadas

### 1. Implementación y revisión de contratos de inventario

Se completaron los once contratos HTTP definidos en la sección 3.1:

- `POST /elementos`
- `GET /elementos`
- `GET /elementos/:id`
- `PATCH /elementos/:id`
- `GET /elementos/:id/historial`
- `POST /elementos/:id/observaciones`
- `POST /elementos/:id/evidencias`
- `POST /elementos/:id/verificaciones`
- `GET /ubicaciones`
- `POST /ubicaciones`
- `PATCH /ubicaciones/:id`

Los servicios aplican validación de entradas, respuestas para recursos inexistentes, transacciones para operaciones críticas e historial de estados, ubicación, observaciones y verificaciones. Las ubicaciones se consultan como vigentes y no se eliminan físicamente.

### 2. DTO y reglas de negocio de la sección 3.2

Se implementaron y marcaron como verificadas las tareas que no dependen de infraestructura externa:

- `CreateElementoDto`: exige nombre y ubicación, permite placa y atributos técnicos JSON opcionales.
- `UpdateElementoDto`: limita la edición a nombre, placa, atributos técnicos, estado operativo y obsolescencia.
- `CreateObservacionDto` y `CreateVerificacionDto`.
- Normalización de placa para comparación sin alterar el valor original.
- Rechazo de estados de ubicación enviados durante un alta manual.

Se añadió el campo opcional `datosTecnicos` al modelo `Elemento` y la migración `20261026000000_atributos_tecnicos_elemento`.

También se verificó que un error Prisma `P2002` se traduzca al código público `PLACA_DUPLICADA`.

### 3. Servicios de la sección 3.3

Se marcaron como verificadas estas tareas:

- Vistas por aula, ubicación y profesor desde el mismo elemento.
- Registro histórico sin sobrescribir evidencia previa.
- Verificación física con regla explícita de precedencia.

La verificación física actualiza estado operativo y obsolescencia. Ubicación y responsabilidad se guardan como valores observados, sin modificar sus asignaciones vigentes; esos cambios pertenecen a Movimientos y Conciliación/Traspasos según el documento de estados y transiciones.

## Validaciones ejecutadas

| Validación | Resultado |
| --- | --- |
| `npm run build` | Exitosa |
| `npm test -- --runInBand` | Exitosa: 6 suites y 23 pruebas aprobadas |
| `npm run test:e2e -- --runInBand` | Exitosa: 2 suites y 14 pruebas aprobadas |
| `npm run lint` | Exitosa |
| `npx prisma validate --schema prisma/schema.prisma` | Exitosa |

Las pruebas HTTP usan una implementación simulada de Prisma. Las pruebas unitarias validan filtros, historial, observaciones, evidencias, verificaciones y la traducción de errores de placa duplicada.

## Casillas que no se marcaron y motivo

### Sección 3.1 — Contratos HTTP

Los once endpoints existen y se probaron con Prisma simulado, pero las casillas siguen en `[ ]` porque no se ha ejecutado una prueba de integración contra PostgreSQL real con migraciones aplicadas. Sin esa prueba no se puede confirmar el comportamiento de las transacciones, claves foráneas, índice único parcial de placa e índices de consulta.

### Sección 3.2 — Duplicado vigente

La lógica traduce `P2002` a `PLACA_DUPLICADA`, pero la casilla **“Bloquear duplicado vigente con respuesta de conflicto legible”** sigue en `[ ]` hasta comprobar que el índice único parcial se aplique y opere en PostgreSQL.

### Sección 3.3 — Servicio

Permanecen en `[ ]`:

- Crear elemento con identificador interno seguro: falta comprobar el UUID generado por PostgreSQL.
- Implementar filtros paginados e índices necesarios: la paginación y filtros existen, pero los índices deben aplicarse y medirse en PostgreSQL.
- Integrar observaciones, evidencias y auditoría: observaciones y evidencias están integradas; auditoría depende de Plataforma y no se desarrolló para respetar el alcance acordado.

## Pendientes siguientes

1. Configurar una instancia PostgreSQL y una `DATABASE_URL` real.
2. Aplicar las migraciones desde una base limpia y ejecutar pruebas de integración persistente.
3. Marcar las casillas de 3.1, duplicado de 3.2 y los puntos restantes de 3.3 solo después de esas verificaciones.
4. Continuar con las pruebas de la sección 3.4 y con los componentes de la Semana 3 cuando la base de integración esté disponible.

## Cierre

El turno dejó implementados los contratos de la Semana 2 y reforzó sus DTO, validaciones, historial y reglas de precedencia. El plan conserva sin marcar todo aquello que aún requiere una comprobación sobre infraestructura real o componentes de Plataforma.
