# Plan de implementación backend - Módulos paralelos

Fecha base: 20/10/2026

Este plan corresponde al frente de Módulos paralelos definido para 2 personas. Una persona inicia con movimientos internos, traspasos de responsabilidad y bajas; la otra inicia con bodega, reabastecimientos, aperturas y entregas. Ambas líneas pueden avanzar simultáneamente después de acordar los contratos de elemento, ubicación, usuario Cosmos y archivos.

Aunque cada persona tenga una línea principal, las dos conforman un solo frente: deben realizar revisión cruzada, compartir convenciones de transacciones e historial y apoyarse en las pruebas integrales.

---

## 0. Reglas del frente

- [ ] No duplicar el inventario de elementos ni sus estados actuales; consumir el servicio del Núcleo.
- [ ] No confundir movimiento interno con traspaso: el primero cambia ubicación y el segundo cambia profesor responsable.
- [ ] No aplicar un traspaso antes de cargar la evidencia firmada.
- [ ] No aplicar parcialmente un traspaso formal.
- [ ] Permitir confirmación por elemento en movimientos internos.
- [ ] No vencer automáticamente movimientos ni traspasos pendientes.
- [ ] No borrar físicamente bajas, operaciones, detalles o evidencias.
- [ ] No crear nuevas agrupaciones de categorías de bodega en esta versión.
- [ ] Manejar presentaciones cerradas y unidades sueltas con un total normalizado exacto.
- [ ] Evitar saldos negativos mediante transacciones y control de concurrencia.
- [ ] Cada fase cierra con pruebas unitarias, e2e, tipos y contratos actualizados.

---

## 1. Dependencias previas

### Núcleo debe publicar

- [ ] Consulta resumida y masiva de elementos.
- [ ] Validación de elemento vigente.
- [ ] Comando interno para marcar En tránsito, confirmar ubicación y resolver novedad.
- [ ] Comando transaccional para cambiar profesor responsable.
- [ ] Comando para dar de baja sin borrar historia.
- [ ] Consulta de ubicaciones y profesor responsable actual.

### Plataforma debe publicar

- [ ] Usuario actual, permisos y ámbito por aula/bodega.
- [ ] Auditoría y notificaciones.
- [ ] Carga segura de evidencias.
- [ ] Generación y almacenamiento de Word institucional.
- [ ] Formato común de errores y transacciones.

Mientras una dependencia no esté lista, usar una interfaz mockeable y dejar marcado el reemplazo; nunca leer directamente tablas ajenas como solución temporal.

---

## 2. Semanas 1 y 2 - Línea A: movimientos internos

Objetivo: cambiar ubicación física con confirmación individual del destino.

### 2.1 Contratos propuestos

- [ ] `GET /movimientos-internos?estado=&origenId=&destinoId=&usuarioPendiente=`
- [ ] `GET /movimientos-internos/:id`
- [ ] `POST /movimientos-internos`
- [ ] `POST /movimientos-internos/:id/confirmaciones`
- [ ] `POST /movimientos-internos/:id/novedades/:detalleId/resolver`
- [ ] `POST /movimientos-internos/:id/cancelar` solo si la regla se acuerda y ningún detalle fue aplicado.

### 2.2 DTOs

- [ ] `CreateMovimientoInternoDto`: destinoId, elementos con origenId y observación general opcional.
- [ ] `ConfirmarMovimientoDto`: detalleId, recibido, observación cuando exista novedad.
- [ ] `ResolverNovedadMovimientoDto`: decisión, ubicación final y observación.
- [ ] Validar arreglos no vacíos, elementos únicos y destino válido.

### 2.3 Reglas

- [ ] Solo encargado de cada origen o administrador puede incluir sus elementos.
- [ ] Un movimiento puede reunir varios orígenes, pero cada elemento conserva el suyo.
- [ ] Todos los detalles inician En tránsito.
- [ ] Solo encargado del destino o administrador confirma recepción.
- [ ] Cada elemento confirmado cambia al destino con usuario y fecha.
- [ ] Cada elemento faltante o incorrecto queda Con novedad de traslado y exige observación.
- [ ] El encargado de origen correspondiente o administrador resuelve la novedad.
- [ ] El movimiento queda abierto mientras tenga detalles sin resolución.

### 2.4 Implementación

- [ ] Modelar cabecera, detalles, confirmaciones y resoluciones.
- [ ] Validar permisos por cada origen, no solo por la cabecera.
- [ ] Iniciar tránsito mediante el servicio del Núcleo.
- [ ] Confirmar cada detalle en transacción independiente y segura.
- [ ] Calcular estado agregado sin ocultar estados individuales.
- [ ] Emitir notificación al destino, al origen cuando haya novedad y a participantes al cerrar.
- [ ] Auditar creación, confirmación y resolución.

### 2.5 Pruebas

- [ ] Usuario no encargado intenta mover un elemento.
- [ ] Movimiento con elementos de varias aulas autorizadas.
- [ ] Confirmación de nueve de diez elementos.
- [ ] Décimo elemento con novedad permanece sin nueva ubicación confirmada.
- [ ] Resolución por origen y rechazo para usuario ajeno.
- [ ] Reintento no duplica confirmación ni historial.

