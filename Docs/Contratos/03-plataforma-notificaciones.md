# Notificaciones internas — 27/10/2026

`NotificacionesService` separa el evento informativo de `AlertaCondicion`, que representa una condición vigente y accionable. Publicar requiere `eventoClave`, `tipo`, enlace interno y exactamente un destino: `destinatarioId` o `audiencia`. La clave SHA-256 del evento y destino evita duplicados incluso ante reintentos.

`NotificacionLectura` registra una fecha de lectura por notificación y usuario. Marcar como leída no modifica ni elimina el evento. Los avisos de audiencia pueden leerse independientemente por cada usuario; los directos solo por su destinatario. `listar` y `marcarLeida` reciben audiencias desde el llamador interno y **requieren que ese llamador las obtenga de Cosmos**, nunca del cliente HTTP.

La migración `20261027070000_notificaciones` crea las tablas y restricciones. Una prueba con PostgreSQL temporal verificó deduplicación, lectura individual, rechazo de usuario ajeno e historial. Los endpoints `/notificaciones` permanecen pendientes hasta que la API pueda validar token, usuario y ámbitos de Cosmos. La distribución de eventos de Movimientos, Bodega y otros frentes también queda pendiente.

`AlertasService` exporta `publicar`, `resolver` y `listar` para condiciones. Puede recibir el cliente de una transacción Prisma para mantener el cambio funcional y la alerta en una misma unidad. Una prueba con PostgreSQL temporal confirmó publicación idempotente, resolución repetible y conservación de la condición resuelta. Los controladores HTTP y la distribución por ámbitos requieren Cosmos.
