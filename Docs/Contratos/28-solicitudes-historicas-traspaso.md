# 28 — Solicitudes históricas de traspaso DOCX (bloque parcial)

11/11/2026. Backend Núcleo. POST /api/v1/solicitudes-historicas/traspasos con {"archivoId":"UUID"}, JWT administrador global. Cargar primero DOCX propio tipo IMPORTACION mediante Storage existente. Se verifica extensión/huella, límites ZIP/XML y extrae tabla institucional por encabezados, sin codificar placas, fechas o cantidades esperadas.

Se conserva como Importacion fuente SOLICITUD_TRASPASO_HISTORICA v1 PREPROCESADA, no como Traspaso aplicado. Original con FK, SHA, fecha de incorporación, fecha de solicitud literal, personas literales y faltantes en opciones; bienes en RegistroImportacion con word/document.xml/tabla y fila. Sede/dependencia no se convierten en origen/destino físico. Fecha efectiva y aprobación no se infieren. La falta de aprobación tipada permanece visible; original consultable según política de Storage.

Consultar GET /importaciones/:id y /importaciones/:id/registros con autoría vigente. Placa normalizada exacta contra todos los elementos: única LISTA para incorporación, ausente/ambigua EN_CONFLICTO, repetida DUPLICADA. LISTA no significa aplicable al activo. Usar decisiones y consolidación/Jobs existentes para incorporar filas identificadas; resultado PENDIENTE_EVIDENCIA, operacionAplicada=false. El adaptador revalida correspondencia, no escribe activos. No llamar procesar XLSX para este DOCX: el POST ya crea staging. Reintentar POST conserva la misma solicitud por autor+SHA; consolidación genérica conserva fila consolidada. Ninguna firma se presume verificada por la lectura del DOCX.

Muestra suministrada 306 GIF-PR-005-FR-008.docx: 57 placas distintas, fecha solicitud 23/04/2025, campos de personas conservados. Son criterios de prueba, no reglas del lector. No constituye evidencia firmada ni fecha efectiva autorizada. Las firmas vacías se tratan conservadoramente como evidencia pendiente; no existe detector automático de autenticidad de firmas.

PENDIENTE del bloque: selección expresa de correspondencias/personas con justificación, consulta unificada de preparación para aplicar y vinculación al contrato operativo de traspasos. No se adjunta el original sin firmas como evidencia firmada. Traspasos.crear exige responsables actuales y todos los bienes vigentes; aplicar requiere evidencia/fecha efectiva. El servicio no está exportado en la interfaz interna de Módulos Paralelos; no se importa su clase privada ni se introduce dependencia circular. Replay histórico requiere preservar asignaciones posteriores y contrato adicional: no se implementó aplicación.

Pruebas: npm test -- --runInBand --runTestsByPath src/modules/activos/migracion/solicitudes-traspaso.spec.ts: 7 aprobadas, 4 lector (incluye DOCX real del directorio suministrado) y 3 consolidación con DB simulada. Tipos, lint completo y build aprobados; lint focal/tipos repetidos tras añadir pruebas. Falta HTTP integrada, idempotencia persistente y rollback real; no se ejecutó PostgreSQL ni migraciones. El test de muestra requiere el archivo suministrado disponible en la ruta local. Sin migraciones ni instalación de dependencias; reutiliza JSZip y @xmldom/xmldom presentes en árbol existente.

Baja PDF adjunta disponible pero bloque no iniciado: no se acredita lectura, cantidad, fechas ni implementación de su lector. Se conserva para siguiente ronda después de completar revisión de traspasos. Métricas 30/32 y 9/32 sin cambio; 32 sigue parcial. No presentar este bloque como cumplimiento completo del prompt.

## Ampliación 11/11/2026 — revisión disponible

Administrador global y autor de solicitud:

- PATCH /api/v1/solicitudes-historicas/traspasos/:id/registros/:registroId/vinculo: {elementoId:UUID, justificacion:texto10–2000}. Selección manual explícita, placa compatible si existe y no duplicar elemento en otra fila. Bloquea solicitud→fila→elemento, audita selección, conserva fuente y reinicia decisión. Registro consolidado no revisable. Misma selección/justificación/actor/placa devuelve revisión anterior sin escribir otra auditoría.
- PATCH /api/v1/solicitudes-historicas/traspasos/:id/responsables: {profesorEntregaId:UUID,profesorRecibeId:UUID,justificacion:texto10–2000}. Exige distintos/existentes, conserva personas literales e identidad del importador por separado. Audita, reinicia decisiones pendientes. No modifica responsables del activo. Se prohíbe cambiar después de consolidar filas.
- GET /api/v1/solicitudes-historicas/traspasos/:id/preparacion: bienes con correspondencia vigente y estado administrativo actual, revisión/personas literales/profesores y faltantes. Revalida cambios de placa/ambigüedad; no hay aplicación. Consulta usa RepeatableRead. Sin evidencia firmada/fecha efectiva/contrato histórico aplicacionPermitida=false.

Revisión no es confirmación genérica de staging; debe confirmarse después mediante Importaciones existente. Consolidación revalida vínculo bajo bloqueo; solo incorpora solicitud pendiente. Fuente conserva placa original y revisión con actor/fecha/justificación. Sin placa puede seleccionarse expresamente un ID existente; no crea coincidencia aproximada ni autoriza sobrescribir una placa discordante. Ante conflicto devuelve409; solicitud ajena/no encontrada404; cuerpo extra/actor libre inválido400. Autorización global403. No se habilita carga de soporte como firma válida: el contrato operativo no está publicado para replay histórico y el ejemplar carece de firmas.

npm run verify:solicitudes-traspaso:7 tests de lector/consolidación y10 HTTP aprobados. Persistencia/JWT criptográfico sustituidos; archivo DOCX real. Tipos/lint/build aprobados; concurrencia, rollback y sesión Cosmos reales pendientes. Las notas anteriores que declaraban selección y comprobación HTTP ausentes quedan superadas por este bloque; aplicación histórica continúa pendiente. Métricas sin cambio.

## Propuestas sin placa — 11/11/2026

GET /:id/registros/:registroId/propuestas añade sugerencias textuales acotadas, sin confirmar automáticamente; PATCH vínculo auditado sigue obligatorio. Contrato30 detalla criterios/límites, extensión PDF de baja y evidencia de pruebas. No aplica operaciones.


El 13/11/2026 se añadió PATCH /:id/soporte para confirmar el documento firmado y su fecha dentro de la solicitud. Consultar contrato [32](32-soporte-solicitudes-historicas.md). La aplicación retrospectiva sigue pendiente.
