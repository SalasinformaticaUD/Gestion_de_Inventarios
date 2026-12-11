# Informe 1 — Módulos paralelos, semanas 1 a 5

Fecha: 27/10/2026
Autor: Carol Velasco
Horario: 6 am - 12 pm

## Implementado

- Se creó el módulo `modulos-paralelos`, sin modificar los proyectos de Monitorías ni Horas Monitores.
- Movimientos internos: cabecera y detalle persistentes, creación con múltiples orígenes, tránsito por elemento, confirmación individual, novedad obligatoria y resolución con ubicación final. Las confirmaciones y resoluciones son transaccionales e idempotentes cuando el detalle ya fue procesado.
- Bodega: categorías aprobadas, insumos por variante/marca, presentación, factor de unidades, saldos cerrados y sueltos, inventario inicial normalizado y kardex inmutable.
- Se incorporó la migración `20261027000000_modulos_paralelos_semana_1_2`, con restricciones, claves foráneas e índices para ambos dominios.

### Movimientos internos

Cada movimiento conserva la ubicación de origen por detalle; por ello un mismo traslado puede reunir elementos de diferentes aulas o espacios sin perder su trazabilidad. Al crearlo, cada elemento queda marcado como `EN_TRANSITO`. La recepción se procesa elemento por elemento: una confirmación exitosa actualiza su ubicación al destino, mientras que una recepción con diferencia obliga a registrar una novedad y mantiene el elemento pendiente de resolución. La resolución registra la ubicación final definida y permite cerrar el movimiento cuando no quedan detalles en tránsito o con novedad.

Se protegieron los casos básicos de consistencia: no se aceptan listas vacías ni elementos repetidos, el origen reportado debe coincidir con la ubicación vigente del elemento y solo se permiten elementos vigentes que estén en ubicación. Reenviar una confirmación o resolución ya procesada no crea un segundo cambio de ubicación.

### Bodega y kardex

El inventario de insumos separa las presentaciones cerradas de las unidades sueltas y calcula el saldo normalizado con la fórmula `cerradas × factor de unidades + unidades sueltas`. Esto evita ambigüedad al consultar existencias y deja el cálculo en el backend, no en el cliente.

Al registrar un insumo se crea su movimiento de `INVENTARIO_INICIAL` en el kardex, con el actor, los deltas de cantidades y el saldo resultante. Las cantidades y el factor se almacenan como enteros; no se usan valores de punto flotante. Cada variante o marca permanece como un insumo independiente dentro de su categoría.

## Semana 3

### Traspasos de responsabilidad

Se incorporó el flujo de traspaso de responsabilidad sin cambiar la ubicación física de los elementos. El registro identifica al profesor que entrega, al que recibe y el conjunto de elementos; admite elementos ubicados en diferentes espacios y mantiene la responsabilidad actual sin alterarla mientras el traspaso esté pendiente.

La evidencia firmada es obligatoria para aplicar el cambio. Al aplicar, el backend vuelve a validar la vigencia de todos los elementos y que su responsable actual sea quien entrega. Luego cierra las asignaciones vigentes y crea las nuevas asignaciones para el receptor en una transacción serializable: si un elemento no cumple la validación, no se modifica ningún elemento del lote. Reintentar una aplicación ya completada no produce una segunda asignación.

### Bodega: aperturas, reabastecimientos y ajustes

Se implementaron aperturas de presentaciones, reabastecimientos y ajustes. Abrir una presentación disminuye las cerradas y agrega las unidades equivalentes, por lo que conserva el total normalizado. Reabastecer suma las cantidades recibidas, normaliza las unidades excedentes a presentaciones cerradas y establece el nuevo total como base de nivel. Los ajustes crean un movimiento de kardex con los deltas y motivo.

El nivel se calcula en el backend con los umbrales definidos: disponible desde 70 %, bajo entre 30 % y menos de 70 %, crítico entre más de 0 % y menos de 30 %, y agotado en 0 %. Las alertas agregan saldo y base por categoría, sin fusionar las variantes individuales.

## Semana 4

### Bajas de elementos

Se añadió el flujo de bajas con cabecera, detalle por elemento, motivo, evidencia y aplicación. Los elementos siguen vigentes mientras la baja esté pendiente; la aplicación exige una evidencia de tipo `BAJA`, vuelve a validar todos los elementos y marca el lote completo como dado de baja dentro de una transacción serializable. No se eliminan los elementos ni sus registros históricos, por lo que su expediente permanece disponible para consulta.

También están disponibles los pasos de preparación de datos para el documento y de asociación de evidencia. Reintentar una baja ya aplicada no genera otra modificación.

### Entregas de insumos

Se implementó la creación y confirmación de entregas de bodega. Cada entrega registra un receptor nominal —usuario Cosmos o persona externa— y el detalle solicitado. En la confirmación se valida que se informen todos los detalles, que la cantidad entregada no supere la solicitada ni el saldo disponible y que toda entrega parcial incluya observación.

