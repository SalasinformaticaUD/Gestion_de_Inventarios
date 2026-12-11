# Consumo de bodega, recuperación y revisión cruzada

## Regla de consumo normalizado

Las entregas se expresan siempre en unidades normalizadas. Al confirmar una entrega, se resta únicamente la cantidad entregada del saldo normalizado y el resultado se vuelve a representar como:

`presentaciones cerradas = piso(saldo / factor)`

`unidades sueltas = saldo % factor`

Esta regla consume primero el total disponible, sin distinguir artificialmente entre una caja abierta y una cerrada. Conserva el saldo exacto y evita negativos; el kardex registra los deltas derivados de la representación antes y después. Una entrega se rechaza completa antes de descontar si cualquier detalle supera su saldo.

## Recuperación ante fallo

1. Identificar la operación mediante su id y el `correlationId` de auditoría.
2. Consultar la cabecera, sus detalles y el historial/kardex relacionado.
3. Si la transacción no confirmó, no realizar compensación: PostgreSQL revirtió todos los cambios.
4. Si confirmó, no editar ni borrar el kardex, detalle o auditoría. Corregir mediante el siguiente flujo válido: ajuste de bodega, resolución de novedad, o una nueva operación formal.
5. Reintentos de confirmaciones, resoluciones, traspasos aplicados y bajas aplicadas son idempotentes; confirmar el estado antes de reenviar una solicitud.

## Revisión cruzada propuesta

- Línea B revisa las operaciones de Línea A: confirmación parcial, novedades, aplicación atómica de traspasos/bajas e idempotencia.
- Línea A revisa Línea B: conversión de presentaciones, no negatividad, trazabilidad de kardex, entregas parciales y alertas por categoría.
- Ambas líneas ejecutan un recorrido con una base PostgreSQL aislada y conservan el resultado de compilación, lint, pruebas y migraciones.


## 07/11/2026 — Importación inicial de bodega: mapeo y comprobaciones

Se revisó el adaptador INVENTARIO_BODEGA v1 ya presente y registrado en ModulosParalelosModule. No se creó otro pipeline. Se completó la validación del factor dentro de Int32 y del producto normalizado seguro; al consolidar se comprueba que la categoría normalizada siga correspondiendo al mapeo. El resultado incluye saldoInicialNormalizado junto a insumoId, registroId, archivoId, hoja, fila y versión.

La identidad vigente del servicio es categoría + nombre + marca + presentación, con comparación sin distinguir mayúsculas y texto del archivo recortado en extremos. No se fusionan variantes ni se reabastecen insumos existentes. Una categoría debe existir antes de importar; no se crea por semejanza de nombre. Cada importación declara una categoría. Duplicados dentro del archivo quedan DUPLICADA, insumos existentes EN_CONFLICTO, datos incompletos/fórmulas/cantidades inválidas INCOMPLETA y encabezados/hojas no mapeadas NO_RECONOCIDA.

Ejemplo de POST /api/v1/importaciones, después de cargar un XLSX propio mediante POST /api/v1/archivos (archivo multipart, tipo IMPORTACION):

```json
{
  "archivoId": "11111111-1111-4111-8111-111111111111",
  "fuente": "INVENTARIO_BODEGA",
  "opciones": {
    "categoriaId": "22222222-2222-4222-8222-222222222222",
    "hojas": [{
      "nombre": "Apertura",
      "filaEncabezado": 1,
      "columnas": {
        "nombre": "A", "marca": "B", "presentacion": "C",
        "factorUnidades": "D", "existenciasCerradas": "E", "unidadesSueltas": "F"
      }
    }]
  }
}
```

Los UUID deben reemplazarse por recursos reales autorizados. Marca es opcional; las demás columnas son obligatorias. Cantidades enteras no negativas, factor positivo, unidades sueltas menores al factor y saldo total <= 2.147.483.647. No se completan automáticamente celdas vacías con cero. Ejemplo: 10 cajas x 50 + 2 unidades = 502 de saldo inicial.

