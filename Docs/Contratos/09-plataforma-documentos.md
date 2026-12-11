# Contrato común de documentos y exportaciones

Actualización: 05/11/2026. Sección 9 del Plan 04. Estado: implementación técnica; aceptación institucional pendiente.

## Tipos y modelos

| Tipo | Permiso | Solicitud funcional | Campos de plantilla disponibles |
| --- | --- | --- | --- |
| LAI | DOCUMENTO_LAI_GENERAR | Contrato LAI: aulaId, fechaCorte con zona, claveIdempotencia, administrativos/secciones opcionales | aulaNombre, fechaCorte, administrativos.*, filas[]: numero, placa, descripcion, profesorResponsable, estadoResponsabilidad, seccion |
| HOJA_VIDA | DOCUMENTO_HOJA_VIDA_GENERAR | elementoId UUID | placa, nombre, ubicacionActual, profesorResponsable, datosTecnicos.*, mantenimientos[], fotografia, capturadaEn |
| TRASPASO | DOCUMENTO_TRASPASO_GENERAR | id UUID del traspaso | traspasoId, profesorEntrega, profesorRecibe, observacion, fechaEfectiva, elementos[]: id, nombre, placa |
| BAJA | DOCUMENTO_BAJA_GENERAR | id UUID de la baja | bajaId, motivo, observacion, elementos[]: id, nombre, placa |

Hojas de vida conserva la elegibilidad de Núcleo y captura ámbito, datos y fotografía en una transacción RepeatableRead. La fotografía procede del archivo asociado al grupo del elemento. LAI conserva fecha de corte, precedencias y advertencias de Núcleo. Traspasos y bajas usan sus servicios de dominio y mantienen el alcance administrativo global actual. La aplicación firmada de movimientos conserva su flujo funcional independiente.

## HTTP bajo /api/v1

| Método y ruta | Comportamiento |
| --- | --- |
| GET /documentos/plantillas?tipo= | Catálogo autorizado de versiones vigentes y referencia LAI integrada; incluye formato, versión, huella y aprobación |
| POST /documentos/generaciones | Respuesta 202; captura consistente y trabajo persistente |
| GET /documentos/generaciones/:id | Estado, progreso, error técnico, correlación y metadatos propios; excluye instantánea de datos y parámetros internos |
| GET /documentos/generaciones/:id/descarga | Resultado completado, adjunto privado sin caché |
| POST /documentos/generaciones/lote | Hasta 50 solicitudes independientes; 202 con trabajo padre; aceptadas, rechazadas y resultado/error por índice en GET /trabajos/:id |
| POST /documentos/paquetes | Hasta 100 generaciones completadas propias; crea trabajo ZIP consultable por las rutas comunes |

Una versión registrada se solicita así:

```json
{
  "tipo": "HOJA_VIDA",
  "plantillaId": "UUID de versión vigente",
  "claveIdempotencia": "hoja-vida-2026-001",
  "solicitud": { "elementoId": "UUID del elemento" }
}
```

LAI sin plantillaId conserva el contrato anterior `{ "tipo": "LAI", "solicitud": <SolicitudLai> }` y la referencia 306 integrada. LAI con plantillaId usa el motor común y exige también claveIdempotencia exterior. Se conservan /lai/generaciones y su formato de respuesta.

El lote recibe `{ "solicitudes": [<solicitud individual>, ...] }`. La solicitud HTTP encola DOCUMENTOS_SOLICITAR_LOTE y devuelve id/estado/progreso/consulta. El resultado por índice se obtiene de GET /trabajos/:id; completar el padre no implica que todos sus documentos hijos ya estén generados. Cada documento conserva su clave idempotente. Un rechazo no revierte documentos ya aceptados; los resultados identifican cada índice.

El paquete recibe `{ "generacionIds": ["UUID", ...], "claveIdempotencia": "paquete-001" }`. Admite salidas LAI anteriores y del motor común; excluye paquetes anidados y documentos pendientes/fallidos. Incluye manifiesto con referencias y huellas, verifica originales al leer y agrega elementos incluidos. Revalidar consulta/descarga del paquete comprueba permisos y ámbitos actuales de sus fuentes.

## Plantillas y vigencia

Administración exclusiva de identidad JWT con administración global:

- POST /documentos/administracion/plantillas: multipart archivo XLSX/DOCX, tipo, version, codigoInstitucional, vigenteDesde y vigenteHasta opcional; fechas ISO con zona. Versión única por tipo; duplicar devuelve 409 y compensa el archivo sobrante.
- GET /documentos/administracion/plantillas?tipo=: historial administrativo de versiones.
- GET /documentos/administracion/plantillas/:id/descarga: original protegido.
- POST /documentos/administracion/plantillas/:id/aprobacion: `{ "aprobada": true|false, "referencia": "Referencia de la validación funcional" }`; cambio auditado. Registrar una versión no concede aprobación.
- POST /documentos/administracion/plantillas/:id/retirar: termina la vigencia de una versión ya iniciada; no elimina originales ni invalida capturas anteriores. Una versión futura devuelve 409 en esta operación.

