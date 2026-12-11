# 16. Entregable 29 — lote de hojas de vida PDF por aula

Contrato Backend para Frontend, 06/11/2026. Reutiliza el contrato 15 y el área B1:AE41 de «Hoja de vida equipos». Salida elegida: un PDF por equipo elegible, sin ZIP. La aprobación institucional de esa elección frente a RF-083 continúa pendiente: el origen Excel no se declara conforme por entregar PDF.

## Solicitud compatible

POST /api/v1/documentos/generaciones, Bearer JWT, HTTP 202:

```json
{"tipo":"HOJA_VIDA","solicitud":{"aulaId":"11111111-1111-4111-8111-111111111111","claveIdempotencia":"hv-aula-20261106-01"}}
```

Para un documento individual se conserva solicitud.elementoId y claveIdempotencia. Para el lote se usa solicitud.aulaId. No se admiten ambos identificadores ni actor, filtros arbitrarios o datos técnicos enviados por el cliente. La variante de aula no lleva plantillaId; las variantes versionadas con plantillaId siguen su recorrido anterior. HOJA_VIDA_AULA es la identidad interna del adaptador, no el tipo que debe enviar Frontend.

Requiere identidad, permiso DOCUMENTO_HOJA_VIDA_GENERAR y ámbito del aula, o administración global. Un aula inexistente devuelve 404; fuera de ámbito/permiso, 403; estructura inválida, 400; clave reutilizada para otra aula, 409. La misma clave por actor/aula recupera el lote y su captura original. Para una captura nueva se necesita otra clave.

## Captura y publicación

HojasVidaService.capturarAulaDocumental lee en RepeatableRead el aula vigente y sus elementos VIGENTE sin fin de vigencia, ubicación/responsabilidad, técnicos, fotografía y mantenimientos. Reutiliza la evaluación individual de placa, responsable confirmado y condición reparable, y la mezcla de datos técnicos vigentes del contrato 15.

RF-032: antes de publicar trabajos se cuentan las placas normalizadas de los elementos vigentes en toda la base para las placas seleccionadas. Un elemento del aula cuya placa esté repetida queda excluido con PLACA_DUPLICADA; se indican los elementos afectados dentro del aula, sin revelar identidades de otras aulas. No se produce PDF para esos elementos. También se conservan las demás causas de no elegibilidad.

La selección queda congelada y ordenada por ID. Se copia una sola vez cada foto distinta a memoria y sus bytes quedan incluidos en cada captura individual; la ausencia de fotografía no excluye. Los binarios fuente son los archivos inmutables asociados del aplicativo. El origen no se recalcula durante un reintento ni se leen de nuevo datos técnicos/mantenimientos del equipo para renderizar.

Límites explícitos: máximo 100 elementos vigentes seleccionados por aula (se lee uno adicional para detectar exceso); 16 MiB por captura individual y 32 MiB por lote. Si se exceden, 400 antes de publicar, sin selección truncada ni lote parcial. Los parámetros de Jobs contienen solo aulaId o elementoId/loteId: las capturas se guardan en GeneracionDocumento, fuera del límite de 64 KiB de Jobs.parametros.

Una transacción publica Trabajo HOJAS_VIDA_AULA_GENERAR y su GeneracionDocumento HOJA_VIDA_AULA, selección/exclusiones y trabajos HOJA_VIDA_GENERAR con sus capturas completas. El worker nunca ve hijos sin instantánea. Cada hijo tiene identidad estable loteId/elementoId; la selección del padre y filtros del hijo conservan ambos IDs. Se usan los triggers de inmutabilidad y FK a Trabajo/Archivo existentes; el vínculo padre-hijo es lógico, mediante IDs en captura/filtros/parámetros protegidos, sin una columna FK nueva al padre.

Sin elegibles (incluido un aula vacía) se devuelve 202 con totales cero y exclusiones correspondientes. El coordinador termina COMPLETADO, sin PDFs ni error; no se inventa un documento vacío.

## Consulta y entrega

GET /api/v1/documentos/generaciones/:loteId devuelve:

```json
{
  "id":"<loteId>",
  "estado":"COMPLETADO",
  "estadoResultado":"COMPLETO",
  "progreso":100,
  "totales":{"elegibles":2,"excluidos":1,"generados":2,"fallidos":0},
  "excluidos":[{"elementoId":"<id>","placa":null,"motivos":["SIN_PLACA"]}],
  "metadatos":{"actorId":"<actor>","aulaId":"<aula>","capturadaEn":"<ISO>","plantilla":{"version":"GL-PR-002-FR-007-pdf-r2"}},
  "resultados":[{"id":"<trabajoHijo>","elementoId":"<equipo>","placa":"<placa>","estado":"COMPLETADO","errorCodigo":null,"descarga":"/api/v1/documentos/generaciones/<trabajoHijo>/descarga"}]
}
```

resultados contiene todos los elegibles, cada uno con su estado y descarga solo cuando está completado y asociado. Los hijos se consultan por la misma ruta documental usando su ID; sus metadatos incluyen loteId y elementoId. La descarga devuelve el PDF individual mediante GET /api/v1/documentos/generaciones/:hijoId/descarga. Intentar descargar el padre devuelve 409 LOTE_DESCARGAR_RESULTADOS_INDIVIDUALES, después de autorizar. No hay archivo único del lote ni ZIP.

La consulta del lote exige propietario, permiso y ámbito actual del aula. Consulta/descarga del hijo conserva además la validación actual del elemento y el ámbito congelado en su captura. Las rutas genéricas de trabajos comprueban también permiso/ámbito para estos tipos; Storage reconoce el resultado individual conforme al contrato 15. El listado genérico de trabajos sigue ofreciendo solo metadatos propios, sin capturas. No se exponen binarios o instantáneas en la consulta.

