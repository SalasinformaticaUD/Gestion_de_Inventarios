# Informe 3 — Módulos paralelos

Fecha: 31/10/2026
Encargado: Kaleth Molina Diaz
Turno: 6 am - 12 m

## Propósito

Fortalecer la integración de Módulos Paralelos con Cosmos y con el Núcleo de activos, evitando accesos directos a datos de otros módulos y preparando los flujos para pruebas de extremo a extremo.

## Trabajo realizado

### Control de acceso con Cosmos

Se incorporó la autenticación mediante JWT firmado y la validación de ámbitos entregados por Cosmos. Cuando se habilita `COSMOS_AUTH_REQUIRED`, la API valida la firma, emisor, audiencia y sujeto del token mediante JWKS remoto.

En Movimientos Internos se valida que el actor de la solicitud sea el usuario autenticado y que tenga ámbito para las aulas que intervienen en la operación: todos los orígenes y el destino al crear, el destino al confirmar y el origen más la ubicación final al resolver una novedad. Bodega y Entregas aplican la misma validación de actor, permiso y ámbito para cada bodega.

Los permisos se separaron según la acción: consultar, iniciar movimiento, confirmar, resolver, ingresar a bodega, ajustar y entregar. En desarrollo y pruebas locales el control permanece desactivado hasta contar con la configuración oficial de Cosmos.

### Notificaciones individualizadas

Las notificaciones de Movimientos Internos dejaron de ser generales. Inventarios consulta a Cosmos los usuarios asignados a las aulas de origen y destino y envía una notificación individual al actor y a cada participante encontrado, evitando duplicados cuando una persona tiene varias asignaciones.

Se cubren los eventos de creación, confirmación, novedad y resolución. Cada notificación usa una clave idempotente por usuario, por lo que los reintentos no crean mensajes repetidos. La consulta a Cosmos y el envío se hacen después de confirmar la transacción; una falla temporal en Cosmos o en el canal de notificaciones no revierte el movimiento registrado.

La integración se configura con `COSMOS_ASSIGNMENTS_URL` y, cuando corresponde, `COSMOS_ASSIGNMENTS_TOKEN`. Cosmos conserva la responsabilidad sobre usuarios, ámbitos y asignaciones; Inventarios no replica esa información.

### Contrato de lectura de ubicaciones

El Núcleo de activos ahora expone el contrato `ActivosApi.ubicacionVigente(id, tx?)`. Este contrato devuelve únicamente el identificador y nombre de una ubicación cuando existe y continúa vigente, o `null` si no está disponible.

Movimientos Internos utiliza este contrato al validar el destino de un traslado y la ubicación final de una novedad. Con ello se eliminó la última consulta directa de Módulos Paralelos a la tabla de ubicaciones del Núcleo y se preserva la misma transacción funcional durante la validación.

## Documentación técnica

- `Docs/Contratos/05-autenticacion-cosmos.md`: claims JWT, permisos y ámbitos de Cosmos.
- `Docs/Contratos/06-asignaciones-cosmos-notificaciones.md`: consulta de asignaciones y destinatarios de notificaciones.
- `Docs/Contratos/07-lectura-ubicaciones-nucleo.md`: contrato público de lectura de ubicaciones vigentes.

## Pruebas y verificación

- Se añadieron pruebas para autorización por actor y ámbitos de Cosmos.
- Se verificó que las notificaciones consultan origen y destino, deduplican destinatarios y notifican individualmente.
- Se añadió una prueba para la consulta pública de ubicaciones vigentes del Núcleo.
- Compilación, lint y límites entre módulos finalizaron correctamente.
- Se aprobaron 120 pruebas en 27 suites.
- La verificación de migraciones confirmó 17 migraciones aplicadas desde un esquema vacío, seed idempotente, rollback transaccional e inmutabilidad de auditoría.

## Próximos pasos

- Crear pruebas e2e para el recorrido completo de Movimientos Internos: varios orígenes, confirmación parcial, novedad, resolución y reintentos.
- Crear pruebas e2e de Bodega: apertura, ingreso, ajuste, entrega parcial, saldo insuficiente y concurrencia.
- Ejecutar las pruebas de permisos con usuarios, JWT y ámbitos oficiales de Cosmos cuando estén disponibles.