Recorrido común: POST /importaciones/:id/procesar; consultar GET /importaciones/:id/registros; confirmar filas LISTA con POST /importaciones/:id/registros/:registroId/decision y {"decision":"CONFIRMAR"}; solicitar POST /importaciones/:id/consolidar con {"registros":["<registroId>"],"claveIdempotencia":"apertura-01"}; seguir el trabajo en GET /trabajos/:id. Todas las rutas llevan /api/v1. El staging mantiene JWT, administración global y propiedad: BODEGA_INGRESAR por sí solo no concede acceso al staging. No se amplían permisos en esta ronda.

La transacción del motor pasa por BodegaApi.registrarInicial a BodegaService.crearEnTransaccion; no se abre otra transacción independiente. Insumo, kardex inicial, auditoría y resultado del registro se confirman juntos. El motor bloquea la fila y omite registros consolidados; el adaptador también reutiliza su resultado. La comprobación final de identidad bajo bloqueo de categoría rechaza una colisión aparecida después del staging. Un reintento no debe sumar ni reemplazar saldos.

Comando desde backend: npm run verify:importacion-bodega. Resultado: 29/29 casos en 3 suites, incluidos adaptador, motor común conectado a BodegaApi/BodegaService y pruebas de Bodega existentes. Se ajustó únicamente el doble de la prueba de alta existente al bloqueo y búsqueda de duplicados ya presentes. La lectura de XLSX usa extraerEnProceso, la misma implementación invocada por el worker compilado, sin afirmar que se ejecutó ese worker. Tipos completos sin emisión y lint/arquitectura correctos. Se comprueban reejecución, kardex/saldo/procedencia, filas no confirmadas, conflicto posterior a staging y fallo de auditoría con continuación de filas independientes. Persistencia, lease y rollback están simulados; no acreditan concurrencia ni rollback PostgreSQL reales.

Pendiente: archivo institucional de apertura para ajustar el mapeo a sus hojas/columnas y reconciliar cantidades por fila/categoría. En esta solicitud no se adjuntó ese archivo; el XLSX leído en pruebas se construyó en memoria. No existe TEST_DATABASE_URL con confirmación de base exclusiva en el entorno; no se ejecutaron migraciones, pilotos o pruebas persistentes ni se usó DATABASE_URL. Sin migraciones ni dependencias nuevas. No cambia la métrica del Núcleo.


## 07/11/2026 — Serialización de existencias y confirmaciones

Implementación acotada: bloquear-insumos.ts centraliza SELECT FOR UPDATE por insumo, normaliza UUID, deduplica y adquiere bloqueos en orden ascendente. Apertura, reabastecimiento, ajuste y edición de metadatos comparten el mecanismo. Las operaciones de cantidades leen después del bloqueo bajo ReadCommitted explícito; no se cambia la regla de representación ni la base porcentual del reabastecimiento.

Confirmar entrega bloquea primero EntregaBodega, comprueba el estado y bloquea el conjunto completo de insumos en el orden común. Después vuelve a leer existencias: nunca calcula con las relaciones leídas antes de adquirir los bloqueos. Rechaza el lote antes de escribir si cualquier detalle no es válido. Cantidades, detalles, kardex, cabecera y auditoría permanecen en la misma transacción. Una confirmación repetida de una cabecera cerrada devuelve su estado sin volver a descontar, auditar o notificar. La notificación sigue fuera de la transacción, como antes.

La serialización no identifica como reintento dos comandos nuevos de reabastecimiento, apertura o ajuste sin una identidad de operación: dos solicitudes válidas de reabastecimiento siguen siendo dos ingresos. La idempotencia por cabecera corresponde a confirmar una entrega; la importación mantiene la idempotencia por RegistroImportacion. No se añadieron claves ni parámetros HTTP nuevos. Tampoco se cambia el criterio temporal de consulta del kardex: las comprobaciones verifican cantidades, deltas, saldo y no duplicación, sin prometer una nueva secuencia de eventos.

Pruebas ejecutadas de esta ronda: 36/36 unitarias en cuatro suites (bloqueo, Bodega/Entregas e importación), incluidas siete pruebas nuevas del mecanismo de bloqueo, lectura posterior y reintento. E2E HTTP existente de bodega: 2/2 correctas con Prisma y JWT simulados; solo se ajustó el doble al bloqueo y búsqueda de duplicados del servicio, sin cambiar aserciones de negocio. Compilación, tipos completos sin emisión y lint/arquitectura correctos.