progreso = (generados + fallidos terminales) / elegibles. Un hijo en reintento PENDIENTE/PROCESANDO no cuenta como fallido terminal. Sin elegibles, progreso 100. estado sigue los estados existentes de Jobs; estadoResultado distingue EN_CURSO, COMPLETO e INCOMPLETO. Resultados válidos pueden descargarse aunque el padre continúe o quede incompleto.

## Procesamiento, fallos y recuperación

Los hijos usan exactamente el renderer PDF, lease, Jobs, Storage, reserva recuperable, compensación y auditoría de la generación individual. Se conservan fotografía propia, técnicos vigentes congelados y todos los mantenimientos; la tabla crece hacia abajo y continúa en otras páginas.

El coordinador espera asincrónicamente los estados de sus hijos y persiste sus contadores bajo lease. JobsWorker permite como máximo un coordinador por proceso, dejando una de sus dos plazas para documentos: dos lotes no ocupan ambas plazas esperando hijos. No se ejecuta renderizado masivo dentro de la petición HTTP.

Un hijo reintenta conforme a sus maxIntentos. Al agotarlos, Jobs registra FALLIDO y errorCodigo; el padre conserva los completados y termina FALLIDO con LOTE_HOJA_VIDA_INCOMPLETO después de sus intentos. estadoResultado es INCOMPLETO cuando los hijos terminaron y alguno falló/canceló, incluso mientras el padre termina sus intentos. Un registro de hijo ausente o COMPLETADO sin archivo provoca LOTE_RESULTADOS_INCONSISTENTES, sin espera indefinida. No se borra ningún archivo asociado a un resultado válido.

Reintentar el padre no crea hijos ni cambia la selección. Un reinicio retoma Jobs por sus leases y las capturas existentes. Un hijo con archivo ya asociado reutiliza su resultado según el recorrido individual. No se ofrece cancelación genérica del padre; la cancelación existente de un hijo pendiente se contabiliza como fallo terminal del lote. Una nueva clave solicita otro lote, no reescribe el anterior.

## Verificación y aceptación

Ejecutados:

```text
npm run build
node scripts/verify-hoja-vida-pdf.cjs --lote
npm run lint
npx tsc --noEmit --incremental false --project tsconfig.json
```

Correctos: dos equipos elegibles, un excluido sin placa, dos excluidos por placa repetida; falta de foto; PDF real por cada equipo con sus 22 mantenimientos; captura estable ante cambio posterior; misma solicitud/padre reintentado sin duplicar trabajos ni archivos; renderer realmente fallido por imagen inválida y conservación del otro resultado; vacío; consulta/descarga fuera de ámbito/propietario; rechazo de ambos IDs; plaza reservada de scheduler.

El renderer y sus hilos son reales. Servicios de captura/actualización/generación son reales, con Prisma/Storage/lease y agotamiento de intentos simulados; no equivale a una aceptación PostgreSQL. pypdf reabrió los dos PDF del lote y verificó placa y los 22 mantenimientos (cuatro páginas por documento de control). Artefactos ignorados por Git: .temp/hv-pdf-qa/lote-LOTE-01.pdf, lote-LOTE-02.pdf y lote-resultado.json.

No se dispone de TEST_DATABASE_URL y TEST_DATABASE_CONFIRMED=true. El escenario persistente preparado y no ejecutado se lanza desde backend:

```powershell
$env:TEST_DATABASE_URL = '<URL exclusiva con nombre test/prueba y distinta de DATABASE_URL>'
$env:TEST_DATABASE_CONFIRMED = 'true'
npm run verify:hojas-vida-aula-db
```

Rechaza entorno no confirmado antes de abrir conexiones. Usa la infraestructura HTTP/AppModule, Jobs, worker, PostgreSQL y almacenamiento reales del smoke documental, JWT sustituido; crea y elimina exclusivamente esquema/almacenamiento temporales. Comprueba lote real, repetición de clave, PDFs hijos, filtros de vínculo, ámbito/permiso y propietario, incluidas rutas genéricas. Para aceptación integral el equipo debe añadir/verificar en su entorno placas duplicadas entre aulas, fuente excluida por cada causa, aula sin elegibles, movimiento/revocación posterior, fallos reales de escritura/auditoría/commit, reinicio con resultados asociados, ejecución simultánea de varios lotes y Cosmos/JWKS oficial. Los fallos y duplicados ya comprobados con simulación no se atribuyen a PostgreSQL real.

## Archivos y métricas

Nuevos: backend/src/modules/activos/hojas-vida/lotes-hojas-vida.service.ts y este contrato. Modificados: HojasVidaService (captura por aula), activos.module.ts (composición), GeneracionesHojaVidaService (metadato loteId), DocumentosService (dispatch compatible), JobsWorker (plaza para hijos), JobsService (cancelación del padre), JobsController (ámbito de consulta genérica), scripts/verify-hoja-vida-pdf.cjs y verify-document-generation.cjs, package.json, Plan 02, contrato 15, CHANGELOG, trazabilidad y continuidad. Sin cambios de Frontend, renderer, formato o esquema; no se agregaron migraciones ni se tocó la base operativa.

Base: 29/32 implementados (90,63 %) y 9/32 aceptación suficiente (28,13 %). Final: **30/32 implementados (93,75 %), dos parciales (09,32), ninguno no implementado**. Aceptación: **9/32 suficientes (28,13 %), 22 parciales y uno pendiente**. El 29 tiene implementación completa/evidencia parcial; no se aumenta aceptación por simulación, PDF real o compilación. RF-083 permanece separado y sin aprobación institucional.
