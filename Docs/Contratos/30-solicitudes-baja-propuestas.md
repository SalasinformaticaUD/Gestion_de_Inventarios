# 30 — Solicitudes históricas de baja y propuestas sin placa

## Bloque 1 — Baja institucional GIF-PR-001-FR-001

11/11/2026. Administrador global, JWT y archivo propio tipo IMPORTACION. Subir PDF mediante Storage existente y llamar POST /api/v1/solicitudes-historicas/bajas/archivos/:archivoId. Se crea Importacion SOLICITUD_BAJA_HISTORICA v1 PREPROCESADA con original/FK/SHA y RegistroImportacion por bien. Reutiliza el incorporador/consolidador de solicitudes Word mediante especialización de lector/fuente/extensión; no duplica comandos de baja.

Consultar solicitud/filas con GET /importaciones/:id y /importaciones/:id/registros, autoría existente. No llamar procesar XLSX: este ingreso ya extrae y crea staging. Placa normalizada única propone vínculo exacto, ambigua/ausente EN_CONFLICTO, duplicada DUPLICADA; cantidad distinta de1 requiere revisión y no consolida hacia un único elemento. No crea activos ni cambia su vigencia. Reimportación por autor+SHA recupera solicitud bajo bloqueo asesor; auditoría y filas se guardan en misma transacción.

PATCH /solicitudes-historicas/bajas/:id/registros/:registroId/vinculo con {elementoId:UUID,justificacion:texto10–2000} reutiliza revisión auditada, bloqueo y revalidación del vínculo. Confirma después mediante las decisiones existentes de Importaciones y consolida con claveIdempotencia/Jobs publicados. Resultado PENDIENTE_EVIDENCIA, operacionAplicada=false. Repetir una incorporación no aplica la baja.

GET /solicitudes-historicas/bajas/:id/preparacion devuelve personas literales, correspondencias actuales y faltantes: entrega/visto bueno, concepto técnico adjunto, fecha efectiva respaldada y contrato de aplicación histórica. No expone una selección de dos profesores para baja. Responsable documental no se convierte automáticamente en ProfesorResponsable ni en actor importador.

Muestra real comprobada y renderizada: página1, tabla1, fila1; placa2022112200000, cantidad1, descripción «Portatil DELL vostro 14300», responsable JAIME ANTONIO BENITEZ, identificación/cargo/dependencia conservados literalmente. Fecha consignada03/11/2026; aprobación plantilla28/09/2023 y versión04 distintas de incorporación y fecha efectiva (null). Referencia de concepto Alexander Diaz / Juan Duarte, observaciones BATERIA DAÑADA Y SIN TORNILLOS, SOPORTE DE PANTALLA SIN TORNILLOS. Nombres no acreditan concepto adjunto ni firmas. La firma de entrega y visto bueno vacíos se tratan como evidencia pendiente; lector no autentica firmas.

Conserva todas las páginas textuales en metadatos y procedencia pdf/pagina/N/tabla/1 + fila. Lector soporta la estructura textual de un bien comprobada, no OCR. Si tabla ausente, varias filas ambiguas o PDF escaneado no reconocible, conserva texto disponible/faltantes sin inventar bienes. PDFs cifrados, >20páginas, >10MB o extracción fallida se rechazan. Límites de proceso15s y salida2MB; no ejecuta código del documento. No se presentan estas cotas como protección exhaustiva contra cualquier PDF malicioso.

### Dependencia y ejecución

Python con pypdf6.10.0 (versión realmente utilizada), scripts/pdf/requirements.txt. Configurar PDF_PYTHON_EXECUTABLE con ejecutable Python disponible al servicio; por defecto python en PATH. Desde backend instalar dependencias con ese intérprete usando -m pip install -r scripts/pdf/requirements.txt. No se ejecutó instalación: runtime local ya lo incluía. Mantener scripts/pdf/extraer_texto.py en despliegue y ejecutar aplicación desde backend. Ausencia de Python/pypdf devuelve503 LECTOR_PDF_NO_DISPONIBLE; PDF no procesable400. Proceso shell:false, sin argumentos controlados por cliente ni archivos temporales de fuente. Es dependencia de ejecución nueva, no paquete npm ni migración.

