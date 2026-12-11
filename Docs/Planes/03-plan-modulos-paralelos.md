# Plan de implementación backend - Módulos paralelos

Avance Frontend del 07/11/2026: importación inicial de Bodega conectada al staging real en /inventarios/bodega/importacion (archivo/mapeo, filas paginadas, decisiones, consolidación y seguimiento). 23 pruebas de cliente/reglas/regresión correctas, tipos/lint de archivos modificados y build correctos. Navegador comprobó formulario y fallo de red sin datos inventados. Aceptación integral con backend/Cosmos/PostgreSQL y archivo real pendiente; la casilla de conexión de todos los contratos se conserva abierta. Detalle en consumo-bodega-y-recuperacion.md.

Avance del 07/11/2026 — concurrencia de Bodega/Entregas: bloqueos por insumo compartidos y ordenados; confirmación serializada por cabecera y nueva lectura del saldo después de bloquear el lote. 36 unitarias y 2 E2E HTTP simuladas correctas; build, tipos y lint correctos. Nueve escenarios PostgreSQL preparados con verify:bodega-db-e2e; intento detenido antes de conectar por falta de base exclusiva confirmada. No se considera aceptación persistente ni se marcan pruebas nuevas de concurrencia como ejecutadas. Detalle y comandos en Docs/ModulosParalelos/consumo-bodega-y-recuperacion.md.

Fecha base: 20/10/2026

Este plan corresponde al frente de Módulos paralelos definido para 2 personas. Una persona inicia con movimientos internos, traspasos de responsabilidad y bajas; la otra inicia con bodega, reabastecimientos, aperturas y entregas. Ambas líneas pueden avanzar simultáneamente después de acordar los contratos de elemento, ubicación, usuario Cosmos y archivos.

Aunque cada persona tenga una línea principal, las dos conforman un solo frente: deben realizar revisión cruzada, compartir convenciones de transacciones e historial y apoyarse en las pruebas integrales.

---

## 0. Reglas del frente

- [x] No duplicar el inventario de elementos ni sus estados actuales; consumir el servicio del Núcleo.
- [x] No confundir movimiento interno con traspaso: el primero cambia ubicación y el segundo cambia profesor responsable.
- [x] No aplicar un traspaso antes de cargar la evidencia firmada.
- [x] No aplicar parcialmente un traspaso formal.
- [x] Permitir confirmación por elemento en movimientos internos.
- [x] No vencer automáticamente movimientos ni traspasos pendientes.
- [x] No borrar físicamente bajas, operaciones, detalles o evidencias.
- [x] No crear nuevas agrupaciones de categorías de bodega en esta versión.
- [x] Manejar presentaciones cerradas y unidades sueltas con un total normalizado exacto.
- [x] Evitar saldos negativos mediante transacciones y control de concurrencia.
- [x] Cada fase cierra con pruebas unitarias, e2e, tipos y contratos actualizados.

---

## 1. Dependencias previas

### Núcleo debe publicar

- [x] Consulta resumida y masiva de elementos.
- [x] Validación de elemento vigente.
- [x] Comando interno para marcar En tránsito, confirmar ubicación y resolver novedad.
- [x] Comando transaccional para cambiar profesor responsable.
- [x] Comando para dar de baja sin borrar historia.
- [x] Consulta de ubicaciones y profesor responsable actual.

### Plataforma debe publicar

- [x] Usuario actual, permisos y ámbito por aula/bodega.
- [x] Auditoría y notificaciones.
- [x] Carga segura de evidencias.
- [x] Generación y almacenamiento de Word institucional.
- [x] Formato común de errores y transacciones.

Mientras una dependencia no esté lista, usar una interfaz mockeable y dejar marcado el reemplazo; nunca leer directamente tablas ajenas como solución temporal.

---

## 2. Semanas 1 y 2 - Línea A: movimientos internos

Objetivo: cambiar ubicación física con confirmación individual del destino.

### 2.1 Contratos propuestos

- [x] `GET /movimientos-internos?estado=&origenId=&destinoId=&usuarioPendiente=`
- [x] `GET /movimientos-internos/:id`
- [x] `POST /movimientos-internos`
- [x] `POST /movimientos-internos/:id/confirmaciones`
- [x] `POST /movimientos-internos/:id/novedades/:detalleId/resolver`
- [ ] `POST /movimientos-internos/:id/cancelar` solo si la regla se acuerda y ningún detalle fue aplicado.