La confirmación descuenta únicamente la cantidad efectivamente entregada, actualiza las presentaciones cerradas y las unidades sueltas, y agrega el movimiento `ENTREGA` al kardex en la misma transacción. Cuando existe una diferencia declarada, la entrega queda `CON_NOVEDAD`, sin abrir un flujo posterior de resolución.

## Semana 5 — Reportes operativos e integración progresiva

Se añadieron dos consultas de lectura para el seguimiento diario del módulo, sin modificar existencias ni estados:

- `GET /api/v1/reportes-operativos/movimientos`: total de elementos en tránsito, novedades de traslado y traspasos aún no aplicados.
- `GET /api/v1/reportes-operativos/bodega`: número de insumos, saldo normalizado consolidado, entregas pendientes y nivel de existencias por categoría.

Estos resúmenes aprovechan la persistencia ya implementada en las semanas anteriores y entregan al frontend valores calculados por el backend. Las alertas consolidan cada categoría sin mezclar las variantes de insumo en los registros individuales.

La integración con permisos, usuarios, plantillas Word, carga de archivos, notificaciones e importación inicial no se simuló ni se duplicó: queda pendiente de los contratos de Plataforma/Cosmos para conservar el límite entre módulos.

## Contratos disponibles

- `GET/POST /api/v1/movimientos-internos`
- `GET /api/v1/movimientos-internos/:id`
- `POST /api/v1/movimientos-internos/:id/confirmaciones`
- `POST /api/v1/movimientos-internos/:id/novedades/:detalleId/resolver`
- `GET/POST /api/v1/bodega/categorias`
- `GET/POST /api/v1/bodega/insumos`, `GET/PATCH /api/v1/bodega/insumos/:id`
- `GET /api/v1/bodega/insumos/:id/kardex`
- `POST /api/v1/bodega/insumos/:id/aperturas`
- `POST /api/v1/bodega/insumos/:id/reabastecimientos`
- `POST /api/v1/bodega/insumos/:id/ajustes`
- `GET /api/v1/bodega/insumos/:id/nivel`
- `GET /api/v1/bodega/alertas-categoria`
- `GET/POST /api/v1/traspasos-responsabilidad`
- `GET /api/v1/traspasos-responsabilidad/:id`
- `POST /api/v1/traspasos-responsabilidad/:id/generar-documento`
- `POST /api/v1/traspasos-responsabilidad/:id/documento-firmado`
- `POST /api/v1/traspasos-responsabilidad/:id/aplicar`
- `GET/POST /api/v1/bajas`
- `GET /api/v1/bajas/:id`
- `POST /api/v1/bajas/:id/generar-documento`
- `POST /api/v1/bajas/:id/evidencias`
- `POST /api/v1/bajas/:id/aplicar`
- `GET/POST /api/v1/bodega/entregas`
- `GET /api/v1/bodega/entregas/:id`
- `POST /api/v1/bodega/entregas/:id/confirmar`
- `GET /api/v1/reportes-operativos/movimientos`
- `GET /api/v1/reportes-operativos/bodega`

## Pendiente explícito

Los permisos por ámbito Cosmos, notificaciones, auditoría de cada evento, generación real de Word, carga física de evidencias y pruebas e2e específicas quedan pendientes de las dependencias de Plataforma. También no se implementó la cancelación: el plan exige acordar la regla antes de habilitarla. Los ajustes aún deben ampliarse con una observación separada y la alerta por categoría requiere una recomendación de compra explícita.

## Validación realizada

- La compilación de NestJS finalizó sin errores.
- El análisis estático y la verificación de límites entre módulos finalizaron correctamente.
- Las 70 pruebas existentes del backend finalizaron correctamente.
- La verificación de migraciones creó un esquema vacío, aplicó las nueve migraciones disponibles y validó el seed idempotente, el rollback transaccional y la inmutabilidad de auditoría.

## Próximos pasos

1. Incorporar autorización real por usuario y ámbito de origen/destino cuando Plataforma publique el contexto de Cosmos; actualmente el contrato recibe el actor, pero no decide aún sus permisos.
2. Conectar los eventos de creación, confirmación y resolución con auditoría y notificaciones para origen, destino y participantes del movimiento.
3. Sustituir el acceso transitorio al estado del elemento por el contrato interno definitivo del Núcleo de activos, manteniendo las transacciones como una unidad.
4. Crear pruebas unitarias y e2e específicas para movimientos: múltiples orígenes autorizados, confirmación parcial, novedad, resolución, reintentos e intento de cambio por un usuario sin autorización.
5. Añadir pruebas de bodega para la equivalencia entre cajas y unidades, variantes por categoría, reconstrucción del saldo a partir del kardex y concurrencia sin saldos inconsistentes.
6. Añadir pruebas unitarias y e2e para traspasos, bajas, entregas, aperturas, reabastecimientos, ajustes, límites de nivel y reportes operativos antes de iniciar la integración de semana 6.
