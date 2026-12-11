# Informe diario — Núcleo de activos y documentos

| Dato | Valor |
| --- | --- |
| Fecha | 21 de octubre de 2026 |
| Responsable | Edwin Alejandro Orjuela Olarte |
| Rol | Monitor |
| Turno | 6:00 a. m. a 10:00 a. m. |
| Frente | Núcleo de activos y documentos — Persona A: Activos y ubicaciones |

## Propósito de la jornada

Se estableció la base documental y el dominio TypeScript puro para el frente de Activos y ubicaciones. También se corrigió la ubicación física del proyecto NestJS, que se encontraba anidado en `backend/backend/`, para dejarlo operativo directamente en `backend/`.

## Documentación y estructura inicial del frente

Se crearon las rutas de trabajo del módulo de activos:

- `backend/src/modules/activos/elementos/dto/`
- `backend/src/modules/activos/ubicaciones/dto/`
- `backend/src/modules/activos/observaciones/dto/`
- `backend/src/modules/activos/evidencias/dto/`
- `backend/src/modules/activos/verificaciones/dto/`
- `backend/src/modules/activos/contracts/`
- `backend/src/modules/activos/domain/`
- `backend/test/activos/`

Las rutas vacías se preservaron con archivos `.gitkeep`.

También se preparó la documentación inicial:

- `Docs/Contratos/00-acuerdos-plataforma.md`: propuesta de acuerdos con Plataforma sobre repositorio, migraciones, formato de errores, paginación, permisos, almacenamiento, auditoría y mocks.
- `Docs/Nucleo/estados-y-transiciones.md`: catálogo de las cinco dimensiones de estado y las transiciones autorizadas.
- `Docs/Nucleo/trazabilidad-rf.md`: trazabilidad de RF-001 a RF-012 para inventario general.
- `Docs/Nucleo/decisiones-abiertas.md`: preguntas que no se implementan ni se deciden sin validación del equipo.
- `Docs/Nucleo/reglas-ia-activos.md`: reglas operativas exclusivas para el frente Persona A.

## Manejo de los documentos Markdown

Los documentos Markdown funcionan como referencia de trabajo y control de cambios para el frente. Cada uno tiene un propósito delimitado:

| Documento | Manejo acordado |
| --- | --- |
| `reglas-ia-activos.md` | Define el alcance de la IA para Persona A. Su introducción aclara que no aplica a Frontend, Bodega ni a otros frentes de Cosmos. |
| `estados-y-transiciones.md` | Es la fuente de verdad de estados y transiciones para el dominio de activos. No se agregan estados ni transiciones fuera de este documento. |
| `decisiones-abiertas.md` | Conserva ambigüedades como preguntas con propuesta y fecha de decisión vacía. No se convierten en reglas de código hasta que se validen. |
| `00-acuerdos-plataforma.md` | Registra propuestas pendientes de acuerdo con Plataforma. Las interfaces mostradas son ilustrativas y no representan una implementación todavía. |
| `trazabilidad-rf.md` | Relaciona requisitos funcionales, endpoints o servicios previstos y pruebas clave. El mapeo por persona está marcado como propuesta. |

El archivo global `AGENTS.md` que inicialmente se había creado en la raíz del repositorio fue retirado para no imponer restricciones al resto del ecosistema. Su contenido fue trasladado a `Docs/Nucleo/reglas-ia-activos.md`; la raíz de `Gestion_de_Inventarios` quedó libre de `AGENTS.md` y de carpetas `.agents`.

## Dominio TypeScript implementado

Se creó código independiente de NestJS, Prisma y base de datos en `backend/src/modules/activos/domain/`.

### Estados

El archivo `domain/estados.ts` define enums para las cinco dimensiones, con valores en `MAYÚSCULAS_CON_GUION_BAJO` y sin tildes:

- Administrativo: `VIGENTE`, `DADO_DE_BAJA`.
- Operativo: `FUNCIONANDO`, `FUNCIONANDO_CON_NOVEDAD`, `DANADO`, `EN_MANTENIMIENTO`, `NO_VERIFICADO`, `NO_REPARABLE`.
- Obsolescencia: `NO_DETERMINADA`, `NO_OBSOLETO`, `OBSOLETO_FUNCIONAL`, `OBSOLETO_TECNOLOGICO`, `OBSOLETO_FUNCIONAL_Y_TECNOLOGICO`.
- Ubicación: `EN_UBICACION`, `EN_TRANSITO`, `CON_NOVEDAD_DE_TRASLADO`.
- Responsabilidad: `CONFIRMADO`, `PENDIENTE`, `INCONSISTENCIA`, `SIN_FUNCIONARIO`.

### Normalización de placas

`domain/normalizar-placa.ts` exporta `normalizarPlaca(placa?: string | null): string | null`.

- No modifica la placa original.
- Retorna `null` para valores nulos, indefinidos o vacíos después de la limpieza.
- Elimina espacios, guiones, guiones bajos y puntos.
- Convierte la clave resultante a mayúsculas.

La placa original y la placa normalizada quedan conceptualmente separadas: la primera se conserva para presentar el dato institucional y la segunda solo se usa para comparación.

### Transiciones

`domain/transiciones.ts` implementa:

