# Informe 13 — Núcleo de activos y documentos

| Campo | Información |
| --- | --- |
| Fecha del consolidado | 11 de noviembre de 2026 |
| Responsable | Edwin Alejandro Orjuela Olarte |
| Rol | Monitor |
| Primer turno declarado | 10 de noviembre de 2026, 4:00 p. m. a 8:00 p. m. |
| Segundo turno declarado | 11 de noviembre de 2026, 6:00 a. m. a 10:00 a. m. |
| Duración total declarada | 8 horas |
| Frente | Núcleo de activos y documentos |
| Alcance | Consolidación de avances posteriores al Informe 12; autorización y ubicaciones, catálogo de grupos/fotografías, migración histórica y revisión de los entregables 09 y 32 |

Los turnos y su duración corresponden a la declaración del responsable. La actividad visible del primer turno comienza a las 4:38 p. m.; no se infieren actividades entre las 4:00 y las 4:38 ni se asigna cada cambio a una franja sin evidencia. La consolidación y las comprobaciones de cierre no equivalen a una medición de esas ocho horas ni se retrofechan para encajarlas en los turnos. Edwin es el responsable de los cambios de Núcleo posteriores al Informe 12 conforme a la declaración expresa para este informe; no se reescriben los autores de informes anteriores.

Se contrastaron conversación, código, contratos 25 a 31, continuidad, trazabilidad, decisiones, requisitos y plan. El estado de Git contiene numerosos archivos sin seguimiento; no permite atribuir con precisión cada introducción a un commit o a una hora. Se distingue implementación, conexión de cliente, evidencia histórica documentada y comprobaciones ejecutadas en esta última ronda. No se declara despliegue ni aceptación institucional.

## Propósito de la jornada

Consolidar el trabajo de Núcleo desde el Informe 12 y avanzar en los criterios realmente implementables del 09 y 32, preservando las reglas y los hechos posteriores. Incorporar documentos como solicitudes o antecedentes sin confundirlos con una operación aplicada ni con el estado vigente. Utilizar muestras institucionales para extracción y datos ficticios para probar contratos definidos. Preparar un cierre reproducible sin duplicar los conteos de suites repetidas.

## Actividades realizadas

1. **Protección del tipo de ubicación.** PATCH /ubicaciones/:id permite corregir tipo solo sin referencias de negocio; mismo tipo y renombrado permanecen permitidos. Comprueba elementos, asignaciones actuales/históricas, movimientos y referencias documentales. Catálogo/auditoría por sí solos no cuentan como uso operativo. Una petición mixta prohibida rechaza también el nombre, con409 UBICACION_TIPO_CON_REFERENCIAS. Conserva JWT, administración global y auditoría transaccional. La coordinación de bloqueos y referencias documentales incluye una migración descrita más adelante; falta aceptación persistente. Decisión aprobada, distinta de una cita literal de RF-010/RNF-05.

2. **Catálogo autorizado de grupos y fotografías.** GET /grupos-similares y GET /grupos-similares/:id/fotografias ofrecen búsqueda/paginación/selección reales. El perfil limitado debe cubrir todos los integrantes, sin ubicaciones indeterminadas; no ve grupos vacíos. Se filtra antes de contar y paginar; metadatos y descarga conservan restricciones específicas de autoría, administración y enlaces compartidos. Frontend FotografiasReales sustituye el ID manual como recorrido principal, separa consulta de escritura, refresca tras crear/asociar y descarta respuestas antiguas. No altera asociación idempotente ni fotografía compartida. Contrato25.

3. **LAI histórico real.** Adaptador LAI_HISTORICO reutiliza original autorizado, copia de lectura, mapeo explícito, staging, revisión, confirmación y Jobs. La copia normalizada evita el fallo comprobado del lector compartido en celdas combinadas nulas, sin modificar ese lector ni reemplazar el original. Verifica SHA, coordenadas, valores y duplicados sobre original completo. F147 de la muestra es serial46218, 15/07/2026, distinto de aprobación14/04/2025 y de incorporación. No convierte «Activo», personas o marcasX en estados/responsabilidad. Incorpora/corrobora períodos libres conforme a regla conservadora existente, preserva posteriores y muestra discrepancias; puede ampliar existencia documental sin cambiar creadoEn. AntecedenteLai conserva fuente, revisión y respaldo. Contrato26.

