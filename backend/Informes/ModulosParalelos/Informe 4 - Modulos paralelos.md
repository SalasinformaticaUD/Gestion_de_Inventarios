# Informe 4 — Módulos paralelos

Fecha: 03/11/2026
Autor: Carol Velasco
Horario: 6 am - 12 pm

## Propósito

Ejecutar los siguientes pasos definidos en el Informe 3 y cerrar los ítems pendientes de las fases 0 a 8 del plan de implementación (`Docs/Planes/03-plan-modulos-paralelos.md`), incorporando las suites de pruebas de extremo a extremo (e2e) para Movimientos Internos, Bodega y Entregas con validación de permisos Cosmos, además de completar los detalles de contratos HTTP, auditoría de valores anteriores/nuevos y notificaciones por ámbito de bodega.

## Trabajo realizado

### Contratos HTTP, validaciones y exposición de cálculos en Bodega y Movimientos

Se definieron explícitamente los contratos `CreateMovimientoInternoDto`, `ConfirmarMovimientoDto` y `ResolverNovedadMovimientoDto` en Movimientos Internos y se homologó la respuesta HTTP 400 (`BadRequestException`) ante errores de validación de esquema en los controladores de Movimientos Internos, Bodega y Entregas.

En Bodega se habilitó el filtro `GET /bodega/insumos?buscar=&categoria=&nivel=` (`DISPONIBLE`, `BAJO`, `CRITICO`, `AGOTADO`) y se incorporaron directamente en el listado y detalle de insumos los campos calculados `totalNormalizado`, `porcentaje` y `nivel`, evitando que el frontend deba recalcularlos.

### Auditoría enriquecida, documentos y notificaciones por ámbito de bodega

Se completó la trazabilidad de auditoría y eventos en las operaciones de Línea A y Línea B:

- **Ajustes de bodega:** el evento de auditoría ahora registra explícitamente `saldoAnterior`, `saldoNuevo`, `motivo` y `observacion` dentro de la misma transacción funcional.
- **Entregas de bodega:** se añadió `EventosModulosParalelosService.notificarBodega`, que consulta en Cosmos los usuarios asignados al ámbito de la bodega después del commit transaccional y publica notificaciones individuales idempotentes tanto al actor como a los encargados de la bodega.
- **Traspasos de responsabilidad:** al aplicar un traspaso firmado se auditan `profesorAnteriorId`, `profesorNuevoId`, `fechaEfectivaFirmada` y los identificadores de elementos transferidos.
- **Bajas:** al generar el documento institucional Word se normalizan los campos opcionales faltantes (`observacion`, `placa`) como cadenas vacías `""`, y al aplicar la baja se auditan `estadoAnterior`, `motivo`, `evidenciaId` y los elementos dados de baja.

### Pruebas End-to-End (e2e) de Movimientos Internos y Bodega con Cosmos

Se crearon las dos suites e2e planificadas en el Informe 3 verificando tanto la lógica transaccional como la autorización por actor, permisos y ámbitos (`aulas` y `bodegas`) de Cosmos:

- `test/modulos-paralelos/movimientos-internos.e2e-spec.ts`:
  - Rechazo HTTP 403 (`AMBITO_AULA_INSUFICIENTE`) cuando el usuario autenticado intenta trasladar elementos desde un aula que no pertenece a su ámbito en Cosmos.
  - Recorrido completo con 10 elementos provenientes de varias aulas autorizadas (`aula-101` y `aula-102`) hacia `aula-201`: confirmación individual de 9 de los 10 elementos en el destino, marcación del décimo elemento con novedad de traslado (validando exigencia de observación), reintento idempotente de confirmación sin duplicar cambios ni historial, rechazo HTTP 403 a usuario ajeno al origen y resolución final de la novedad por el encargado del origen dejando el movimiento `CERRADO`.
- `test/modulos-paralelos/bodega.e2e-spec.ts`:
  - Rechazo HTTP 403 (`AMBITO_BODEGA_INSUFICIENTE`) cuando un usuario sin ámbito sobre la bodega intenta crear o operar insumos.
  - Recorrido completo de Bodega y Entregas: creación de insumo (`10` cajas de `50` = `500` unidades), consulta filtrada por nivel, apertura de caja conservando el total normalizado (`500`), reabastecimiento que actualiza la base inicial (`600`), ajuste con motivo y observación (`550`), alertas de categoría sumando variantes sin fusionarlas, entrega parcial declarada a receptor externo, rechazo íntegro ante saldo insuficiente (`SALDO_INSUFICIENTE`) sin descontar existencias y confirmación idempotente ante reintentos.

## Documentación técnica y seguimiento del plan

- `Docs/Planes/03-plan-modulos-paralelos.md`: actualización del estado de avance marcando como completados (`[x]`) los ítems verificados de las secciones 0 a 8 y 10.
- `test/modulos-paralelos/movimientos-internos.e2e-spec.ts`: suite e2e del ciclo completo de Movimientos Internos y permisos por aula.
- `test/modulos-paralelos/bodega.e2e-spec.ts`: suite e2e del ciclo completo de Bodega, Kardex, Entregas y permisos por bodega.

## Pruebas y verificación

- Se ampliaron las pruebas unitarias en `bodega.service.spec.ts` (límites exactos de `70%`, `30%` y `0%`, filtro por nivel y reconstrucción de saldo por kardex), `integracion-activos.spec.ts` (reversión del lote completo de traspaso ante fallo de un elemento, idempotencia en doble aplicación de traspaso y baja, y campos vacíos normalizados en documento de baja) y `eventos-modulos-paralelos.service.spec.ts` (notificaciones individuales por ámbito de bodega).
- Compilación (`npm run build`), lint (`oxlint --type-aware`) y verificación de límites entre módulos (`check-module-boundaries.cjs`) finalizaron sin errores ni advertencias.
- Se aprobaron **132 pruebas unitarias en 27 suites**.
- Se aprobaron **4 escenarios integrales en 2 nuevas suites e2e** (`movimientos-internos.e2e-spec.ts` y `bodega.e2e-spec.ts`).

## Próximos pasos

- Integrar la importación inicial de bodega mediante el staging de Plataforma y validar los saldos de apertura con el archivo real de inventario inicial (sección 8 — Línea B).
- Conectar las vistas del frontend con los contratos de Movimientos Internos, Traspasos de Responsabilidad, Bajas, Bodega y Entregas para las pruebas integrales del piloto (sección 9).
