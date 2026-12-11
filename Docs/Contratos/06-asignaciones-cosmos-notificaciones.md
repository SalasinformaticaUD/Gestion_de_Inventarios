# Asignaciones de Cosmos para notificaciones de movimientos

Inventarios no almacena usuarios ni sus asignaciones. Para calcular los destinatarios de un movimiento consulta a Cosmos mediante la URL configurada en `COSMOS_ASSIGNMENTS_URL`.

## Consulta

Inventarios realiza un `POST` al endpoint configurado con el siguiente cuerpo:

```json
{
  "aulas": ["uuid-aula-origen", "uuid-aula-destino"],
  "bodegas": []
}
```

Cosmos debe responder con los identificadores de usuario que están asignados a cualquiera de los ámbitos solicitados:

```json
{
  "usuarios": ["usuario-cosmos-origen", "usuario-cosmos-destino"]
}
```

Si Cosmos protege este endpoint, `COSMOS_ASSIGNMENTS_TOKEN` se envía como `Authorization: Bearer <token>`. El token es un secreto de despliegue y no se registra ni se incluye en el repositorio.

## Destinatarios y eventos

Para cada movimiento, Inventarios deduplica y notifica de forma individual al actor y a todos los usuarios devueltos por Cosmos para las aulas de origen y destino:

- Creación: `MOVIMIENTO_CREADO`.
- Confirmación de un detalle: `MOVIMIENTO_CONFIRMADO`.
- Reporte de novedad: `NOVEDAD_TRASLADO`.
- Resolución de novedad: `NOVEDAD_RESUELTA`, usando el origen y la ubicación final.

Cada destinatario recibe una clave de evento propia, por lo que una reejecución del mismo evento no genera un duplicado para ese usuario.

La consulta y el envío ocurren después de confirmar la transacción de inventario. Si Cosmos o el canal de notificaciones no está disponible, la operación de inventario ya confirmada no se revierte; se registra una advertencia y el evento puede reenviarse con la misma clave idempotente.