4. **Ubicación pendiente RF-079.** ELEMENTO_MIGRACION permite alta explícita por staging con nombre/placa, ubicación null, procedencia, observación, historial, alerta global y auditoría. Alta manual mantiene ubicación obligatoria. Confirmación posterior por /elementos/migracion/registros/:id/ubicacion crea asignación y resuelve alerta en la misma transacción, con actor/justificación. Reintentos no duplican efectos; un LAI revisado que completa null seguro también resuelve la alerta. La decisión posterior reserva consulta/resolución del recorrido a administradores globales: no queda abierta delegación a encargados. No añade estado físico. Contrato27.

5. **Lectura oficial delegada por aula.** /inventarios-profesores/consulta/:id/filas filtra por placa normalizada única y aula vigente antes de contar/paginar, en la misma instantánea y con desempate estable. Ambigüedad, placa ausente o aula indeterminada quedan fuera del delegado. Descarga revalida también en política genérica de Storage. Un original mixto o sin cobertura completa trazable del staging queda para global, incluso si el delegado es su autor. No se presume que filas publicadas equivalgan al archivo completo; encabezados/filas excluidas sin cobertura pueden impedir su descarga delegada. No cambia gestión, publicación, conciliación o inmutabilidad. Contrato29.

6. **Cosmos y token real.** Se inspeccionó directamente C:/Users/ACER/Documents/Software Monitorias. AuthTokenService emite/verifica HMAC; AuthenticationGuard consulta AuthService.findAuthenticatedUser y GET /auth/me devuelve cuenta ACTIVA y roles/permisos actuales. El cliente de Inventarios envía session.tokenAcceso como Bearer; encabezados de usuario/aula no son autoridad. Se añadió primero la comprobación adicional configurable y, en la última ronda, COSMOS_AUTH_MODE=ME: autentica directamente con /auth/me, resolviendo la exigencia incompatible de JWKS previo sin copiar secretos. URL completa configurada, sin redirects/caché, timeout, fallo cerrado y HTTPS en producción. JWKS permanece predeterminado. Actor se deriva de respuesta autenticada en ME, o sub verificado en JWKS. Ámbitos vacíos en ME porque Cosmos no publica aulas/bodegas; no se equipara dependencia con aula. Es compatibilidad contractual y consumidor probado con HTTP sustituido, no aceptación contra Cosmos vivo. No se identificó revocación individual de sesiones ni consulta de servicio por autorId para workers; no se guardan Bearers en trabajos. Contratos29/31.

7. **Solicitud institucional de traslado.** Word 306 GIF-PR-005-FR-008 produce57 bienes distintos y fecha de solicitud23/04/2025. Se conserva como candidato a traspaso de responsabilidad en Importacion/RegistroImportacion, con original/SHA/tabla/fila/personas literales. Sede/dependencia no determinan movimiento físico. Reimportar recupera la solicitud. Selección de bienes/profesores es expresa, auditada y protegida por bloqueos; cambios reinician confirmación y se prohíbe alterar filas incorporadas. GET preparación muestra correspondencias y faltantes. La consolidación incorpora solicitud PENDIENTE_EVIDENCIA, no cambia responsabilidad. Las firmas vacías no se sustituyen por nombres ni por el importador. Contrato28.

