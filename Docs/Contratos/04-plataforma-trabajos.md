# Contrato interno de trabajos persistentes

`JobsService`, exportado por `PlatformModule`, permite encolar trabajos con `tipo`, `parametros`, `autorId`, `claveIdempotencia` y `maxIntentos` opcional. La clave se combina con tipo y autor mediante SHA-256. Los parámetros deben ser un objeto JSON sin campos de secretos y no superar 64 KiB.

El ejecutor futuro debe reclamar sólo tipos que conozca mediante `reclamar(tipos)`. El reclamo usa `FOR UPDATE SKIP LOCKED`, genera un token de lease de 60 segundos e incrementa los intentos. Mientras procese, debe renovar el lease, actualizar progreso y terminar mediante `completar` o `fallar`. Cada operación de estado requiere el token vigente; el intento anterior no puede finalizar un reclamo recuperado.

`JobsWorker.registrar(tipo, handler)` incorpora un manejador al proceso. El worker consulta cada segundo y admite dos trabajos activos por proceso; renueva el lease mientras ejecuta y pasa un `AbortSignal` para detener el trabajo si pierde el reclamo. Un lease vencido puede reclamarse de nuevo hasta `maxIntentos`. Los manejadores deben ser idempotentes respecto de sus efectos externos, pues el proceso anterior pudo ejecutar una acción antes de perder el lease. Sólo se permite cancelar trabajos `PENDIENTE` del autor. Los resultados se registran como `ArchivoAlmacenado`.

Desde el 03/11/2026, `GET /api/v1/trabajos` lista con `pagina` y `tamano`, `GET /api/v1/trabajos/:id` consulta estado y `POST /api/v1/trabajos/:id/cancelar` cancela pendientes. Requieren JWT y solo ven trabajos del autor, incluso para administradores. Las respuestas no contienen parámetros, clave idempotente ni lease. `GET /api/v1/trabajos/:id/descarga` exige trabajo completado propio y vuelve a comprobar el permiso vigente sobre el archivo; responde 409 si no hay resultado disponible. Con Cosmos desactivado, estas rutas responden 503.

`JobsService.conLease(trabajo, ejecutar)` abre una transacción, bloquea el trabajo y comprueba token y vencimiento antes de llamar al manejador de efectos. Se usa para staging, consolidación por fila y publicación de inventarios de profesor. No concede una garantía para servicios externos: esos futuros manejadores deben aportar su propia idempotencia. La limpieza automática de resultados permanece desactivada hasta definir retención institucional.

Verificación: `npm run verify:platform-transactions` crea un esquema PostgreSQL aislado, aplica migraciones y comprueba deduplicación, reintento, recuperación, progreso y cancelación.
