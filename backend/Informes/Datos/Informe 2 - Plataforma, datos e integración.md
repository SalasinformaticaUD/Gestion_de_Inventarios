# Informe 2 — Plataforma, datos e integración


| Campo | Información |
| --- | --- |
| Fecha | 27 de octubre de 2026 |
| Responsable | Juan Esteban Cañon Solorza |
| Rol | Monitor |
| Turno | 6:00 PM - 10:00 PM|
| Frente | Plataforma, datos e integración |


## Trabajo realizado

- Se amplió el control de límites entre módulos para importaciones estáticas, exportaciones, `import()` y `require()` con rutas literales. Una prueba negativa comprueba que rechaza acceso a detalles internos de otro módulo.
- Se verificó sobre PostgreSQL temporal una operación transaccional real entre Movimientos y `ActivosApi`: creación, tránsito y confirmación con cambio de ubicación.
- Se implementó `verify:restore` para ensayar `pg_dump` y `pg_restore` en un esquema temporal. La verificación actual respalda y restaura juntos el esquema y un archivo asociado, y valida que coincida el tamaño y SHA-256 registrados.
- Antes del despliegue se creó un respaldo de `gestion_de_inventarios` en `backend/.temp/`. Se aplicaron las migraciones pendientes de Módulos paralelos, Núcleo, alertas y notificaciones. `prisma migrate status` informó 14 migraciones aplicadas y esquema actualizado.
- Se crearon `Notificacion` y `NotificacionLectura`, junto con un servicio interno para publicación idempotente, listados por destinatario o audiencia y lectura por usuario. Una prueba en PostgreSQL temporal verificó el historial y la separación de lecturas.
- Se amplió la interfaz interna de alertas con publicación idempotente, resolución y listado; su comportamiento se probó en PostgreSQL temporal.
- Se creó `Trabajo` con estados, progreso, intentos, autor, correlación, resultado y lease. `JobsService` ofrece encolado idempotente, reclamo con bloqueo, recuperación de lease vencido, progreso, reintento y cancelación pendiente. La migración `20261027080000_trabajos_persistentes` quedó aplicada en la base configurada: 15 migraciones en total.
- Se añadió `backup:platform` para respaldar PostgreSQL y los archivos referenciados en una ventana sin escrituras. Verifica tamaño y huella antes de copiar y genera un manifiesto; exige detener escrituras y configurar `BACKUP_QUIESCED=1`.
- La correlación HTTP se propaga al trabajo encolado y se genera un UUID si no existe solicitud.
- Se añadió `JobsWorker` al despliegue: ejecuta manejadores registrados, renueva el lease y limita a dos trabajos simultáneos por proceso. Una prueba con manejador ejecutado verificó progreso y finalización persistidos.

## Verificación

Compilación y lint exitosos. En la ejecución general se aprobaron 108 pruebas unitarias; la ejecución previa aprobó 25 e2e y omitió otras 20 que requieren base aislada. `verify:platform-transactions` aprobó 8 pruebas en PostgreSQL temporal, incluidas 5 de trabajos. La última ejecución de `verify:migrations` aplicó 16 migraciones desde un esquema vacío y `verify:restore` comprobó respaldo y restauración conjunta. La migración 16 fue añadida por otro frente después de aplicar 15 migraciones a la base configurada; no se volvió a desplegar en dicha base durante esta continuación.

## Pendiente

El contrato JWT y de ámbitos de Cosmos sigue sin estar disponible. Por ello no se publicaron rutas de notificaciones, trabajos, auditoría o descarga que acepten identidad del cliente. Faltan manejadores de negocio para importación y exportación, análisis de malware, plazos institucionales de retención y acuerdos entre frentes sobre índices y contratos. La restauración conjunta se ensayó en un esquema temporal; no se restauró sobre la base operativa.