8. **Solicitud institucional de baja.** PDF GIF-PR-001-FR-001 contiene un bien placa2022112200000/cantidad1, Portatil DELL vostro14300, responsable Jaime Antonio Benítez; fecha consignada03/11/2026 frente a aprobación28/09/2023. Conserva la referencia Alexander Diaz / Juan Duarte y observaciones completas de batería/tornillos/soporte de pantalla. Se contrastó extracción con render del PDF. POST /solicitudes-historicas/bajas/archivos/:archivoId reutiliza el incorporador, crea staging y permite consulta, revisión de vínculo y confirmación genérica. Conserva original, SHA y página/tabla/fila; no cambia vigencia. Lector acotado al formato textual comprobado, no OCR; ambigüedades quedan visibles. Firma de entrega y visto bueno vacíos, concepto técnico referido pero no adjunto: mantiene solicitud pendiente. Contrato30.

9. **RF-073 en solicitudes.** Propuestas textuales sin placa en Word/baja muestran criterios y candidatos limitados; no escriben ni confirman. Selección humana requiere justificación, revalida identidad/permiso, evita elemento repetido y audita; consolidación comprueba de nuevo. No hay aproximación silenciosa si existe placa. No se promete búsqueda exhaustiva ni similitud semántica de campos no homologados. Contrato30.

10. **RF-073 en LAI, última ronda.** GET /lai/importaciones/:id/registros/:registroId/propuestas usa literales no calculados de nombre/descripción/marcaModelo/serie como tokens contra nombres de elementos del aula fuente, con límites y orden estable. Un elemento trasladado puede no aparecer; revisión permite ID expreso y la regla temporal decide efecto. POST revisión añade elementoId solo sin placa, obtiene placaAlRevisar del servidor bajo bloqueo, impide duplicación y audita; no acepta snapshot/actor del cliente. Consolidación detecta cambio posterior de placa. Conserva fuente y revisión de fecha/presencia física, no ejecuta fórmulas ni relaja precedencia. Cinco unitarias y dos HTTP nuevas. Contrato31.

11. **Ejemplos ficticios y límites de aplicación.** Se preparó fixtures/historicos-ficticios.json con identidad del importador separada de profesores/revisor, fechas de julio2026 y UUID de soporte explícitamente ficticios. No son documentos realmente firmados ni archivos cargados a producción. Siete pruebas de servicios verifican orquestación normal de traspaso completo, rechazo de bien sin resolver, fecha anterior a asignación posterior, baja con/sin evidencia, vigencia incompatible y DTO de verificación. ActivosApi real se usa en el rechazo temporal; persistencia y otras llamadas están sustituidas. No constituyen nuevo recorrido de aplicación histórica, prueba de atomicidad/rollback PostgreSQL ni verificación de firmas.

12. **Protección del alta de verificación.** El contrato actual usa el instante del registro y el actor autenticado; no admite fecha/revisor históricos. Se rechazan explícitamente fechaAntecedente, fechaEfectiva, verificadaEn y revisorHistorico en ese alta con400 VERIFICACION_HISTORICA_NO_ADMITIDA_EN_ALTA_ACTUAL, evitando ignorarlos y registrar el antecedente como actual. No se cambian estados/transiciones ni se publica un importador histórico incompleto.

13. **Límite de contratos operativos.** Traspasos/Bajas no se exportan para replay en la interfaz interna de Módulos Paralelos, que publica BODEGA_API y CONSULTAS_OPERATIVAS_API. Traspasos.crear valida responsable actual y bienes vigentes; aplicar no reabre asignaciones anteriores. Bajas.cambiarVigencia cierra con reloj actual, sin fecha histórica de baja. No se copiaron sus escrituras en Núcleo ni se tomó una fixture como decisión de negocio. Vincular soporte/fecha a esas solicitudes y aplicarlas históricamente sigue pendiente de contrato/regla; la muestra real sin firmas permanece solicitud. Esto limita el cierre, no se presenta como trabajo realizado.

## Validaciones ejecutadas

### Última ronda y cierre reproducible

npm run verify:cierre-nucleo-13 reúne archivos únicos de los verificadores focales y evita sumar suites comunes de Storage/ubicaciones repetidas. Se configuró PDF_PYTHON_EXECUTABLE con el intérprete local que ya incluye pypdf para ejecutar muestras reales; no se instaló ni se usó base operativa.

