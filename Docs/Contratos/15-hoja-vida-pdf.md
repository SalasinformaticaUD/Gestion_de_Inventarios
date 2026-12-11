# 15. Entregable 28 — hoja de vida individual PDF

## Referencia y decisiones

Entrada recibida: Hojas_Vida_Salas_Informatica.pdf, una página PDF horizontal de 792 × 612 pt, sin AcroForm. Original conservado en backend/src/modules/activos/hojas-vida/plantillas/referencia-original.pdf con procedencia.json y SHA-256 9855094617b87057a383f21e937e7c76a256ba75b8094b44c83a01139ff44357.

Encabezado fijo: logos, macroproceso, proceso, código GL-PR-002-FR-007, versión 01 y fecha del formato. Se reutiliza únicamente el recorte estático de ese encabezado; el PDF se construye desde una página vacía, de modo que no quedan textos o fotografías del ejemplo debajo de máscaras blancas. Se conserva tamaño, marco, tres secciones, tabla, leyenda de mantenimiento, grises y tipografía de tamaño comparable. Se reconstruyen los trazos/tablas y se agregan continuaciones; no se afirma equivalencia píxel a píxel ni aprobación institucional del generador. Los archivos se nombran BORRADOR.

Variables: previsualización aporta placa, nombre, ubicación y responsable actuales, junto con tipo/fecha/descripción/responsable/resultado histórico de cada mantenimiento. datosTecnicos se muestra íntegro en especificaciones y alimenta marca, modelo/referencia, serie, dependencia, proveedor, código interno, adquisición, factura/remisión, valor, garantía, vida útil, frecuencia, potencia, país, uso, manual y accesorios con sus claves explícitas. Sin fuente, vacío, incluidos empresa contratada y garantía de mantenimiento: el modelo actual no las representa. No se traducen PREVENTIVO/CORRECTIVO a códigos interno/externo sin fuente institucional. Acordar claves/catálogos y esa correspondencia con responsables; no bloquea la generación independiente. Caracteres fuera de Latin-1 se representan reversiblemente como escapes Unicode; no se eliminan de la instantánea.

Foto: último archivo del grupo asociado, capturado para un elemento dentro del ámbito autorizado; PNG/JPEG a escala proporcional y centrado. Sin archivo disponible no se imprime fotografía del ejemplo. El renderizador acepta una captura individual y puede reutilizarse posteriormente en el entregable 29, que no se implementa aquí.

## Recorrido

Se reutilizan las rutas existentes:

- POST /api/v1/documentos/generaciones → 202.
- GET /api/v1/documentos/generaciones/:id → estado/progreso/metadatos.
- GET /api/v1/documentos/generaciones/:id/descarga → PDF, 409 mientras no esté completado.

La pantalla puede cargar el expediente vigente mediante `GET /api/v1/hojas-vida/elementos/:elementoId`. La respuesta conserva `evaluacion` y `documento` y añade de forma compatible `elementoId` y `datosTecnicos`, ya combinados por la regla de precedencia vigente. Esos valores son la base editable; `PATCH /api/v1/elementos/:id` recibe únicamente las claves modificadas dentro de `atributosTecnicos`.

```json
{"tipo":"HOJA_VIDA","solicitud":{"elementoId":"11111111-1111-4111-8111-111111111111","claveIdempotencia":"hv-elemento-primera"}}
```

Bearer JWT requerido por el controlador. Permiso DOCUMENTO_HOJA_VIDA_GENERAR (o administrador) y ámbito del elemento. No se acepta actor del cuerpo. Las versiones DOCX/XLSX registradas con plantillaId conservan su recorrido anterior. GET /documentos/plantillas incluye la referencia PDF sin instalar muestras como versiones aprobadas.

HojasVidaService.capturarDocumental obtiene elegibilidad, técnico, ubicación/responsabilidad y mantenimientos en RepeatableRead. La fotografía de almacenamiento es inmutable y sus bytes se congelan en la instantánea. Se crea atómicamente Trabajo HOJA_VIDA_GENERAR y GeneracionDocumento HOJA_VIDA, con instantánea, filtros, IDs, ámbitos y versión/huellas de referencia. No se requieren nuevas migraciones: se reutiliza la instantánea protegida por trigger existente. Tope técnico de instantánea: 16 MiB, rechazo explícito.

La misma clave/actor recupera el trabajo; usar la clave para otro elemento produce 409. Worker_threads genera PDF desde la captura. Si la referencia/encabezado cambian, el trabajo falla explícitamente en lugar de usar otra versión. Conservar assets de versiones anteriores al desplegar actualizaciones si quedan trabajos pendientes. Los tiempos de captura/generación, actor, elemento y plantilla quedan registrados. EXPORT se audita al asociar el resultado.