Se prepararon nueve escenarios con servicios, Prisma, auditoría, transacciones y PostgreSQL reales en test/modulos-paralelos/bodega.concurrencia.db.e2e-spec.ts: cinco confirmaciones de la misma entrega; entregas distintas que comparten saldo; saldo insuficiente conjunto; lotes en orden inverso; apertura/reabastecimiento; apertura/entrega; entrega/ajuste absoluto; dos reabastecimientos; fallo de auditoría al confirmar un lote de varios insumos. La notificación externa se sustituye por un contador; la suite no acredita Cosmos, HTTP ni entrega de notificaciones reales.

Comandos desde backend:

```text
npm run verify:bodega-concurrencia
npm run test:e2e -- --runInBand --no-cache --runTestsByPath test/modulos-paralelos/bodega.e2e-spec.ts
npm run verify:bodega-db-e2e
```

El último comando reutiliza el verificador de esquemas temporales existente con --bodega-concurrencia. Exige TEST_DATABASE_URL identificable como base de pruebas, distinta de DATABASE_URL y TEST_DATABASE_CONFIRMED=true. Aplica migraciones en un esquema test_activos_<uuid> creado para la ejecución y elimina únicamente ese esquema. No modifica tablas de la aplicación.

Resultado real del intento PostgreSQL: rechazado antes de conectar por ausencia de URL/confirmación de base exclusiva. Las nueve pruebas están preparadas, NO ejecutadas ni aprobadas. No se aplicaron migraciones ni se creó/eliminó esquema. Queda pendiente esa aceptación antes de afirmar que se demostró concurrencia/rollback reales. No hay migraciones nuevas, cambios de contrato público, commits ni push en esta ronda.


## 07/11/2026 — Conexión Frontend de importación inicial

Recorrido disponible en /inventarios/bodega/importacion, con enlaces desde Bodega e Importaciones. Se añadió un componente específico que siempre consume el staging real; no usa el cliente de demostración aunque NEXT_PUBLIC_INVENTARIOS_USE_MOCKS esté activo para las pantallas anteriores. La opción local ENTRADA_BODEGA se retira del selector genérico para dirigir Bodega al recorrido real. No se modifican los demás flujos de demostración ni se considera conectado todo Módulos Paralelos.

Archivo XLSX hasta 10 MB, categoría consultada en /bodega/categorias y mapeo explícito de hasta veinte hojas: nombre exacto, fila de encabezado y letras de columnas. Marca opcional; demás campos obligatorios, sin columnas repetidas ni hojas duplicadas. El cliente valida antes de cargar y conserva el UUID de la carga si falla el registro posterior, evitando repetir la carga en un reintento controlado. Los errores de red, permiso y validación muestran código/correlación; no se inventan categorías ni resultados si la API está caída.

Solicitud → procesar → trabajo → filas paginadas de 50 con total y filtro → confirmar/omitir por fila → consolidación de seleccionadas confirmadas → seguimiento y consulta de existencias del insumo real. La confirmación se llama por fila con el endpoint síncrono publicado, sin asumir que el endpoint de decisiones por lote (202) ya haya finalizado. Solo filas LISTA se confirman; el servidor conserva la decisión final. La selección se limita a la página visible y se limpia al cambiar página/filtro. Filas consolidadas quedan deshabilitadas. Motivos, origen, decisión, error de consolidación y saldo inicial registrado están visibles.

El polling no solapa consultas y cancela peticiones/timers al desmontar. Al terminar un trabajo actualiza importación y filas; COMPLETADO no se interpreta como todas las filas creadas, porque el motor puede registrar errores por fila. La interfaz conserva una clave de consolidación por lote al reintentar un error de red; después de fallo terminal permite solicitar un nuevo trabajo para las filas aún no consolidadas, confiando también en la idempotencia por registro del backend. No repite automáticamente escrituras. La URL conserva importación y trabajo para retomar con recarga; se recuperan de la API, sin persistir archivos/filas/tokens nuevos en almacenamiento local. Una revisión de archivo agotada no se anuncia como reiniciable mediante un endpoint inexistente.