| Comprobación | Resultado | Alcance real |
| --- | --- | --- |
| Unitarias del cierre | 127 aprobadas /14 archivos únicos | Selección focal, no total de unitarias del backend |
| Configuración E2E del cierre | 66 aprobadas /8 archivos únicos | 59 casos HTTP con dobles y7 de servicios ficticios sin HTTP |
| Casos únicos ejecutados en esa selección | 193 | 127+66; no sumarlos a ejecuciones focales repetidas |
| Nuevos en esta última ronda | 16 | 5LAI unitarias +2LAI HTTP +7 servicios ficticios +2Cosmos ME; los demás son regresión |
| TypeScript | Aprobado | tsc --noEmit --incremental false |
| Lint backend y límites | Aprobado | Arquitectura174 archivos/2 dominios, sin ciclos/accesos privados detectados |
| Compilación | Aprobada | npm run build |
| PostgreSQL protegido | No ejecutado | verify:bajas-historicas-db rechaza antes de conectar: falta base exclusiva confirmada |
| Frontend | No reejecutado en esta última ronda | Resultados históricos del catálogo se muestran separados abajo |

Los HTTP de cierre usan guards, filtro/configuración pública y servicios correspondientes con persistencia/criptografía y Storage sustituidos según suite. Cosmos ME usa fetch sustituido; no demuestra una cuenta real desactivada ni cambio de ámbito remoto. Ejemplos de aplicación normales no se atribuyen al pipeline histórico. No se ejecutaron pilotos, EXPLAIN, migraciones vacías/pobladas o un despliegue. Las repeticiones de las siete pruebas ficticias y las diez HTTP LAI están incluidas, no sumadas otra vez.

### Evidencia histórica registrada después del Informe 12

| Bloque | Resultado registrado en su ronda | Tratamiento del conteo |
| --- | --- | --- |
| Tipo ubicación | 17 unitarias/8 HTTP; casos PostgreSQL preparados | Reutiliza parte de suites LAI/ubicaciones; no casos nuevos al repetir |
| Catálogo grupos/fotos | 24 unitarias/11 HTTP; Frontend221/221 en22 archivos,14 nuevas de cliente | Frontend es histórico, no nueva ejecución; Storage compartida con otras suites |
| LAI histórico inicial | 54 unitarias/8 HTTP,37 unitarias y8 HTTP nuevas | Suite HTTP luego pasa a10; no54+54 por repetir |
| RF-079 | 18 unitarias/6 HTTP nuevas | Incluidas en verificador de oficiales, no sumar otra vez |
| Oficiales/Cosmos previo a modo ME | 34 unitarias/12 HTTP,14 unitarias y6 HTTP nuevas en ese cierre | La suite de Cosmos crece de4 a6 conME; no convierte34 en34 casos nuevos |
| Word | 7 lector/consolidación y10 HTTP revisión; HTTP pasa a12 con propuestas | Incorporados en cierre, no volver a sumar7+7 |
| PDF y propuestas | 10 unitarias conjuntas PDF/Word y18 HTTP conjuntas | Incluyen7Word y12 HTTP Word; solo3 unitarias PDF y6 HTTP PDF eran nuevas, más2 propuestas ya incluidas en12 |

Estos resultados proceden de continuidad/contratos y conversación, contrastados con pruebas existentes; el cierre deduplicado aporta la fotografía actual de backend seleccionado. No se proporciona un total histórico inventado de toda la aplicación ni se transforma una prueba con mock en aceptación integrada.

### Migraciones, dependencias y entorno