npm run verify:bajas-historicas:10 unitarias (3 nuevas PDF,7 regresión Word),18 HTTP (6 nuevas bajas,12 revisión Word incluidas2 nuevas de RF-073) aprobadas. PDF/DOCX reales y extractor Python reales; DB/Storage/criptografía JWT sustituidos según suite. Reimportación se prueba con persistencia simulada; no acredita bloqueo concurrente real. HTTP prueba autorización/consulta/rechazos con servicios reales y dobles, no carga/Jobs/binario persistentes completos. Tipos/lint/build aprobados.

npm run verify:bajas-historicas-db añade selección --baja-historica al runner protegido, conservando anteriores. Requiere base exclusiva TEST_DATABASE_URL distinta de operativa, TEST_DATABASE_CONFIRMED=true, lector Python y muestra disponibles. Rechazó antes de conectar por configuración ausente. Un escenario PG preparado combina incorporación concurrente, placa exacta y confirmación sin alterar vigencia/ubicación. Storage está sustituido incluso en ese escenario. No se aplicaron migraciones ni ejecutó esa prueba; pendiente también rollback real del recorrido.

## Bloque 2 — RF-073 acotado a solicitudes históricas

GET /solicitudes-historicas/{traspasos|bajas}/:id/registros/:registroId/propuestas. Mismos permisos globales/autoría. Solo fila sin placa: con placa obliga correspondencia exacta (409). Usa descripción/nombre original: hasta5 tokens de3+caracteres; consulta acotada a50 nombres coincidentes, orden estable, devuelve hasta10 candidatos ordenados por cantidad de tokens coincidentes y UUID. Expone criterios y limiteExploracion; no asigna probabilidad ni promete búsqueda exhaustiva. Sin coincidencias devuelve lista vacía, no inexistencia probada.

No escribe, no cambia clasificación ni confirma vínculo. Operador debe usar PATCH .../vinculo con justificación. Revalida elemento/placa bajo bloqueo, evita reutilizar mismo elemento en otra fila y audita actor/fecha; consolidación vuelve a revalidar. Selección manual permanece diferenciada de vínculo exacto automático. Los candidatos pueden ser históricos/no vigentes y muestran estado: propuesta de identidad no autoriza aplicar operación sobre ellos. No se infiere aula, marca, serial o código que estos documentos no homologan: cobertura RF-073 global sigue parcial, otros adaptadores no se modifican.

Dos casos HTTP nuevos comprueban propuesta sin escritura + selección humana, y rechazo de aproximación cuando existe placa. Datos/DB/JWT sustituidos; no aceptación real.

## Matriz y aplicación histórica

Inicial/final30/32 implementados y9/32 aceptación suficiente. 32 parcial→parcial: lectura/incorporación de baja y propuesta/revisión manual disponibles, sin aplicación histórica; 09 sin cambios. RF-050–052: evidencia parcial de solicitud, no baja aplicada. RF-073: propuesta textual y confirmación en solicitudes, no motor completo sobre todos los campos/fuentes. RF-074/076–078/081: fuente preservada, transacción/idempotencia y decisiones reutilizadas, aceptación persistente pendiente.

Para aplicar baja: evidencia de entrega/visto bueno, concepto técnico adjunto cuando corresponda, confirmación autorizada y fecha efectiva respaldada; contrato de replay que muestre conflicto si baja antigua contradice vigencia actual y preserve hechos posteriores. Para traspaso: evidencia firmada, responsables/bienes resueltos y aplicación atómica del conjunto con regla histórica. No se introduce aplicación usando fecha actual para simular fecha histórica. Originales de ambas muestras permanecen solicitudes pendientes.

La incorporación HTTP, tanto Word como PDF, pasa el UsuarioCosmos completo a Storage.leer; además exige tipo IMPORTACION y autoría propia. leerOriginalImportacion queda para llamadas internas sin sesión, no como sustituto de política pública en el controlador. La prueba PDF verifica el paso del usuario al lector autorizado, con Storage sustituido. .env.example incorpora PDF_PYTHON_EXECUTABLE si está disponible; el servidor necesita configurarlo y provisionar pypdf antes de usar esta ruta.


El 13/11/2026 se añadió PATCH /:id/soporte para confirmar entrega/visto bueno, fecha y concepto técnico dentro de la solicitud. Consultar contrato [32](32-soporte-solicitudes-historicas.md). La aplicación retrospectiva sigue pendiente.
