# 13. Procesos fuera de HTTP y arranque limpio

Segunda tanda de sección 10, Plan 04. Se conserva la primera tanda de servicios comunes, guards y ámbitos. No se cierran respaldo/restauración, seguridad de archivos ni recuperación general: son las casillas siguientes.

## Contratos HTTP actualizados

Todas las rutas siguientes conservan prefijo `/api/v1`, JWT, permisos y ámbitos de su módulo.

| Ruta | Respuesta y ejecución |
| --- | --- |
| POST /conciliacion/inventarios/:inventarioId | 202 con id, estado, progreso y consulta. Encola INVENTARIO_CONCILIAR; no recorre elementos en HTTP. Administración global. Body admite claveIdempotencia opcional de hasta 128 caracteres para una nueva ejecución explícita; sin clave recupera la ejecución inicial del usuario/inventario. |
| POST /documentos/generaciones/lote | 202 con el trabajo padre DOCUMENTOS_SOLICITAR_LOTE. Hasta 50 solicitudes y límite común de parámetros de 64 KiB, sin renderizar ni capturar cada documento en HTTP. |
| POST /importaciones/:id/decisiones | 202 con trabajo IMPORTACION_DECIDIR_LOTE. Conserva máximo de 100 registros; aplica cada decisión en segundo plano. |
| POST /importaciones/:id/procesar y /consolidar | 202 para los trabajos persistentes existentes; se corrige el código HTTP anterior. |
| GET /trabajos/:id | Estado/progreso y resultado del trabajo propio. No expone identidad autorizante, parámetros, lease ni lista interna de elementos de conciliación. |

El lote documental se consulta por `/trabajos/:id`: resultado contiene aceptadas, rechazadas y resultados por índice con generacion.id o errorCodigo. COMPLETADO en el padre indica que terminó de solicitar los documentos; cada hijo tiene su estado y se consulta/descarga por las rutas documentales habituales. Los documentos se capturan al procesar cada solicitud del lote; la captura individual sigue siendo consistente e inmutable. No hay una instantánea común de todo el lote.

Cada solicitud documental conserva su clave idempotente. El padre se identifica por usuario y contenido del lote; las decisiones, por lote/registros/decisión. La conciliación persiste el plan y el avance bajo lease; cada cambio funcional y su cursor se confirman en la misma transacción. Reintentar no vuelve a aplicar filas ya confirmadas. Errores de negocio por índice quedan en resultado; errores de infraestructura reintentan el trabajo. Se usa identidad técnica autorizada al aceptar, sin persistir JWT. Las consultas/descargas documentales siguen validando los permisos y ámbitos actuales. La aceptación con Cosmos oficial continúa pendiente.

## Procesos y límites

- Lectura de XLSX y renderizado LAI anterior se ejecutan en worker_threads, con límite de memoria, tiempo y señal de cancelación. DOCX/XLSX versionados ya usaban hilos de renderizado; las importaciones, consolidaciones, publicación de borradores y ZIP ya usaban trabajos persistentes.
- Los workers de base de datos procesan unidades con operaciones asíncronas; los hilos separan la CPU del análisis/renderizado. No se promete un proceso servidor independiente: JobsWorker comparte el despliegue de la API.
- La previsualización LAI y la captura documental versionada consultan hasta 1.001 elementos y rechazan explícitamente un resultado superior a 1.000, sin truncar. La generación LAI anterior conserva la captura completa en segundo plano.
- Inventario manual, grupos, movimientos, traspasos, bajas y detalles de entrega se limitan a 100 entradas por comando HTTP. Importaciones masivas conservan staging/trabajos; no se ejecuta un importador de archivos en esos comandos manuales. La carga/validación acotada de un archivo y la captura individual acotada permanecen en HTTP.

## Migraciones y seed desde cero

Se agregó `20261105020000_resultado_trabajos`: columna JSONB nullable Trabajo.resultado para avances/resultados de los nuevos procesos. Es aditiva y no reescribe datos existentes.

verify-migrations.cjs resuelve el backend desde su ubicación, toma TEST_DATABASE_URL o DATABASE_URL y crea únicamente un esquema aleatorio. Aplica las 23 migraciones, compara nombres exactos y comprueba ausencia de migraciones inconclusas. Ejecuta el seed dos veces y compara los 20 códigos/descripciones, además de fechas estables; verifica que las otras 39 tablas continúan vacías. Repite migrate deploy, comprueba rollback e inmutabilidad de auditoría y elimina solo el esquema temporal. No usa migrate reset ni limpia el esquema configurado.

El seed solo sincroniza permisos técnicos. No inventa usuarios, asignaciones, aulas, productos ni plantillas aprobadas. Se hizo explícita la carga de `.env` relativa al backend para invocarlo desde otra carpeta.

Tras pasar la comprobación aislada se creó respaldo y se aplicó la migración aditiva a la base configurada. migrate status informó 23 migraciones y esquema actualizado. Esto no equivale a probar restauración del respaldo, tarea que sigue abierta.

## Comprobaciones

Desde backend:

```text
npm run verify:long-http
npm run verify:migrations
npm run lint
npx prisma validate
```

verify-long-http.cjs detiene exclusivamente el arranque automático del worker dentro de su aplicación de control: prueba HTTP 202 y ausencia de efectos antes de reclamar, luego ejecuta los manejadores reales contra PostgreSQL. Comprueba conciliación de 20 elementos, idempotencia/autor, decisiones, resultados por índice, lector XLSX real y health disponible durante los trabajos. No establece un SLA de latencia ni sustituye una prueba de volumen institucional.

Regresiones correctas: smoke documental completo (incluido renderizado LAI por hilo y lote padre), adaptadores reales HOJA_VIDA/MANTENIMIENTO/BODEGA, inventario HTTP de 117 rutas y cuatro suites PostgreSQL con ocho casos. Sin pruebas unitarias.