| Elemento | Estado |
| --- | --- |
| 20261110000000_proteger_tipo_ubicacion_documental | Añadida después del Informe 12; protege coordinación de referencias documentales. No aplicada ni comprobada en PostgreSQL por esta sesión |
| 20261110010000_antecedentes_lai_historicos | Añadida después del Informe 12; AntecedenteLai inmutable con FK/unicidad/procedencia. No aplicada por esta sesión |
| Migraciones de la última ronda | Ninguna |
| Aplicación en otros entornos | No comprobada; no se afirma que una migración local esté desplegada |
| Prisma | validate aprobado históricamente; generate tuvo EPERM de DLL ocupada en rondaLAI. Tipos/delegado se actualizaron, pero regeneración limpia seguía pendiente; no se detuvieron procesos ajenos |
| Lector PDF | Python y pypdf6.10.0; scripts/pdf/requirements.txt, PDF_PYTHON_EXECUTABLE o python enPATH. Copiar scripts al despliegue y ejecutar desde backend. Falta provisionamiento/aceptación del servidor; .env privado no modificado |
| Cosmos ME | COSMOS_AUTH_MODE=ME, COSMOS_AUTH_REQUIRED=true y URL oficial completa COSMOS_AUTH_ME_URL; HTTPS producción. Sin secreto HMAC compartido local ni ámbitos inventados |

Los verificadores protegidos crean/limpian esquema temporal cuando exista TEST_DATABASE_URL exclusiva, distinta de DATABASE_URL operativa, con TEST_DATABASE_CONFIRMED=true. Comandos disponibles: verify:ubicaciones-db-e2e, verify:grupos-db-e2e, verify:lai-historico-db, verify:ubicacion-pendiente-db y verify:bajas-historicas-db. Su existencia no acredita ejecución. Antes de despliegue aplicar/verificar migraciones y regenerar Prisma limpiamente.

## Estado acumulado del módulo al cierre

| Resultado funcional | Estado de implementación | Aceptación |
| --- | --- | --- |
| Restricción de reclasificación de ubicación utilizada | Implementada por política aprobada | Simulada y pendiente persistente |
| Búsqueda/selección de grupo y fotografías | Backend y Frontend conectados | Cliente/HTTP comprobados con dobles; navegador/Cosmos/Storage reales pendientes |
| LAI histórico conservador y selección sin placa | Disponibles por API en alcance documentado | Muestras reales, DB simulada; transacciones/identidad reales pendientes |
| Alta migrada con ubicación pendiente/confirmación | Disponible; exclusivamente global | Simulada; PostgreSQL pendiente |
| Lectura oficial delegada y originales | Disponible con control de cobertura/ámbito | SQL/persistencia y archivos reales pendientes |
| Autenticación oficial ME | Consumidor implementado compatible con contrato HMAC central | Remoto sustituido; configuración/sesión real pendientes |
| Ámbitos actuales y autorización al ejecutar Jobs | No completados | Falta capacidad oficial; no se acredita pérdida de acceso al ejecutar |
| Solicitudes Word/PDF y propuestas/revisión | Disponibles sin aplicar operación al activo | Extracción real y HTTP/dobles; pipeline persistente pendiente |
| Aplicación histórica de traspaso/baja/verificación | Pendiente de contratos/reglas descritos | Ejemplos prueban contratos actuales, no esta capacidad nueva |

## Métricas

La referencia del Informe 9 y12 conserva32 entregables. Se actualizan sus criterios internos sin volver a contar endpoints, RF solapados ni mejoras como entregables nuevos.

| Indicador | Inicio | Cierre |
| --- | --- | --- |
| Implementación completa | 30/32,93,75% | 30/32,93,75% |
| Parciales | 09 y32 | 09 y32 |
| No implementados según matriz de referencia | 0 | 0 |
| Aceptación suficiente | 9/32,28,13% | 9/32,28,13% |

### Criterios afectados del 09