guardarArchivoAsociado aplica la reserva recuperable y compensación compartidas; la asociación y auditoría se confirman bajo lease. Jobs marca completado después del resultado almacenado/asociado. Un reintento reutiliza el resultado confirmado. Consultar/descargar exige propietario, permiso y ámbito actual, incluida ubicación actual del elemento; la descarga genérica de Storage también reconoce HOJA_VIDA_GENERAR. Los binarios y campos técnicos no se exponen en la respuesta de estado.

## Comprobación realizada y pendiente

```text
npm run verify:hoja-vida-pdf
npm run lint
npx tsc --noEmit --incremental false --project tsconfig.json
```

Compilación, tipos y lint correctos. verify:hoja-vida-pdf no abre PostgreSQL: servicio de hojas de vida/reglas y renderer reales, orquestación Jobs/Prisma/Storage simulada. Prueba permiso/ámbito/no elegible, identidad/propiedad, consulta/descarga pendiente, idempotencia, compensación tras fallo de asociación y reintento sin duplicado. Se generaron/reabrieron PDF con foto 2:1, sin foto, y 22 mantenimientos (uno extenso): 1/1/4 páginas. PDFium renderizó todas las páginas y se inspeccionó contacto; pypdf verificó ausencia de los datos personales/placa de ejemplo y presencia de registros finales. Esto acredita apertura con PDFium/pdf-lib, no impresión o aceptación en Adobe/institucional.

Artefactos: backend/.temp/hv-pdf-qa/{con-foto,sin-foto,muchos-mantenimientos}.pdf, contacto.png y revision.json. Las pruebas no acreditan transacciones, triggers, FK, lease o compensación PostgreSQL reales ni JWT/JWKS oficial.

No hay TEST_DATABASE_URL ni TEST_DATABASE_CONFIRMED=true: no se conectó a DATABASE_URL ni se creó un esquema de prueba en la base operativa. Escenario persistente preparado y NO ejecutado:

```powershell
$env:TEST_DATABASE_URL = '<URL de base exclusiva con nombre test/prueba, distinta de DATABASE_URL>'
$env:TEST_DATABASE_CONFIRMED = 'true'
npm run verify:hoja-vida-pdf-db
```

El guard verifica confirmación, nombre de prueba y destino distinto antes de crear conexiones. El escenario usa AppModule, HTTP, Jobs/worker, PostgreSQL, migraciones y Storage reales, JWT sustituido, datos sintéticos y esquema temporal; limpia exclusivamente ese esquema/directorio. Comprueba solicitud PDF, idempotencia, permiso, ámbito, no elegible, descarga, propietario e inmutabilidad de instantánea, además de la regresión documental existente. Equipo de aceptación: ejecutar en la base autorizada, probar también foto/no foto/22 mantenimientos y comparación de datos históricos, fallos de auditoría/commit y recuperación tras reinicio, acceso revocado/cambio de aula por rutas genéricas, JWKS oficial y apertura/impresión institucional. Un smoke con JWT sustituido no acredita Cosmos real.

## Métricas independientes

Base: 28/32 implementados (87,50 %) y 9/32 aceptación suficiente (28,13 %).
Final: 29/32 implementados (90,63 %); 2 parciales (entregables 09 y 32), no implementado 29. Aceptación suficiente permanece 9/32 (28,13 %); parcial 21, pendiente 2. Entregable 28 pasa a implementación completa y evidencia parcial; no aumenta aceptación respaldada. Estas proporciones no miden esfuerzo.

## Archivos de implementación

Nuevos: generaciones-hoja-vida.service.ts, renderizador-hoja-vida.ts y renderizador-hoja-vida.worker.ts en backend/src/modules/activos/hojas-vida; plantillas/{referencia-original.pdf,encabezado.png,procedencia.json}; backend/scripts/verify-hoja-vida-pdf.cjs; vendor/pdf-lib con licencia y procedencia.

Modificados: activos.module.ts (proveedor); platform/documentos/documentos.service.ts (adaptador PDF); platform/storage/politica-archivo-cosmos.service.ts (lectura genérica protegida); nest-cli.json (assets); package.json/package-lock.json (dependencia local reproducible y comandos); verify-document-generation.cjs (escenario persistente protegido); Plan 02, CHANGELOG, trazabilidad y continuidad. Sin cambios de esquema ni migraciones.

## Consolidación del generador PDF — 06/11/2026

Referencia de estructura: B1:AE41 de «Hoja de vida equipos» del XLSM vigente. El libro y el PDF originales no se modifican. La salida elegida para esta implementación es PDF por instrucción de esta ronda; **no equivale a aprobación institucional ni a conformidad de RF-083**. Ese requisito pide Excel para modelos Excel y Word para modelos Word. El origen ahora identificado es Excel: para cerrar RF-083 hace falta aceptar formalmente la salida PDF como excepción/ajuste o implementar la salida Excel exigida. No se marca esa aceptación.

