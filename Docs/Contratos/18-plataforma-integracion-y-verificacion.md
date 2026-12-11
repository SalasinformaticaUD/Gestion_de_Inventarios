# Plataforma: integración y verificación enfocada

Fecha: 09/11/2026. Complementa contratos 08, 09, 12, 13 y 14; no cambia rutas ni respuestas.

## Consumo por Frontend y módulos

Todas las rutas funcionales usan `/api/v1`, Bearer Cosmos y autorización del recurso. El actor proviene de la sesión. Un 202 entrega un trabajo, no un resultado terminado. Conservar su UUID y consultar hasta estado terminal; descargar solo si existe resultado completado. Mostrar el código de error y la correlación devueltos.

1. Cargar multipart en `POST /archivos` con archivo y tipo IMPORTACION.
2. Crear `POST /importaciones` con archivoId, fuente y opciones explícitas del adaptador (contrato 08).
3. Solicitar `POST /importaciones/:id/procesar`; consultar el trabajo recibido en `GET /trabajos/:id`.
4. Revisar `GET /importaciones/:id/registros`. Confirmar únicamente LISTA mediante la decisión individual o el lote de decisiones; consultar su trabajo cuando devuelve 202.
5. Solicitar consolidación mediante `POST /importaciones/:id/consolidar`. Revisar resultados por fila: un fallo no deshace las demás filas confirmadas.
6. Para documentos, consultar `GET /documentos/plantillas?tipo=`, enviar `POST /documentos/generaciones` con el contrato del tipo y consultar `GET /documentos/generaciones/:id`. Descargar por su subruta `/descarga`.
7. El lote común `/documentos/generaciones/lote` termina de solicitar hijos; su finalización no implica que estén renderizados. El lote específico de hojas de vida por aula tiene sus propias reglas en contrato 16.
8. `POST /documentos/paquetes` agrupa documentos propios completados según contrato 09. Cola propia: `GET /trabajos`; descarga genérica: `GET /trabajos/:id/descarga`.

Ejemplo individual: `{"tipo":"HOJA_VIDA","solicitud":{"elementoId":"11111111-1111-4111-8111-111111111111","claveIdempotencia":"solicitud-1"}}`. Los tipos con plantilla registrada utilizan plantillaId y el cuerpo del contrato 09. Conservar claves al reintentar; generar una nueva solicitud para capturar cambios posteriores.

## Precedencia de fuentes existentes

| Fuente | Regla de consolidación y reejecución |
| --- | --- |
| INVENTARIO_PROFESOR | Incorpora filas a borrador; publicación completa explícita crea versión oficial. No edita versiones anteriores ni concilia responsabilidad automáticamente. |
| HOJA_VIDA v1 | Alta de expediente de elemento vigente con identidad exacta, sin expediente ni datos técnicos anteriores. Existentes se clasifican duplicados/conflictos; no se reemplazan. |
| MANTENIMIENTO v1 | Incorpora antecedentes identificados exactamente; conserva fecha y procedencia. No transmite transición operativa histórica. Registro consolidado evita repetir el efecto. |
| INVENTARIO_BODEGA v1 | Alta en categoría existente con saldo inicial y kardex en la misma transacción; insumo existente queda en conflicto. No reabastece automáticamente. |
| HOJA_VIDA_HISTORICA v1 | Completa campos históricos ausentes; vacíos no borran. Diferencias con base o corrección explícita vigente requieren revisión. Contrato 17. |

Los adaptadores revalidan condiciones al consolidar. Las correcciones técnicas explícitas del aplicativo tienen prioridad por campo sobre la base histórica. Documentos emitidos conservan su captura. No se extrapolan estas reglas a LAI/verificaciones, traspasos/bajas históricos o ubicación pendiente: sus contratos siguen abiertos.

## Métricas y alertas técnicas

`http_request` mide duración por método/ruta normalizada/statusCode: permite observar consultas críticas sin registrar filtros ni cuerpo. `job_finished` mide cada intento con tipo, categoría IMPORTACION/EXPORTACION/OTRO, duración, correlación y leasePerdido. No equivale a latencia total de cola ni a un p95 institucional. Agrupar por ruta/tipo y resultado al analizar; no sumar intentos como documentos distintos.

Jobs ya publica TRABAJO_FALLIDO al agotar intentos, incluidos leases vencidos. Fallos de reclamación producen `job_poll_failed` con código fijo. `/health` registra `dependency_unavailable` y `dependency_recovered` al cambiar la disponibilidad observada de PostgreSQL. Si PostgreSQL está caído, el aviso se emite por logs: no puede persistirse en esa misma base. Estos eventos requieren que operación recoja logs y son observación bajo petición/polling; no constituyen monitoreo externo ni cubren proveedor de archivos/Cosmos. Destinatarios y avisos funcionales siguen pendientes.

## Verificación breve y límites

Desde backend: `npm run build` y `node scripts/verify-platform-focused.cjs`; después `npm run lint`. No ejecuta PostgreSQL ni suites extensas. Resultado 09/11: 10.000 filas totales sin encabezado, tres columnas, lector/hilo reales, 729 ms frente a 300.000 ms. No acredita staging/consolidación de 10.000 registros ni otros libros. Worker real con persistencia simulada: fallo, progreso, nueva instancia y finalización. Health con dependencia simulada: caída y recuperación.

Idempotencia, lease y fallos parciales persistentes cuentan con evidencia histórica del Informe 4; esta ronda no la reejecuta. Para nueva aceptación usar únicamente TEST_DATABASE_URL exclusiva confirmada y TEST_DATABASE_CONFIRMED=true, con migraciones y almacenamiento aislados. Los scripts antiguos pueden usar DATABASE_URL: revisar su guard antes de ejecutarlos. Permanecen pendientes reinicio abrupto real, concurrencia y efectos parciales con PostgreSQL/Storage/worker reales.
