# Plataforma — avance de Semana 2

Fecha: 26/10/2026.

## Archivos

`StorageService` expone `guardar` y `leer` mediante `AlmacenamientoArchivos`. Acepta importaciones, evidencias, fotografías, traspasos, bajas, documentos y paquetes como tipos lógicos. El archivo se guarda bajo `STORAGE_ROOT/<tipo>/<uuid>.<extension>`; el nombre original nunca forma parte de la ruta. `ArchivoAlmacenado` registra autor, fecha, nombre, MIME detectado, tamaño y SHA-256. Dos contenidos iguales reciben identificadores distintos y comparten huella.

Se admiten PNG, JPEG, PDF, DOCX y XLSX cuando la firma detectada coincide con la extensión. Se rechazan rutas en nombres y archivos vacíos o mayores que `MAX_FILE_SIZE_MB`. La lectura compara tamaño y SHA-256 con los metadatos para detectar alteraciones. La carpeta local está ignorada por Git y no se sirve como contenido estático. Desde el 03/11/2026, `POST /api/v1/archivos` acepta cargas de hasta 10 MiB con tipo lógico `IMPORTACION`, `EVIDENCIA`, `FOTOGRAFIA`, `TRASPASO` o `BAJA`, y exige JWT y el permiso correspondiente. `GET /api/v1/archivos/:id` entrega el archivo como adjunto solo al administrador global o al autor que conserve el permiso de lectura de ese tipo. No se exponen rutas lógicas ni URLs físicas.

La detección de formato comprueba firma y extensión, pero no sustituye un análisis de malware ni garantiza que un documento completo sea válido. La integración con escáner de malware sigue pendiente de la infraestructura. `npm run backup:platform` crea un respaldo de PostgreSQL y de todos los archivos referenciados por `ArchivoAlmacenado`, comprueba tamaños y SHA-256 y genera un manifiesto. Requiere detener escrituras y establecer `BACKUP_QUIESCED=1`; no proporciona una instantánea consistente si se falsea esa condición. `npm run verify:restore` ensaya en un esquema temporal la restauración conjunta de base y archivos y vuelve a comparar huella y tamaño. Para una recuperación real se debe detener la API, restaurar el dump y el directorio `storage` del mismo respaldo y verificar cada entrada del manifiesto antes de reabrir escrituras.

Retención provisional: no se eliminan automáticamente originales, fotografías, firmas, evidencias ni documentos generados. Se preservan los respaldos fuera del directorio de servicio según la política institucional que se acuerde con los responsables de datos. Aún falta fijar plazos y proceso de eliminación autorizada; por ello la tarea de retención sigue abierta.

Los endpoints de Núcleo registran `referenciaAlmacenamiento` y comprueban que corresponda a un archivo del tipo esperado. En la vista de detalle, el frontend ahora carga la evidencia mediante `/archivos` y usa el ID devuelto para asociarla al elemento. La política actual de descarga es deliberadamente limitada al autor o al administrador; compartir archivos con otros perfiles requiere reglas de ámbito por recurso. La validación de malware sigue pendiente.

## Auditoría y correlación

`AuditService.registrar` guarda actor, acción estándar, entidad, identificador, fuente, valores anterior/nuevo y correlación. Recibe opcionalmente el cliente de una transacción Prisma para registrar el evento junto con el cambio funcional. Sanitiza claves de secretos, tokens y binarios; los eventos no admiten `UPDATE` ni `DELETE` por trigger de PostgreSQL.

Cada solicitud recibe `x-correlation-id`. El middleware registra método, patrón de ruta, estado, duración, módulo e ID técnico del usuario JWT cuando está disponible; el filtro registra el error de forma estructurada sin parámetros de URL, cuerpo, tokens ni stack. `GET /api/v1/auditoria` exige permiso de consulta y alcance administrativo global cuando Cosmos está activo.

## Operación

Las migraciones `20261026030000_archivos_almacenados` y `20261026040000_auditoria_inmutable` se aplicaron a PostgreSQL. Los fallos de dependencia pueden detectarse en `/api/v1/health`. Los trabajos agotados o fallidos definitivamente publican una alerta persistente `TRABAJO_FALLIDO`; una caída de PostgreSQL necesita vigilancia externa porque impide registrar la alerta en esa misma base.
