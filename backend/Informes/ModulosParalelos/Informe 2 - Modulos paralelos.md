# Informe 2 — Módulos paralelos: integración interna y calidad

Fecha: 28/10/2026
Autor: Carol Velasco
Horario: 6 pm - 10 pm

## Propósito

Continuar los próximos pasos definidos en el Informe 1 que pueden realizarse sin identidad ni ámbitos reales de Cosmos: desacoplar las operaciones de activos, integrar los eventos internos de Plataforma y ampliar la cobertura de pruebas.

## Trabajo realizado

### Integración con el Núcleo de activos

Los comandos de Movimientos internos, Traspasos de responsabilidad y Bajas consumen `ActivosApi` dentro de la misma transacción. Los cambios de ubicación, estado de traslado, responsabilidad y vigencia se delegan al Núcleo, preservando sus bloqueos, transiciones, historial y auditoría de elemento. La última consulta directa se limita a comprobar que una ubicación de destino siga vigente; su reemplazo requiere que el Núcleo publique un contrato de lectura de ubicaciones.

### Auditoría, alertas y notificaciones

Se añadió un servicio de eventos para Módulos Paralelos. Las acciones de creación y confirmación de movimientos, traspasos, bajas, aperturas, reabastecimientos, ajustes y entregas generan auditoría dentro de la transacción funcional. Una novedad de traslado crea una alerta idempotente; al resolverla se marca como resuelta. También se publica una notificación dirigida a la audiencia interna de movimientos.

La notificación se ejecuta después del cambio principal y no revierte una operación de inventario que ya fue confirmada si el servicio de notificaciones falla.

### Pruebas y verificación

- Se añadieron pruebas unitarias del servicio de eventos para auditoría, publicación de alertas y resolución de novedades.
- Se actualizaron las pruebas de integración existentes de `ActivosApi` para inyectar el nuevo colaborador de eventos.
- Compilación, lint y verificación de límites entre módulos finalizaron correctamente.
- Se aprobaron 113 pruebas en 25 suites.
- La verificación de migraciones aplicó 16 migraciones desde un esquema vacío y confirmó seed idempotente, rollback transaccional e inmutabilidad de auditoría.

## Pendiente

- Permisos reales por origen, destino, aula y bodega: requieren JWT, usuario actual y ámbitos de Cosmos.
- Notificaciones individualizadas a origen, destino y participantes: requieren la asignación de usuarios y ámbitos de Cosmos.
- Contrato de lectura de ubicaciones vigentes desde el Núcleo para eliminar la validación directa restante.
- Pruebas e2e especializadas para concurrencia y recorridos completos de movimientos, bodega, traspasos, bajas y entregas.

## Continuación — pendientes internos resueltos

Se completaron ajustes de bodega y entregas que no dependen de Cosmos. Los ajustes ahora exigen y conservan una observación separada del motivo; se añadió la migración `20261028000000_observacion_ajuste_bodega`. Las alertas de categoría devuelven una recomendación calculada sobre el total normalizado de toda la categoría: `SIN_REPOSICION` cuando el nivel es disponible y `EVALUAR_REPOSICION` para los demás niveles.

Las entregas aceptan y persisten identificación, dependencia y contacto del receptor externo, además del nombre obligatorio. También se habilitaron filtros por fechas, receptor e insumo. La regla de consumo quedó documentada: se descuenta el total normalizado y luego se reconstruyen las presentaciones cerradas y unidades sueltas; así se conserva el saldo exacto y se evita un descuento parcial si algún detalle no dispone de existencias.

Se documentaron recuperación ante fallos y revisión cruzada en `Docs/ModulosParalelos/consumo-bodega-y-recuperacion.md`. Se añadieron pruebas unitarias para exigir la observación de ajuste y para la recomendación por categoría. La verificación posterior aprobó compilación, lint, 115 pruebas en 26 suites y 17 migraciones aplicadas en un esquema vacío.
