# 31 — LAI sin placa y ejemplos ficticios de contratos históricos

11/11/2026. Complementa contratos26,28–30. No publica aplicación histórica de traspaso, baja o verificación.

## LAI RF-073

GET /api/v1/lai/importaciones/:id/registros/:registroId/propuestas exige JWT administrador global y fuente/importación propia, igual que revisión LAI. Solo para fila reconocida sin placa, nunca para sustituir placa existente o evaluar fórmula de identidad. Usa literales disponibles de nombre/descripcion/marcaModelo/serie, omitiendo fórmulas; hasta8 tokens, explora50 elementos por nombre textual y ubicación actual en aula fuente, devuelve10 con criterios/coincidenciasTexto/confirmacionHumanaRequerida. Orden estable, sin probabilidad de identidad. No consulta campos técnicos por similitud ni garantiza exhaustividad: un bien trasladado puede no aparecer; el operador puede seleccionarlo expresamente mediante revisión y el plan histórico decide el efecto.

POST /api/v1/lai/importaciones/:id/registros/:registroId/revisar conserva campos del contrato26 y añade elementoId opcional solo sin placa. Ejemplo:

```json
{"confirmarLevantamiento":true,"fechaEfectiva":"2026-07-15T05:00:00Z","justificacion":"Identidad contrastada expresamente con el antecedente","elementoId":"11111111-1111-4111-8111-111111111111"}
```

UUID ficticio, sustituir por elemento existente. El servidor obtiene placaAlRevisar bajo bloqueo, impide duplicar elemento dentro de importación, conserva actor/fecha/justificación y reinicia decisión. Cliente no puede enviar placaAlRevisar ni actorId. Consolidación vuelve a evaluar y rechaza cambio de identidad/placa. Original, fecha/firma y regla temporal LAI no se relajan; debe confirmarse después la fila por Importaciones. No hay confirmación automática por similitud. Fechas inválidas o discrepancia histórica siguen en revisión.

Cinco unitarias nuevas con datos ficticios verifican propuestas pasivas, fórmulas ignoradas, selección/snapshot/actor, rechazo de snapshot cliente, placa existente y cambio posterior (algunos riesgos comparten caso). Dos HTTP nuevas completan la suite LAI de8→10; guards reales y persistencia/JWT sustituidos. No prueba PostgreSQL de nueva selección.

## Ejemplos de prueba y límites de aplicación

backend/test/activos/fixtures/historicos-ficticios.json identifica soloPruebas=true; entrega/recibe son UUID ficticios, soporte es un identificador ficticio, fecha de traspaso15/07/2026, baja16/07/2026 y verificación17/07/2026; revisor histórico es distinto del importador. No se creó un documento realmente firmado ni se cargaron evidencias ficticias a la base operativa.

Siete pruebas en ejemplos-historicos.e2e-spec.ts, ejecutadas bajo config E2E pero SIN HTTP: orquestación del traspaso por todos los bienes, rechazo antes de escribir si falta uno, rechazo de fecha anterior a asignación actual usando ActivosApi real; baja con/sin evidencia y vigencia incompatible; DTO de verificación normal. DB y ActivosApi sustituidos salvo la comprobación indicada. No se prueba atomicidad/rollback PostgreSQL ni aplicación histórica nueva. No se omiten las validaciones de los servicios probados, pero un registro de soporte sustituido no acredita autenticidad real.

La verificación actual rechaza fechaAntecedente, fechaEfectiva, verificadaEn o revisorHistorico enviados al alta actual con400 VERIFICACION_HISTORICA_NO_ADMITIDA_EN_ALTA_ACTUAL, evitando que sean ignorados y se registre como actual. No se añade un estado ni se altera transición; hace explícito que el contrato actual no importa historia. Fecha/revisor se conservan en fixture; no hay importador histórico publicado ni efecto vigente.

Contrato interno de Módulos Paralelos exporta BODEGA_API y CONSULTAS_OPERATIVAS_API, no traspasos/bajas históricos. Traspasos.crear exige responsable actual y todos vigentes; aplicar usa fecha firmada pero no reabre períodos anteriores. Bajas.aplicar llama cambiarVigencia, cuyo cierre se calcula con reloj actual. Los datos ficticios no autorizan cambiar esa semántica ni escribir tablas de otros módulos. Pendiente contrato de aplicación retrospectiva con fecha efectiva, autor/evidencia, conjunto de bienes/identidades, idempotencia, conflictos y transacción coordinada. Para verificación se necesita regla validada de antecedente frente a estados posteriores y conservación del revisor; no reutilizar endpoint actual.

## Verificación reproducible y matriz

npm run verify:cierre-nucleo-13 reúne archivos únicos de verificadores existentes y los nuevos, evitando sumar suites repetidas. Requiere PDF_PYTHON_EXECUTABLE/pypdf y las muestras locales indicadas en tests; no es suite PostgreSQL ni prueba de Frontend. Resultado final y conteos en Informe13. Protegido verify:bajas-historicas-db rechazó antes de conectar por base exclusiva no configurada. Sin migración/dependencia nueva en esta ronda; Python/pypdf viene de contrato30.

09 y32 siguen parciales,30/32 implementación y9/32 aceptación suficiente. Avance RF-073 LAI y ejemplos mejoran cobertura; no completan todos los orígenes ni compatibilidad Cosmos. Contratos28–30 se mantienen y deben leerse junto a este complemento.

## Ampliación final 11/11/2026 — autenticación oficial ME

COSMOS_AUTH_MODE=ME y COSMOS_AUTH_REQUIRED=true autentican el Bearer directamente mediante COSMOS_AUTH_ME_URL, URL completa oficial /auth/me. A diferencia del adaptador adicional anterior, no exige JWKS antes: Cosmos verifica su token HMAC y reconsulta cuenta/roles/permisos; Inventarios deriva identidad exclusivamente de esa respuesta. No decodifica ni confía en claims o encabezados de ámbito no verificados. El modo JWKS sigue siendo el predeterminado compatible. Producción ME exige HTTPS; falla cerrado si falta URL, hay rechazo, red o respuesta inválida. No requiere compartir JWT_SECRET ni publicar una clave HMAC.

El contrato remoto existe y es consumible por el mismo Bearer del cliente. Pruebas del consumidor con fetch sustituido, NO sesión real contra servidor Cosmos. En ME las aulas/bodegas son conjuntos vacíos porque el proveedor no las publica: no se inventa ámbito ni se equipara dependencia con aula. Administrador se deriva de roles/permisos oficiales usando la política existente; usuario limitado no obtiene acceso por encabezados. Permisos/estado se reconsultan en cada autenticación sin caché. No hay consulta oficial por autorId/identidad de servicio para Jobs ni blacklist/jti identificada; esos criterios siguen pendientes. La incompatibilidad técnica HMAC/JWKS tiene consumidor alternativo implementado, pero no se acredita aceptación desplegada ni cierre del09.