Seguridad: se reutilizan request, cosmosRequestHeaders e InventariosApiError; no se acepta actor del formulario, se envían credenciales existentes y la API exige administración global/propiedad. La nueva vista no muestra el perfil/fecha de demostración de la cabecera anterior. No se ampliaron permisos ni endpoints backend. Las existencias posteriores se consultan por el insumo creado en la API; no se considera que una lista local de demostración se haya actualizado por importar.

Comprobaciones de esta ejecución: npm run verify:importacion-bodega desde frontend → 23/23 casos en dos archivos (18 nuevos de cliente/reglas y 5 existentes de regresión); npx tsc --noEmit --incremental false, ESLint de los archivos modificados y npm run build correctos. La ruta nueva se compila como dinámica conforme a searchParams asíncrono de Next. Prueba de navegador sobre un servidor local temporal: formulario accesible, normalización de letra a mayúscula, añadir/quitar hoja y bloqueo del registro sin archivo. La API no estuvo disponible: se verificó el mensaje de red con correlación y la ausencia de categorías falsas. El servidor temporal se detuvo al finalizar.

No se ejecutó una importación integral con backend, worker, PostgreSQL, Storage y Cosmos reales ni se conciliaron saldos de un archivo institucional. Las pruebas del cliente sustituyen fetch; no acreditan acciones de la tabla completa en navegador ni persistencia. Pendiente para aceptación: sesión admin real, archivo institucional, carga/recarga con trabajo pendiente, paginación y filtros, confirmación/omisión parcial, reintentos, trabajo completado con filas fallidas, consulta de saldos y denegación a usuario ajeno. Sin dependencias nuevas ni migraciones.

Archivos Frontend: api/importacionBodegaApi.ts y su test; utils/importacionBodega.ts; components/ImportacionBodega.tsx y módulo CSS; app/inventarios/bodega/importacion/page.tsx; exportación del request compartido en api/inventariosApi.ts; enlaces y cabecera en OperacionesApp/ProcesosApp; package.json. No cambian métricas de implementación ni aceptación del Núcleo.


## 07/11/2026 — Operaciones de Bodega conectadas al Frontend

La ruta `/inventarios/bodega` utiliza `BodegaReal.tsx` y `bodegaApi.ts`, siempre contra la API real aunque las pantallas anteriores mantengan el modo demostración. Se retiró de esa ruta el formulario local y sus llamadas a `/bodega` y `/bodega/operaciones`, que no corresponden a los contratos publicados. Consulta existencias/búsqueda, niveles y porcentajes calculados por el servidor, kardex, aperturas, reabastecimientos y ajustes absolutos con motivo/observación. No se recalculan saldos en el cliente.

Entregas: crear solicitud pendiente con receptor explícito y varios insumos únicos; consultar/retomar desde el listado; confirmar cantidades por detalle, con observación obligatoria para parciales. La confirmación reutiliza el ID de la entrega y el contrato idempotente del servidor. Un cerrojo del cliente bloquea doble envío mientras hay una acción en curso. Ninguna escritura se reintenta automáticamente: si se pierde la respuesta se indica consultar saldos/kardex/entrega antes de repetir. La creación de una solicitud y las operaciones de existencias no tienen una nueva garantía de idempotencia inventada por el Frontend.

Se reutilizan sesión Cosmos, `request` y errores con correlación; no se envía actorId ni se simulan permisos. El servidor conserva la autorización BODEGA_CONSULTAR, BODEGA_INGRESAR, BODEGA_AJUSTAR, BODEGA_ENTREGAR y ámbito. No se modificó el backend ni sus reglas de concurrencia.

Verificación ejecutada: `npm test` en frontend: 58 pruebas / 10 archivos aprobados; incluye 12 casos nuevos de contratos Bodega/LAI. TypeScript, ESLint de archivos afectados y build de producción aprobados. No acredita aceptación HTTP con PostgreSQL, sesión autorizada ni descuento concurrente real; eso queda para el entorno de aceptación del equipo.