Criterio de cierre: nueve elementos pueden llegar al destino mientras el restante conserva su novedad, responsable de resolución e historia independiente.

---

## 3. Semanas 1 y 2 - Línea B: base de bodega y saldos

Objetivo: establecer un kardex confiable con presentaciones y unidades normalizadas.

### 3.1 Contratos propuestos

- [ ] `GET /bodega/insumos?buscar=&categoria=&nivel=`
- [ ] `GET /bodega/insumos/:id`
- [ ] `POST /bodega/insumos`
- [ ] `PATCH /bodega/insumos/:id`
- [ ] `GET /bodega/categorias`
- [ ] `GET /bodega/insumos/:id/kardex`

### 3.2 Modelo

- [ ] Insumo/variante con categoría existente, nombre, marca, presentación y factor de unidades.
- [ ] Existencia en presentaciones cerradas y unidades sueltas.
- [ ] Inventario inicial normalizado vigente.
- [ ] Movimiento de bodega inmutable con tipo, cantidades, saldo y actor.
- [ ] Precisión numérica acordada; evitar `float` para cantidades que exigen exactitud.

### 3.3 Reglas y servicio

- [ ] No usar estado activo/inactivo para determinar disponibilidad.
- [ ] Todo insumo con saldo positivo puede entregarse según permisos.
- [ ] Conservar categorías aprobadas, sin jerarquía nueva.
- [ ] Mantener variantes o marcas separadas.
- [ ] Derivar el saldo desde movimientos o actualizarlo con control transaccional verificable.
- [ ] Exponer total normalizado y porcentaje, no pedir al frontend que los calcule.

### 3.4 Pruebas

- [ ] Insumo con `10` cajas de `50` equivale a `500` unidades.
- [ ] Consulta por categoría suma variantes sin fusionarlas.
- [ ] Kardex reconstruye el saldo actual.
- [ ] Operaciones concurrentes no producen saldo negativo o perdido.

Criterio de cierre: el sistema representa de forma inequívoca cuántas presentaciones cerradas y unidades utilizables existen.

---

## 4. Semana 3 - Línea A: traspasos de responsabilidad

Objetivo: cambiar profesor responsable mediante documento firmado y aplicación atómica.

### 4.1 Contratos propuestos

- [ ] `GET /traspasos-responsabilidad?estado=&profesorId=`
- [ ] `GET /traspasos-responsabilidad/:id`
- [ ] `POST /traspasos-responsabilidad`
- [ ] `POST /traspasos-responsabilidad/:id/generar-documento`
- [ ] `POST /traspasos-responsabilidad/:id/documento-firmado`
- [ ] `POST /traspasos-responsabilidad/:id/aplicar`

### 4.2 Reglas

- [ ] Identificar profesor que entrega y profesor que recibe, aunque ninguno sea usuario Cosmos.
- [ ] Permitir elementos de múltiples ubicaciones.
- [ ] No cambiar ubicación física.
- [ ] Mantener responsable actual y propuesta por separado mientras esté pendiente.
- [ ] Aplicar solo después de evidencia firmada válida.
- [ ] Aplicar todos los elementos o ninguno.
- [ ] Mantener pendiente sin vencimiento.
- [ ] La fecha efectiva firmada prevalece sobre instantáneas oficiales anteriores.

### 4.3 Implementación y pruebas

- [ ] Modelar cabecera, detalles, documento generado, evidencia firmada y aplicación.
- [ ] Generar DTO para plantilla Word y coordinar con Plataforma.
- [ ] Validar nuevamente todos los elementos antes de aplicar.
- [ ] Ejecutar el cambio de responsabilidades en una transacción.
- [ ] Auditar valores anteriores/nuevos y notificar a usuarios relacionados.
- [ ] Probar que un error en un elemento revierta el lote completo.
- [ ] Probar doble envío del documento firmado sin doble aplicación.

Criterio de cierre: antes de la firma ningún responsable cambia; después de una aplicación correcta todos cambian juntos y conservan evidencia.

---

## 5. Semana 3 - Línea B: apertura, reabastecimiento y ajustes

Objetivo: registrar todas las modificaciones de existencia con matemáticas reproducibles.

### 5.1 Contratos propuestos

- [ ] `POST /bodega/insumos/:id/aperturas`
- [ ] `POST /bodega/insumos/:id/reabastecimientos`
- [ ] `POST /bodega/insumos/:id/ajustes`
- [ ] `GET /bodega/insumos/:id/nivel`
- [ ] `GET /bodega/alertas-categoria`

### 5.2 Reglas

- [ ] Abrir una presentación resta una cerrada y suma su factor a unidades sueltas sin alterar el total normalizado.
- [ ] Reabastecer suma lo recibido al saldo anterior.
- [ ] Después del reabastecimiento, el total resultante es el nuevo inventario inicial.
- [ ] Ajustar exige motivo, observación, saldo anterior y saldo nuevo.
- [ ] Disponible: porcentaje mayor o igual a 70%.
- [ ] Bajo: porcentaje mayor o igual a 30% y menor a 70%.
- [ ] Crítico: porcentaje mayor a 0% y menor a 30%.
- [ ] Agotado: 0%.
- [ ] La recomendación se calcula con el total normalizado de la categoría, no con una marca aislada.