| Criterio de cierre | Inicio → final | Evidencia y pendiente |
| --- | --- | --- |
| JWT/actor/permisos | Implementado → conservado/ampliadoME | Guards y suites; identidad de respuesta oficial enME, sin aceptar encabezados como autoridad |
| Usuario activo/compatibilidad del token | Parcial → consumidorME implementado; aceptación parcial | Código oficial auth/me + CosmosEstadoService/CosmosJwtService y2tests nuevos; falta sesión remota real |
| Fuente de ámbitos efectivos | Pendiente → pendiente | Cosmos no publica aulas/bodegas; ME no las inventa. Requiere servicio oficial o claim vigente por aplicativo |
| Revocación/permiso al ejecutar Jobs | Pendiente → pendiente | Falta consulta de servicio por autorId y política de rechazo/reintento; no guardar Bearer |
| Lectura delegada oficial | Parcial en referencia12 → implementada | ConsultaOficialDelegadaService y política Storage; aceptación persistente pendiente |
| Tipo de ubicación con historia | Decisión pendiente en12 → implementada | Referencias y bloqueos, contrato07/continuidad; migración/PG pendientes |
| Pendientes RF-079 | Decisión pendiente en12 → global aprobada e implementada | Contrato27/29; sin delegación a perfil limitado ni aulas=* por sí solas |
| Tránsito | Se conserva | RF-033–041 y responsabilidades de Módulos Paralelos; no se reescriben en Núcleo |

09 no cumple todos sus criterios: no procede31/32. La ausencia de ámbitos/consulta de servicio no significa que falten JWT, Jobs o Storage: esas piezas existen.

### Criterios afectados del 32

| Subrecorrido | Inicio → final | Criterio todavía no satisfecho |
| --- | --- | --- |
| LAI histórico | Parcial → extracción/revisión/incorporación conservadora y vínculo manual disponibles | Aceptación real y casos de discrepancia fuera de regla conservadora |
| RF-079 | Pendiente en referencia12 → alta/alerta/resolución disponibles | Validación integrada; no completa filas sin identidad fiable |
| Traspaso Word | Solicitud/revisión previas → conservadas y probadas con ejemplos | Soporte/fecha vinculados mediante contrato operativo histórico, aplicación atómica y precedencia |
| Baja PDF | Disponible desde ronda anterior → conservada/reverificada | Soporte/fecha/confirmación aplicada retrospectivamente sin contradecir vigencia ni destruir historia |
| Verificación histórica | Pendiente → fixture/validación y rechazo seguro del alta actual | Importador/revisor separado/regla temporal: no se ha implementado |
| RF-073 | Propuestas en solicitudes → extendidas aLAI | Otros campos/fuentes homologados y aceptación de correspondencias reales |

32 sigue parcial. Los porcentajes cuentan entregables y no representan horas/costo/esfuerzo pendiente. El detalle completo del alcance se conserva en plan/trazabilidad; el informe no inventa otra matriz de32 filas con criterios nuevos.

## Pendientes y motivos

| Pendiente | Responsable de la capacidad/decisión | Qué se necesita y para qué |
| --- | --- | --- |
| Ámbitos oficiales actuales | Plataforma/Cosmos | Aula/bodega e identidad del aplicativo, permisos efectivos y estado de cuenta. Consumir en ME/guard y revalidar descargas |
| Autor de Jobs | Plataforma/Cosmos y contratoJobs | Endpoint autenticado con identidad de servicio y autorId, permisos/ámbitos vigentes y política de rechazo/recuperación; comprobar perder acceso tras encolar |
| Aplicación histórica de traspasos | Contrato Módulos Paralelos + Núcleo; regla funcional | Interfaz exportada con evidencia firmada, fecha efectiva, ambos profesores, conjunto completo e idempotencia/transacción; regla para asignaciones posteriores. No basta mockfirmado |
| Aplicación histórica de bajas | Contrato Módulos Paralelos + decisión funcional | Evidencia entrega/visto bueno, concepto técnico y fecha efectiva respaldada; mostrar ambas fuentes si contradice vigencia. Comando vigente cierra con fecha actual |
| Verificación histórica | Núcleo + regla de precedencia | Archivo/contrato de entrada homologado, todos los estados/ubicación/fecha/revisor cuando requeridos y regla para incompletos/posteriores. Fixture no autoriza una política nueva |
| Soportes institucionales | Proceso institucional | Word firmado; PDF entrega/visto bueno y concepto adjunto. Las muestras disponibles no acreditan esos soportes |
| RF-073 restante | Núcleo con homologación de datos | Propuestas/confirmación en otras fuentes y reglas de serial/marca/código realmente disponibles; no equiparar semejanza con identidad |
| Aceptación persistente | Equipo de pruebas/entorno | Base exclusiva confirmada, Storage/Cosmos reales, concurrencia/rollback/lease/reinicio y archivos/documentos previos intactos |
| Provisionamiento | Despliegue | Python/pypdf, scripts, variablesME si se adopta, migraciones y regeneración Prisma; no se hizo despliegue |