### 2.2 DTOs

- [x] `CreateMovimientoInternoDto`: destinoId, elementos con origenId y observación general opcional.
- [x] `ConfirmarMovimientoDto`: detalleId, recibido, observación cuando exista novedad.
- [x] `ResolverNovedadMovimientoDto`: decisión, ubicación final y observación.
- [x] Validar arreglos no vacíos, elementos únicos y destino válido.

### 2.3 Reglas

- [x] Solo encargado de cada origen o administrador puede incluir sus elementos.
- [x] Un movimiento puede reunir varios orígenes, pero cada elemento conserva el suyo.
- [x] Todos los detalles inician En tránsito.
- [x] Solo encargado del destino o administrador confirma recepción.
- [x] Cada elemento confirmado cambia al destino con usuario y fecha.
- [x] Cada elemento faltante o incorrecto queda Con novedad de traslado y exige observación.
- [x] El encargado de origen correspondiente o administrador resuelve la novedad.
- [x] El movimiento queda abierto mientras tenga detalles sin resolución.

### 2.4 Implementación

- [x] Modelar cabecera, detalles, confirmaciones y resoluciones.
- [x] Validar permisos por cada origen, no solo por la cabecera.
- [x] Iniciar tránsito mediante el servicio del Núcleo.
- [x] Confirmar cada detalle en transacción independiente y segura.
- [x] Calcular estado agregado sin ocultar estados individuales.
- [x] Emitir notificación individual al destino, al origen cuando haya novedad y a participantes del movimiento.
- [x] Auditar creación, confirmación y resolución.

### 2.5 Pruebas

- [x] Usuario no encargado intenta mover un elemento.
- [x] Movimiento con elementos de varias aulas autorizadas.
- [x] Confirmación de nueve de diez elementos.
- [x] Décimo elemento con novedad permanece sin nueva ubicación confirmada.
- [x] Resolución por origen y rechazo para usuario ajeno.
- [x] Reintento no duplica confirmación ni historial.

Criterio de cierre: nueve elementos pueden llegar al destino mientras el restante conserva su novedad, responsable de resolución e historia independiente.

---

## 3. Semanas 1 y 2 - Línea B: base de bodega y saldos

Objetivo: establecer un kardex confiable con presentaciones y unidades normalizadas.

### 3.1 Contratos propuestos

- [x] `GET /bodega/insumos?buscar=&categoria=&nivel=`
- [x] `GET /bodega/insumos/:id`
- [x] `POST /bodega/insumos`
- [x] `PATCH /bodega/insumos/:id`
- [x] `GET /bodega/categorias`
- [x] `GET /bodega/insumos/:id/kardex`

### 3.2 Modelo

- [x] Insumo/variante con categoría existente, nombre, marca, presentación y factor de unidades.
- [x] Existencia en presentaciones cerradas y unidades sueltas.
- [x] Inventario inicial normalizado vigente.
- [x] Movimiento de bodega inmutable con tipo, cantidades, saldo y actor.
- [x] Precisión numérica acordada; evitar `float` para cantidades que exigen exactitud.

### 3.3 Reglas y servicio

- [x] No usar estado activo/inactivo para determinar disponibilidad.
- [x] Todo insumo con saldo positivo puede entregarse según permisos.
- [x] Conservar categorías aprobadas, sin jerarquía nueva.
- [x] Mantener variantes o marcas separadas.
- [x] Derivar el saldo desde movimientos o actualizarlo con control transaccional verificable.
- [x] Exponer total normalizado y porcentaje, no pedir al frontend que los calcule.

### 3.4 Pruebas

- [x] Insumo con `10` cajas de `50` equivale a `500` unidades.
- [x] Consulta por categoría suma variantes sin fusionarlas.
- [x] Kardex reconstruye el saldo actual.
- [x] Operaciones concurrentes no producen saldo negativo o perdido.

Criterio de cierre: el sistema representa de forma inequívoca cuántas presentaciones cerradas y unidades utilizables existen.

---

## 4. Semana 3 - Línea A: traspasos de responsabilidad

Objetivo: cambiar profesor responsable mediante documento firmado y aplicación atómica.

### 4.1 Contratos propuestos