La selección de versión es explícita y exige vigencia al solicitar. Datos, filtros, elementos, ámbitos y metadatos de plantilla/aprobación quedan congelados en GeneracionDocumento. Triggers PostgreSQL impiden sobrescribir instantáneas o el contenido/identidad de una versión. Aprobación y fin de vigencia son cambios administrativos auditados. Las salidas de versiones sin aprobación llevan BORRADOR en el nombre. La referencia LAI integrada conserva su declaración de falta de aprobación institucional.

## Marcadores y calidad técnica

DOCX conserva el paquete original y usa `{{campo}}`, `{{objeto.campo}}`, `{{#lista}}...{{/lista}}` y `{{%fotografia}}` en un párrafo dedicado. Admite marcadores partidos en runs, tablas y encabezados mediante Docxtemplater. Los valores ausentes se dejan vacíos. No se evalúan expresiones JavaScript ni se admiten marcadores de XML crudo.

XLSX usa marcadores escalares en celdas de texto. Para repetir filas, `{{#elementos}}` y `{{/elementos}}` deben estar en la misma fila modelo, junto con sus marcadores. Se conservan estilos y dimensiones; las continuaciones ajustan combinadas posteriores, imágenes y área de impresión. Las filas a expandir con combinadas propias se rechazan explícitamente. Marcadores en fórmulas o rich text no forman parte del contrato v1. Las plantillas deben superar el control visual antes de aprobarse.

Los modelos exigen campos mínimos: LAI aulaNombre/filas; hoja de vida placa/nombre/profesorResponsable; traspaso profesorEntrega/profesorRecibe/elementos; baja motivo/elementos. Una plantilla incompatible falla antes de publicar resultado. Se comprueban estructura ZIP/OOXML, CRC, expansión máxima de 64 MiB, entradas/rutas, ausencia de contenido activo y marcadores resueltos. Las fotografías PNG/JPEG conservan proporción en una caja máxima de 240 × 180 px.

## Ejecución y conservación

- Renderizado en worker_threads con memoria acotada, cancelación por pérdida de lease y tiempo máximo de 120 segundos; no se renderiza dentro de la petición HTTP.
- Instantánea máxima de 2 MiB y 1.000 elementos por documento. Trabajos con progreso y reintentos; un resultado ya publicado se reutiliza tras recuperar el trabajo.
- Publicación bajo lease, auditoría EXPORT y reserva de archivo recuperable ante interrupción; FK Restrict conserva binarios asociados.
- Paquetes con máximo 100 documentos y 50 MiB de entradas. MAX_PACKAGE_SIZE_MB limita el ZIP final (predeterminado 50, máximo 50); MAX_FILE_SIZE_MB conserva el límite de documentos individuales.
- Las consultas/descargas de generaciones exigen autor, permiso del tipo y ámbito actual correspondiente. Los servicios comunes no leen repositorios de otros módulos de dominio.

## Comprobación reproducible

Desde backend:

```text
npm run verify:document-generation
npm run verify:document-templates
npm run verify:platform-transactions
npm run lint
npx prisma validate
```

Los verificadores documentales crean esquemas PostgreSQL aleatorios y almacenamiento temporal, aplican migraciones y limpian esos recursos. No ejecutan pruebas unitarias. El smoke integra HTTP, worker, DOCX/XLSX, modelos de dominio, archivos, permisos, instantáneas y paquetes. El JWT se sustituye por identidades de control; no acredita aceptación oficial Cosmos.

Artefactos sintéticos en .temp/documentos-qa. `scripts/verify-document-office.ps1` permite comprobar apertura normal y exportar PDF mediante Word/Excel disponibles. `scripts/render-document-control.py` produce PNG, hoja de contacto y resumen de los PDF existentes; requiere el runtime Python con pypdfium2 y Pillow. La exportación final nativa de Excel sigue pendiente en esta sesión por rechazo COM y falta de autorización de la herramienta de control.

Falta recibir los originales institucionales aprobados de hojas de vida, traspasos y bajas, validar sus marcadores y obtener la aceptación funcional. El código generador del frontend es una referencia de interfaz, no acredita por sí solo la aprobación de un formato institucional.

Actualización de procesos asíncronos y arranque limpio: [contrato 13](13-procesos-asincronos-y-arranque-limpio.md).