### 5.3 Pruebas

- [ ] Abrir una caja conserva el total.
- [ ] Dos reabastecimientos sucesivos actualizan correctamente la base porcentual.
- [ ] Ajuste deja motivo y trazabilidad.
- [ ] Categoría suficiente evita alerta de compra aunque una variante esté agotada.
- [ ] Límites exactos de 70%, 30% y 0%.

Criterio de cierre: cualquier saldo y alerta puede explicarse a partir del kardex y de la base vigente.

---

## 6. Semana 4 - Línea A: bajas

Objetivo: retirar elementos del inventario activo con formato, autorización y evidencia.

### 6.1 Contratos propuestos

- [ ] `GET /bajas?estado=&desde=&hasta=`
- [ ] `GET /bajas/:id`
- [ ] `POST /bajas`
- [ ] `POST /bajas/:id/generar-documento`
- [ ] `POST /bajas/:id/evidencias`
- [ ] `POST /bajas/:id/aplicar`

### 6.2 Reglas e implementación

- [ ] Generar formato con los datos disponibles y campos faltantes vacíos.
- [ ] Mantener los elementos vigentes hasta confirmación autorizada y evidencia.
- [ ] Aplicar baja mediante servicio del Núcleo.
- [ ] Excluir de vistas activas sin eliminar elemento, historia o documentos.
- [ ] Evitar doble aplicación.
- [ ] Registrar actor, fecha, motivo, evidencia y valores anteriores.
- [ ] Probar baja de múltiples elementos y fallo transaccional.

Criterio de cierre: un elemento dado de baja desaparece de activos, pero su expediente completo sigue consultable.

---

## 7. Semana 4 - Línea B: entregas de insumos

Objetivo: registrar qué se solicitó, qué se entregó y quién recibió.

### 7.1 Contratos propuestos

- [ ] `GET /bodega/entregas?desde=&hasta=&receptor=&insumoId=`
- [ ] `GET /bodega/entregas/:id`
- [ ] `POST /bodega/entregas`
- [ ] `POST /bodega/entregas/:id/confirmar`

### 7.2 DTOs y reglas

- [ ] Registrar cantidad solicitada y entregada por detalle.
- [ ] Descontar únicamente cantidad efectivamente entregada.
- [ ] Permitir receptor usuario Cosmos o persona externa.
- [ ] Exigir nombre del externo; identificación, dependencia y contacto opcionales.
- [ ] Registrar entrega completa o con novedad.
- [ ] Exigir observación cuando exista novedad.
- [ ] No iniciar flujo posterior de resolución por la novedad.
- [ ] Rechazar la operación completa antes de descontar si cualquier detalle supera el saldo disponible.

### 7.3 Implementación y pruebas

- [ ] Modelar cabecera, receptor y detalles.
- [ ] Resolver consumo entre unidades sueltas y presentaciones según regla documentada.
- [ ] Confirmar entrega y movimientos de kardex en una transacción.
- [ ] Auditar y notificar según ámbito de bodega.
- [ ] Probar receptor Cosmos, externo, entrega parcial declarada y saldo insuficiente.
- [ ] Probar confirmación repetida sin doble descuento.

Criterio de cierre: una entrega identifica nominalmente al receptor y el kardex refleja exactamente lo entregado.

---

## 8. Semanas 5 y 6 - Integración, reportes operativos y revisión cruzada

### Línea A

- [ ] Integrar permisos por origen/destino con usuarios Cosmos.
- [ ] Integrar plantillas Word de traspaso y formato de baja.
- [ ] Integrar alertas y notificaciones individuales.
- [ ] Publicar resúmenes de movimientos en tránsito, novedades y traspasos pendientes.

### Línea B

- [ ] Integrar importación inicial de bodega mediante el staging de Plataforma.
- [ ] Publicar existencias, kardex, entregas y alertas por categoría.
- [ ] Validar saldos de apertura con el archivo real.
- [ ] Integrar permisos específicos de consulta, ingreso, entrega y ajuste.

### Revisión cruzada

- [ ] La persona de bodega revisa transacciones e idempotencia de movimientos, traspasos y bajas.
- [ ] La persona de movimientos revisa trazabilidad, permisos y estados de las operaciones de bodega.
- [ ] Ambas ejecutan pruebas de concurrencia y recuperación ante fallo.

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

- [ ] Revisar contratos de Núcleo y Plataforma.
- [ ] Publicar contratos listos para frontend.
- [ ] Ejecutar pruebas unitarias, e2e, tipos y migraciones.
- [ ] Probar idempotencia de cada comando que modifica estado o saldo.
- [ ] Revisar auditoría y notificaciones generadas.
- [ ] Ejecutar al menos una revisión cruzada entre las dos líneas.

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