- `ModuloOrigen` con Activos, Movimientos, Traspasos, Bajas, Conciliación, Importaciones y Mantenimiento.
- La interfaz genérica inmutable `Transicion`.
- Cinco tablas de transiciones, una por dimensión.
- La función pura `puedeTransicionar`, que devuelve `true` únicamente cuando existe una transición publicada y el módulo está autorizado.

Las tablas usan `ReadonlyArray` y `Object.freeze` para mantener inmutables tanto las colecciones como las transiciones y sus módulos autorizados. Toda transición entre un estado y sí mismo devuelve `false`.

La regla administrativa `DADO_DE_BAJA → VIGENTE` no se publicó en el código y contiene un comentario que la identifica como propuesta pendiente de validación. Las reglas de ubicación permanecen exclusivamente a cargo de Movimientos; Traspasos no inicia traslados físicos. Para responsabilidad, Conciliación puede cambiar entre estados distintos y Traspasos puede llevar a `CONFIRMADO` al aplicar un traspaso firmado.

### Contrato público

`contracts/activos-api.ts` expone el contrato independiente de infraestructura:

- `ElementoResumen`, con identificador, nombre, placa, ubicación actual y estados administrativo y de ubicación.
- `CambioUbicacionCmd`, con elemento, ubicación destino, fuente, identificador de fuente y actor.
- `ActivosApi`, con consultas por ids, detalle, búsqueda por placa, cambio de ubicación y cambio de vigencia.
- El token `ACTIVOS_API`.

Las colecciones expuestas usan `ReadonlyArray`. El parámetro transaccional `tx` se declara como `unknown` para evitar el acoplamiento del contrato público a Prisma. `detalle` devuelve `ElementoResumen | null` cuando no existe resultado, sin agregar campos de detalle que no han sido definidos por los documentos de referencia.

### Pruebas unitarias preparadas

Se añadieron pruebas estilo Jest, sin ejecutarlas en esta jornada:

- `domain/normalizar-placa.spec.ts`: valida `null`, `undefined`, espacios, separadores, mezcla alfanumérica y caracteres no definidos como separadores.
- `domain/transiciones.spec.ts`: valida baja administrativa, rechazo de reversión de baja, transición de ubicación autorizada para Movimientos y rechazada para Traspasos, confirmación por Conciliación y rechazo de transiciones al mismo estado.

## Reestructuración del proyecto NestJS

La inicialización de NestJS había dejado el entorno en `backend/backend/`. Se realizó la siguiente consolidación:

1. Se trasladó `backend/src/modules/` al `src` del entorno NestJS.
2. Se trasladó `backend/test/activos/` al `test` del entorno NestJS.
3. Se movió todo el contenido de `backend/backend/` al nivel superior `backend/`, incluyendo `src`, `test`, `node_modules`, `package.json`, `package-lock.json`, archivos de configuración y el repositorio Git interno del entorno NestJS.
4. Se verificó que `backend/backend/` quedara vacío y se eliminó.

El proyecto NestJS está ahora en la ruta correcta: `backend/`. El código del dominio de activos quedó preservado en `backend/src/modules/activos/` y sus pruebas en `backend/test/activos/`.

## Estado de Node y Prisma

Node y Prisma ya se encuentran instalados en el entorno local del backend:

- Node reporta la versión `v24.21.0`.
- `package.json` declara `prisma` como dependencia de desarrollo con versión `^8.0.0-rc.24`.
- La carpeta local `backend/node_modules/prisma` está presente.
- `package-lock.json` está presente.

No se instaló software durante la creación del dominio ni durante la documentación. Además, `@prisma/client` no está presente actualmente en `backend/node_modules`; Prisma está disponible como herramienta de desarrollo, pero el cliente Prisma aún no forma parte del entorno.

## Decisiones y pendientes vigentes

Continúan pendientes de validación, según `Docs/Nucleo/decisiones-abiertas.md`:

1. Si una baja es reversible.
2. Si `No reparable` es un estado terminal.
3. El efecto de una verificación sobre un elemento `En tránsito`.
4. La precedencia entre una verificación y un movimiento confirmado.
5. La representación de `Pendiente de ubicación` durante migración.
6. El responsable de RF-012, bandeja de depuración.
7. El mecanismo para obtener `profesorId` desde el contrato de Persona B.
8. La ubicación definitiva del backend, actualmente resuelta operativamente en `backend/` tras la reestructuración, pendiente de confirmación de arquitectura por Plataforma.

También siguen pendientes los acuerdos de Plataforma sobre versiones definitivas, migraciones, formato de errores, paginación, permisos, almacenamiento, auditoría y reemplazo de mocks.

## Verificaciones realizadas y trabajo pendiente

- Se revisaron manualmente los imports relativos del dominio y del contrato; apuntan a rutas válidas tras la reestructuración.
- Se verificó la existencia local de Node, Prisma y los archivos de configuración del entorno NestJS.
- No se ejecutaron pruebas unitarias, e2e, compilación TypeScript, migraciones ni comandos de Prisma durante esta jornada.
- Antes de implementar servicios, endpoints o persistencia, se deben ejecutar las pruebas correspondientes, la verificación de tipos y acordar las decisiones y contratos pendientes con Plataforma.