- [x] `GET /traspasos-responsabilidad?estado=&profesorId=`
- [x] `GET /traspasos-responsabilidad/:id`
- [x] `POST /traspasos-responsabilidad`
- [x] `POST /traspasos-responsabilidad/:id/generar-documento`
- [x] `POST /traspasos-responsabilidad/:id/documento-firmado`
- [x] `POST /traspasos-responsabilidad/:id/aplicar`

### 4.2 Reglas

- [x] Identificar profesor que entrega y profesor que recibe, aunque ninguno sea usuario Cosmos.
- [x] Permitir elementos de múltiples ubicaciones.
- [x] No cambiar ubicación física.
- [x] Mantener responsable actual y propuesta por separado mientras esté pendiente.
- [x] Aplicar solo después de evidencia firmada válida.
- [x] Aplicar todos los elementos o ninguno.
- [x] Mantener pendiente sin vencimiento.
- [x] La fecha efectiva firmada prevalece sobre instantáneas oficiales anteriores.

### 4.3 Implementación y pruebas

- [x] Modelar cabecera, detalles, documento generado, evidencia firmada y aplicación.
- [x] Generar DTO para plantilla Word y coordinar con Plataforma.
- [x] Validar nuevamente todos los elementos antes de aplicar.
- [x] Ejecutar el cambio de responsabilidades en una transacción.
- [x] Auditar valores anteriores/nuevos y notificar a usuarios relacionados.
- [x] Probar que un error en un elemento revierta el lote completo.
- [x] Probar doble envío del documento firmado sin doble aplicación.

Criterio de cierre: antes de la firma ningún responsable cambia; después de una aplicación correcta todos cambian juntos y conservan evidencia.

---

## 5. Semana 3 - Línea B: apertura, reabastecimiento y ajustes

Objetivo: registrar todas las modificaciones de existencia con matemáticas reproducibles.

### 5.1 Contratos propuestos

- [x] `POST /bodega/insumos/:id/aperturas`
- [x] `POST /bodega/insumos/:id/reabastecimientos`
- [x] `POST /bodega/insumos/:id/ajustes`
- [x] `GET /bodega/insumos/:id/nivel`
- [x] `GET /bodega/alertas-categoria`

### 5.2 Reglas

- [x] Abrir una presentación resta una cerrada y suma su factor a unidades sueltas sin alterar el total normalizado.
- [x] Reabastecer suma lo recibido al saldo anterior.
- [x] Después del reabastecimiento, el total resultante es el nuevo inventario inicial.
- [x] Ajustar exige motivo, observación, saldo anterior y saldo nuevo.
- [x] Disponible: porcentaje mayor o igual a 70%.
- [x] Bajo: porcentaje mayor o igual a 30% y menor a 70%.
- [x] Crítico: porcentaje mayor a 0% y menor a 30%.
- [x] Agotado: 0%.
- [x] La recomendación se calcula con el total normalizado de la categoría, no con una marca aislada.

### 5.3 Pruebas

- [x] Abrir una caja conserva el total.
- [x] Dos reabastecimientos sucesivos actualizan correctamente la base porcentual.
- [x] Ajuste deja motivo y trazabilidad.
- [x] Categoría suficiente evita alerta de compra aunque una variante esté agotada.
- [x] Límites exactos de 70%, 30% y 0%.

Criterio de cierre: cualquier saldo y alerta puede explicarse a partir del kardex y de la base vigente.

---

## 6. Semana 4 - Línea A: bajas

Objetivo: retirar elementos del inventario activo con formato, autorización y evidencia.

### 6.1 Contratos propuestos

- [x] `GET /bajas?estado=&desde=&hasta=`
- [x] `GET /bajas/:id`
- [x] `POST /bajas`
- [x] `POST /bajas/:id/generar-documento`
- [x] `POST /bajas/:id/evidencias`
- [x] `POST /bajas/:id/aplicar`

### 6.2 Reglas e implementación

- [x] Generar formato con los datos disponibles y campos faltantes vacíos.
- [x] Mantener los elementos vigentes hasta confirmación autorizada y evidencia.
- [x] Aplicar baja mediante servicio del Núcleo.
- [x] Excluir de vistas activas sin eliminar elemento, historia o documentos.
- [x] Evitar doble aplicación.
- [x] Registrar actor, fecha, motivo, evidencia y valores anteriores.
- [x] Probar baja de múltiples elementos y fallo transaccional.

Criterio de cierre: un elemento dado de baja desaparece de activos, pero su expediente completo sigue consultable.

---

## 7. Semana 4 - Línea B: entregas de insumos