### Qué ya funcionaba

Los mantenimientos se incorporaban uno debajo del otro, con encabezado y tabla repetidos al cambiar de página; se repartían textos extensos sin truncarlos. Foto proporcional, elegibilidad, captura coherente y PDFs emitidos basados en instantánea ya estaban implementados. Los campos de empresa y garantía quedaban vacíos por no tener equivalentes estructurados en Mantenimiento.

### Qué se corrigió

- Lectura técnica: datosTecnicosVigentes combina por clave HojaVida.datosTecnicos como base importada y Elemento.datosTecnicos como modificaciones explícitas vigentes. No elige un JSON completo descartando el otro. Un null explícito queda como campo vacío, sin reaparecer desde la base.
- Guardado PATCH /elementos/:id: bajo el bloqueo existente se lee la base y los valores actuales y se aplica atributosTecnicos por clave, conservando los campos omitidos. Los objetos anidados enviados sustituyen su clave completa; no se anuncia una mezcla recursiva. No se alteran HojaVida, procedencia importada ni instantáneas/documentos anteriores.
- Correspondencia: Tipo de uso usa exclusivamente datosTecnicos vigentes del aplicativo. Empresa y garantía no se infieren de otros campos. Tipo/fecha/descripción/responsable usan el registro histórico de mantenimiento. **resultado se imprime etiquetado «Resultado:» dentro del detalle de la intervención; nunca como observaciones/repuestos**. El modelo persistente actual no guarda observaciones/repuestos separados: esa celda queda vacía. Tampoco se inventan empresa o garantía. Añadir esos datos requiere ampliar su contrato/modelo de escritura en otra entrega.
- Un registro que continúa en otra página repite su número con «(cont.)»; conserva las líneas restantes y el encabezado de la sección. Versión de renderizador pdf-r2. Una versión pendiente r1 no se procesa silenciosamente con r2: la comprobación de plantilla/versiones falla explícitamente. Documentos completados r1 conservan su descarga y bytes.

### Comprobación y límites

Build, lint y TypeScript sin emisión correctos. verify-hoja-vida-pdf.cjs ejecutó el servicio real de actualización con persistencia simulada: guardó SERIAL-NUEVO-028, conservó marca/modelo/tipo de uso de la base, generó otra captura/PDF y comprobó que la fuente importada y el PDF anterior permanecen intactos. No se cambió el Frontend.

Con pypdf se extrajo el PDF nuevo y se confirmó serial nuevo junto con marca/modelo; el PDF previo conservó el serial anterior. El caso de 22 mantenimientos y texto extenso generó cuatro páginas: extracción confirmó los 22 registros y revisión PDFium de todas las páginas confirmó continuaciones dentro de la misma sección, sin cortar el texto al final de la primera página. Resultado y observaciones están separados; no se presentó el resultado como observación. Artefactos locales en backend/.temp/hv-pdf-qa/serial-modificado.pdf, muchos-mantenimientos.pdf, consolidacion.png y consolidacion.json.

No se ejecutó PostgreSQL por ausencia de base exclusiva confirmada. La persistencia es simulada; renderizado/reapertura/extracción son reales. El escenario protegido verify:hoja-vida-pdf-db se amplió con PATCH de serial, nueva generación y comprobación de instantánea anterior; está preparado, no ejecutado. La aceptación persistente y RF-083 siguen pendientes; métricas no aumentan: implementación elegida 29/32, aceptación suficiente 9/32.

Archivos: nuevo domain/datos-tecnicos-vigentes.ts; modificados elementos/elementos.service.ts, hojas-vida/hojas-vida.service.ts, renderizador-hoja-vida.ts, generaciones-hoja-vida.service.ts y plantillas/procedencia.json; scripts/verify-hoja-vida-pdf.cjs y verify-document-generation.cjs; contrato 15, Plan 02, trazabilidad y continuidad. Sin migraciones nuevas.

## Ampliación compatible — entregable 29

HOJA_VIDA con solicitud.aulaId genera lote por aula, mientras solicitud.elementoId conserva el individual; son mutuamente excluyentes. Selección congelada, causas de exclusión, progreso y PDFs individuales se definen en [contrato 16](16-lote-hojas-vida-aula.md). No se implementa ZIP ni cambia el PDF individual. RF-083 sigue pendiente de aprobación institucional.

## Núcleo — base técnica histórica del entregable 32

Se agrega HOJA_VIDA_HISTORICA v1, separada de HOJA_VIDA v1: cuatro campos desde BD, identidad exacta, completar base sin sobrescritura y conflictos visibles. Datos técnicos vigentes y PDFs previos conservan sus reglas. [Contrato 17](17-importacion-tecnicos-historicos.md) detalla extracción pasiva del XLSM, mapeo, procedencia por campo y aceptación pendiente.
