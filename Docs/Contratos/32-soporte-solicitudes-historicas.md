# 32 — Revisión de soporte y fecha efectiva de solicitudes históricas

Fecha de publicación: 13/11/2026. Complementa los contratos 28 y 30 para las solicitudes incorporadas como staging de Núcleo.

## API

- `PATCH /api/v1/solicitudes-historicas/traspasos/:id/soporte` vincula un archivo propio de tipo `TRASPASO`.
- `PATCH /api/v1/solicitudes-historicas/bajas/:id/soporte` vincula un archivo propio de tipo `BAJA` y permite un `conceptoTecnicoId` adicional de tipo `EVIDENCIA`.
- Se cargan los archivos con `POST /api/v1/archivos`. Ambas rutas exigen administrador global autenticado, solicitud propia de la fuente correspondiente y estado `PREPROCESADA`.

Ejemplo de cuerpo con identificador ficticio:

```json
{
  "soporteId": "11111111-1111-4111-8111-111111111111",
  "fechaEfectiva": "2026-07-20T09:00:00-05:00",
  "justificacion": "Fecha y firmas cotejadas contra el documento de soporte",
  "confirmarRevisionDocumental": true
}
```

El operador confirma haber cotejado el soporte y la fecha. Para traspaso debe revisar el documento firmado. Para baja debe revisar entrega y visto bueno, y puede aportar por separado el concepto técnico. La confirmación es humana. El sistema verifica autoría, tipo, acceso e integridad del archivo mediante Storage. Rechaza una copia con la misma huella del original o el mismo contenido para el soporte y el concepto. La fecha requiere hora, zona explícita, calendario válido y un instante que no sea futuro. Se guarda en UTC. La fecha de la solicitud original conserva su propio significado y se devuelve en un campo separado.

El PATCH registra el conjunto completo de la revisión. Omitir `conceptoTecnicoId` en baja deja pendiente ese documento. Repetir un conjunto equivalente conserva el registro y su fecha de confirmación. Al corregirlo se guarda la nueva revisión y se auditan los valores previos y nuevos. El actor procede de la sesión. Los archivos de la revisión vigente quedan protegidos por claves foráneas; la auditoría registra los identificadores y las huellas de los archivos sustituidos.

`GET .../:id/preparacion` añade `fechaSolicitudOriginal` y `revisionSoporte`, con identificadores, metadatos de los archivos, fecha efectiva, justificación y autor. Tras confirmar, retira los faltantes documentales satisfechos. Si baja carece de concepto, ese faltante sigue visible. `operacionAplicada` y `aplicacionPermitida` permanecen en `false`. Los diagnósticos de bienes y responsables siguen visibles. La revisión documental no cambia vínculos de filas, vigencia ni responsabilidad.

## Persistencia y comprobaciones

La migración `20261113070000_revision_soporte_solicitud_historica` añade una revisión por solicitud y claves foráneas al original de la solicitud por medio de Importación y a los archivos aportados. Las solicitudes anteriores conservan sus faltantes hasta que se confirme una revisión. La confirmación bloquea la solicitud, revalida los archivos y guarda revisión y auditoría en la misma transacción.

- `npm run verify:solicitudes-soporte` pasó 29 casos HTTP en tres suites. Son 11 casos nuevos y 18 de regresión. Los archivos, la persistencia y la verificación criptográfica se sustituyen en estas pruebas. Cubren autoría y ámbito, fecha, tipo, original duplicado, reintento, concepto técnico separado y pérdida del archivo entre lectura y escritura.
- Pasaron tipos, lint, compilación, `prisma generate` y `prisma validate`.
- `npm run verify:solicitudes-soporte-db` requiere PostgreSQL de pruebas exclusivo y confirmado. Quedaron preparados dos casos con Storage temporal real para concurrencia, protección por FK y rollback si falla la auditoría. El runner se detuvo antes de conectar por falta de configuración. Esta ronda no aplicó la migración.

El criterio de revisión documental del 32 pasa de pendiente a implementado con evidencia simulada. La aplicación retrospectiva y la incorporación de verificaciones históricas siguen pendientes. La matriz mantiene 30/32 implementados y 9/32 con aceptación suficiente.