Objetivo: registrar qué se solicitó, qué se entregó y quién recibió.

### 7.1 Contratos propuestos

- [x] `GET /bodega/entregas?desde=&hasta=&receptor=&insumoId=`
- [x] `GET /bodega/entregas/:id`
- [x] `POST /bodega/entregas`
- [x] `POST /bodega/entregas/:id/confirmar`

### 7.2 DTOs y reglas

- [x] Registrar cantidad solicitada y entregada por detalle.
- [x] Descontar únicamente cantidad efectivamente entregada.
- [x] Permitir receptor usuario Cosmos o persona externa.
- [x] Exigir nombre del externo; identificación, dependencia y contacto opcionales.
- [x] Registrar entrega completa o con novedad.
- [x] Exigir observación cuando exista novedad.
- [x] No iniciar flujo posterior de resolución por la novedad.
- [x] Rechazar la operación completa antes de descontar si cualquier detalle supera el saldo disponible.

### 7.3 Implementación y pruebas

- [x] Modelar cabecera, receptor y detalles.
- [x] Resolver consumo entre unidades sueltas y presentaciones según regla documentada.
- [x] Confirmar entrega y movimientos de kardex en una transacción.
- [x] Auditar y notificar según ámbito de bodega.
- [x] Probar receptor Cosmos, externo, entrega parcial declarada y saldo insuficiente.
- [x] Probar confirmación repetida sin doble descuento.

Criterio de cierre: una entrega identifica nominalmente al receptor y el kardex refleja exactamente lo entregado.

---

## 8. Semanas 5 y 6 - Integración, reportes operativos y revisión cruzada

### Línea A

- [x] Integrar permisos por origen/destino con usuarios Cosmos.
- [x] Integrar plantillas Word de traspaso y formato de baja.
- [x] Integrar alertas y notificaciones individuales.
- [x] Publicar resúmenes de movimientos en tránsito, novedades y traspasos pendientes.

### Línea B

- [x] Integrar importación inicial de bodega mediante el staging de Plataforma: adaptador INVENTARIO_BODEGA registrado y recorrido probado con persistencia simulada (07/11/2026, verify:importacion-bodega). Aceptación PostgreSQL y archivo institucional pendientes.
- [x] Publicar existencias, kardex, entregas y alertas por categoría.
- [ ] Validar saldos de apertura con el archivo real.
- [x] Integrar permisos específicos de consulta, ingreso, entrega y ajuste.

### Revisión cruzada

- [x] La persona de bodega revisa transacciones e idempotencia de movimientos, traspasos y bajas.
- [x] La persona de movimientos revisa trazabilidad, permisos y estados de las operaciones de bodega.
- [x] Ambas ejecutan pruebas de concurrencia y recuperación ante fallo.

---

## 9. Semanas 7 a 10 - Integración general y piloto

- [ ] Conectar frontend con todos los contratos entregados.
- [ ] Probar movimientos con varios orígenes y confirmación parcial.
- [ ] Probar traspaso y baja con documentos institucionales reales.
- [ ] Importar muestra de bodega y reconciliar saldo de apertura.
- [ ] Ejecutar entregas, aperturas y reabastecimientos de extremo a extremo.
- [ ] Verificar auditoría y notificaciones de cada evento crítico.
- [ ] Medir consultas de kardex y movimientos con volumen representativo.
- [ ] Documentar procedimientos de recuperación para operaciones fallidas.
- [ ] Demostrar RF-033 a RF-068 y sus criterios de aceptación.

---

## 10. Integración semanal

- [x] Revisar contratos de Núcleo y Plataforma.
- [x] Publicar contratos listos para frontend.
- [x] Ejecutar pruebas unitarias, e2e, tipos y migraciones.
- [x] Probar idempotencia de cada comando que modifica estado o saldo.
- [x] Revisar auditoría y notificaciones generadas.
- [x] Ejecutar al menos una revisión cruzada entre las dos líneas.

---

## 11. Orden recomendado de entrega

### Línea A

1. Movimientos internos.
2. Traspasos de responsabilidad.
3. Bajas.
4. Integración documental, alertas y reportes operativos.

### Línea B

1. Insumos, presentaciones y kardex.
2. Aperturas, reabastecimientos y ajustes.
3. Entregas.
4. Alertas por categoría e importación inicial.

Las dos líneas se integran en cada sprint; no se espera a terminar una para revisar o apoyar la otra.