No todo lo pendiente es dependencia externa: el importador de verificaciones y extensiones a otros orígenes requieren trabajo de Núcleo cuando estén definidas sus reglas. Esta ronda termina un bloque coherente y registra esas limitaciones; no presenta el trabajo no hecho como completo.

## Próximos pasos

1. Ejecutar verify:cierre-nucleo-13 y verificadores PostgreSQL protegidos en entorno exclusivo con lectorPDF y muestras disponibles; comprobar rollback real y cambios de ámbito.
2. Activar y aceptar el modo ME contra Cosmos real; publicar fuente de ámbitos y consulta de servicio para autorización al ejecutar Jobs.
3. Acordar y exportar el contrato de incorporación retrospectiva de traspasos/bajas y reglas de contradicción; después vincular soportes/fecha y aplicar con todas las validaciones/atomicidad.
4. Implementar verificación histórica con revisor independiente y precedencia aprobada; mantener el rechazo de campos históricos en alta actual.
5. Ampliar RF-073 sobre datos homologados y validar correspondencias institucionales sin confirmación automática.

## Referencias

Rutas relativas al proyecto:

- backend/Informes/Nucleo/Informe 12 - Núcleo de activos y documentos.md e Informe 9.
- Docs/Planes/02-plan-nucleo-activos-documentos.md; Docs/Nucleo/continuidad-implementacion.md, decisiones-abiertas.md, trazabilidad-rf.md, precedencia-y-depuracion.md y estados-y-transiciones.md.
- Docs/Contratos/25-catalogo-grupos-fotografias.md,26-importacion-lai-historico.md,27-ubicacion-pendiente-migracion.md,28-solicitudes-historicas-traspaso.md,29-lectura-oficial-delegada-cosmos.md,30-solicitudes-baja-propuestas.md y31-lai-sin-placa-ejemplos-historicos.md, CHANGELOG.md.
- backend/src/modules/activos/ubicaciones, grupos-similares, lai, migracion e inventarios-profesores; activos.module.ts; verificaciones/dto/create-verificacion.dto.ts.
- backend/src/platform/auth/cosmos-jwt.service.ts, cosmos-estado.service.ts, ambito-fila-oficial.ts; platform/storage/politica-archivo-cosmos.service.ts; config/environment.ts.
- frontend/src/features/inventarios/components/FotografiasReales.tsx y api/catalogoGrupos.test.ts, archivosTecnicosApi.ts; frontend/src/features/auth/lib/cosmosSession.ts.
- backend/src/modules/activos/lai/lai-sin-placa.spec.ts; backend/test/activos/importacion-lai.e2e-spec.ts, ejemplos-historicos.e2e-spec.ts y fixtures/historicos-ficticios.json.
- backend/scripts/verify-cierre-nucleo-13.cjs, verify-activos-db-e2e.cjs y pdf/extraer_texto.py/requirements.txt; package.json y .env.example.
- Repositorio oficial indicado: C:/Users/ACER/Documents/Software Monitorias/backend/src/auth/auth-token.service.ts, auth.controller.ts, auth.service.ts, auth.types.ts y guards/authentication.guard.ts.

Las cifras reflejan evidencia disponible y ejecución declarada. No se atribuyen firmas, despliegue, cambios de activos institucionales, aceptación Cosmos o pruebas PostgreSQL no realizadas.
