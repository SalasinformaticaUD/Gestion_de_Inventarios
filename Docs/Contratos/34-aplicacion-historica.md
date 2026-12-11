# 34 — Aplicación de solicitudes y verificaciones históricas

## Decisión funcional aprobada

El 13/11/2026 se aprobó aplicar traspasos en una sola transacción cuando el soporte, los bienes, los responsables y la fecha son compatibles con la historia. Si un bien presenta un conflicto, se conserva toda la solicitud para revisión. La baja usa la fecha respaldada cuando el bien estaba vigente y la historia permite cerrar el intervalo. Las verificaciones se incorporan con fecha y revisor originales. Solo una verificación posterior a las observaciones registradas que puedan afectar esos valores, compatible con la vigencia, actualiza condición operativa y obsolescencia. Los hechos posteriores conservan su precedencia.

## Traspasos y bajas

- POST /api/v1/solicitudes-historicas/traspasos/:id/aplicar
- POST /api/v1/solicitudes-historicas/bajas/:id/aplicar

Ambas rutas exigen administrador global autenticado y solicitud propia. Usan la revisión documental existente, que acredita el cotejo humano del soporte y fecha. Para una baja se exige el concepto técnico. Para traspaso se requieren ambos profesores, distintos y existentes. La tabla debe estar reconocida y todas las filas deben estar confirmadas y consolidadas, con un bien distinto por fila y sin errores. La preparación conserva sus diagnósticos y el comando revalida el conjunto y la integridad de los archivos.

Núcleo exporta SOLICITUDES_HISTORICAS_API. Módulos Paralelos es dueño del comando y de las operaciones de traspaso y baja. Bloquea la importación y los bienes en orden estable. Crea la operación oficial, aplica los cambios mediante ACTIVOS_API, marca la solicitud como PUBLICADA y guarda la auditoría dentro de una transacción serializable. La operación usa el mismo UUID de la solicitud. Una repetición devuelve el identificador ya aplicado. Una colisión concurrente puede requerir reintentar la petición. Los consumidores existentes de cambiarVigencia conservan su firma con un argumento opcional adicional para la fecha efectiva.

El traspaso exige que el profesor que entrega tenga la única asignación abierta inmediatamente anterior al corte y que no exista otra asignación de responsabilidad simultánea o posterior. La baja exige bien vigente, fecha estrictamente posterior al inicio registrado y ausencia de actividad simultánea o posterior que contradiga el cierre. Se consideran asignaciones, verificaciones, mantenimientos, eventos relevantes del historial y el estado actual de ubicación. Un conflicto del conjunto devuelve operacionAplicada=false, estado REQUIERE_REVISION y hallazgos por bien con fecha, procedencia y soporte. Se conserva la solicitud y puede corregirse por sus rutas de revisión antes de reintentar. Los faltantes de evidencia, bienes o responsables se notifican como conflicto con código estable. Preparación muestra el estado aplicado y el identificador oficial después de guardar.

## Verificaciones históricas

La fuente VERIFICACION_HISTORICA conserva el contrato de columnas y las validaciones del contrato 33. Al consolidar, se revalida la fila original y se inserta el evento en el historial del bien en la misma transacción que Importaciones guarda el resultado y audita la fila. El identificador de la verificación coincide con el de la fila confirmada. La consulta GET /api/v1/elementos/:id/historial muestra la procedencia, el revisor histórico y el actor autenticado por separado. La fecha de observación y la fecha de registro siguen siendo independientes.

Las observaciones posteriores o simultáneas de verificación, edición y mantenimiento preservan los estados ya registrados. Solo se proyecta condición operativa y obsolescencia cuando no hay una observación posterior o simultánea pertinente, el bien continúa vigente y su estado administrativo coincide con lo observado. Las fechas fuera de vigencia siguen en revisión. Los estados observados de ubicación, responsabilidad y vigencia quedan como datos del evento.

## Estado de verificación

Se ejecutaron tipos y los controles estáticos de arquitectura. La ejecución funcional y PostgreSQL quedan para el cierre. Esta implementación no añade migración. El entorno real requiere la migración de soportes del contrato 32 y las migraciones previas del historial. Al cierre se deben probar aplicación completa y repetida, rechazo de un bien del conjunto, soporte incompleto, colisión concurrente, rollback de auditoría, preservación de una verificación posterior y proyección de los dos estados autorizados.
