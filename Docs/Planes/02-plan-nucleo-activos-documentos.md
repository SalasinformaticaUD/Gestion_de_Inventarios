# Plan de implementación backend - Núcleo de activos y documentos

## 13/11/2026 — Implementación del 09 cerrada

- [x] Resolver ámbitos de aula y bodega según los permisos y asignaciones vigentes de Cosmos.
- [x] Revalidar cuenta, permiso y ámbito del autor al ejecutar Jobs.
- [ ] Completar aceptación con Cosmos y PostgreSQL en un entorno de pruebas. Véase el [contrato 38](../Contratos/38-cosmos-bodega-y-autorizacion-jobs.md).

La matriz queda en **32/32 implementados y 9/32 con aceptación suficiente**.

## 13/11/2026 — Ámbito de aula del entregable 09

En modo ME, el ámbito de aula se obtiene del responsable vigente publicado por Cosmos y se resuelve al UUID de Inventarios. Implementación y configuración en el [contrato 37](../Contratos/37-cosmos-ambito-aulas.md). Faltan la política de ámbito de bodega, el contrato de consulta del autor de Jobs y la aceptación desplegada. La matriz conserva **31/32 implementados y 9/32 con aceptación suficiente**.

## 13/11/2026 — Cierre de implementación del entregable 32

El alcance aprobado de migración histórica queda implementado. Incluye LAI, verificaciones, traspasos, bajas, mantenimientos, datos técnicos y ubicación pendiente. Las filas ambiguas permanecen en depuración. El [cierre de continuidad](../Nucleo/continuidad-implementacion.md) vincula los recorridos y sus contratos. La implementación pasa a **31/32** y la aceptación suficiente permanece en **9/32**. El 09 sigue pendiente por la fuente oficial de ámbitos y la autorización del autor al ejecutar Jobs.

## 13/11/2026 — Identidad en mantenimientos y expediente técnico histórico

El [contrato 36](../Contratos/36-homologacion-mantenimientos-datos-tecnicos.md) implementa propuestas y revisión auditada en MANTENIMIENTO y HOJA_VIDA_HISTORICA. Falta cotejar las equivalencias del catálogo institucional y ejecutar la aceptación de ambos recorridos. La revisión de Cosmos deja pendiente el contrato de ámbitos y consulta del autor de Jobs. La matriz conserva **30/32 implementados y 9/32 con aceptación suficiente**.

## 13/11/2026 — Avance de homologación del entregable 32

El [contrato 35](../Contratos/35-homologacion-verificaciones-historicas.md) amplía el XLSX técnico de verificaciones con propuestas y vínculo explícito, y documenta el uso del serial para placas repetidas en verificaciones, LAI y solicitudes. La precedencia por fecha y fuente se conserva y se aplica el primer registro como desempate de verificaciones. Tipos, lint focalizado, arquitectura y compilación aprobados. La revisión institucional comunicada indica que actualmente no existe un formato de respaldo para verificaciones. El registro manual de RF-009 es el recorrido de operación. La adaptación de un formato institucional queda condicionada a que aparezca una fuente para el apartado 16.1. Queda pendiente la aceptación funcional y contrastar los demás orígenes y códigos institucionales. La matriz conserva **30/32 implementados y 9/32 con aceptación suficiente**.

## 13/11/2026 — Aplicación histórica del 32 y revisión del 09 en Cosmos

Decisión aprobada en la conversación: traspaso completo atómico si soporte, identidades y fecha concuerdan; conflicto de un bien conserva toda la solicitud para revisión. Baja con fecha respaldada cuando no contradice la vigencia ni la actividad posterior. Verificación con fecha y revisor originales en historial; si existen hechos posteriores, conservar sus efectos. Solo cambia condición operativa y obsolescencia cuando es la última y es compatible. Implementación y condiciones del [contrato 34](../Contratos/34-aplicacion-historica.md).

| Criterio | Inicio | Cierre y evidencia |
| --- | --- | --- |
| 32 · Aplicación histórica de traspaso | Pendiente | Ruta implementada con validación de conjunto, bloqueo y transacción serializable. Verificación funcional diferida |
| 32 · Baja histórica con fecha efectiva | Pendiente | Ruta implementada con diagnóstico y rechazo de vigencia o actividad incompatible. Verificación funcional diferida |
| 32 · Verificación histórica en historial | Antecedente documental en staging | Consolidación incorpora el evento al bien, conserva procedencia y protege estados posteriores. Verificación funcional diferida |
| 32 · Homologación y depuración | Parcial | Permanece el alcance anterior de RF-073 para otros orígenes y casos institucionales con identidad ambigua |
| 09 · Fuente de ámbitos y consulta de Jobs | Pendiente | Revisión local de Software Monitorias. auth/me devuelve identidad, cuenta activa y permisos; no publica aulas/bodegas de Inventarios. La credencial de Monitores protege aprovisionamiento de Monitores y no ofrece autorización por autor para Jobs de Inventarios |

Tipos y límites de arquitectura comprobados. Pruebas funcionales reservadas para el cierre por solicitud del usuario. Sin migración nueva. RF-046–048 y RF-050–052 avanzan en aplicación histórica con evidencia pendiente. RF-078 y RF-081 conservan confirmación y procedencia; RF-073 mantiene sus límites de homologación. Los demás recorridos y entornos conservan su estado de aceptación.

Métrica inicial y final: 30/32 implementados y 9/32 con aceptación suficiente. Se registran los tres subcriterios operativos implementados. El 32 sigue parcial por homologación y depuración restantes. La ejecución persistente queda pendiente. El 09 sigue parcial por las dos capacidades de Cosmos señaladas.


## 13/11/2026 — Entregable 32, diagnóstico temporal y verificación documental

Implementado el diagnóstico por bien en preparación de traspasos y bajas. Compara la fecha efectiva confirmada con vigencia registrada, responsables al corte y hechos posteriores o simultáneos. Expone procedencia de asignaciones, verificaciones y estados de baja. Se incorpora también VERIFICACION_HISTORICA v1 como antecedente documental por el flujo existente de Importaciones. Conserva estados, revisor histórico, actor, fecha y procedencia y revalida los datos antes de consolidar. Véase [contrato 33](../Contratos/33-diagnostico-temporal-verificaciones-documentales.md).

| Criterio | Inicio | Estado al cierre |
| --- | --- | --- |
| 32 · Diagnóstico temporal para decidir aplicación | Pendiente | Implementado en consulta. Pruebas funcionales pendientes |
| 32 · Importación documental de verificaciones históricas | Pendiente | Adaptador implementado y registrado. Aceptación pendiente |
| 32 · Aplicación retrospectiva operativa | Pendiente | Falta decisión de precedencia y contrato operativo de aplicación |
| 32 · Aceptación persistente | Parcial | Parcial. Ejecución diferida al cierre |
| 09 · Autorización y ubicaciones | Parcial | Pendientes ámbitos oficiales y autorización al ejecutar Jobs |

RF-046/047 y RF-050/051 incorporan diagnóstico de los hechos registrados. RF-073 conserva el alcance previo de propuestas. La fuente nueva exige identidad exacta. RF-076/078/081 reutilizan staging, confirmación y auditoría con procedencia de la verificación documental. No se cierran los criterios operativos de RF-048/052 ni la aplicación de verificaciones al historial del elemento. Tipos comprobados, sin ejecución de pruebas en esta ronda y sin migración nueva.

Métricas de referencia y cierre: **30/32 implementados y 9/32 con aceptación suficiente**. Los nuevos subcriterios del 32 quedan registrados sin reclasificar el entregable completo.


## 13/11/2026 — Entregable 32, soporte y fecha efectiva de solicitudes históricas

Nuevo PATCH /api/v1/solicitudes-historicas/{traspasos|bajas}/:id/soporte. Administrador global, autor de la solicitud y archivos propios. Reutiliza Storage y los tipos TRASPASO, BAJA y EVIDENCIA. El operador confirma la revisión documental y su fecha efectiva con zona y justificación. El original conserva su fecha y su huella. Preparación distingue faltantes documentales satisfechos y pendientes, incluido concepto técnico separado en baja, y conserva el bloqueo de aplicación histórica. Revisión y auditoría en una transacción, idempotente en reintentos equivalentes. Contrato [32](../Contratos/32-soporte-solicitudes-historicas.md).

| Criterio de matriz | Inicio | Cierre y evidencia |
| --- | --- | --- |
| 32 · Vincular soporte y confirmar fecha efectiva en solicitud | Pendiente | Implementado para traspaso y baja. 11 casos HTTP nuevos con dobles y 18 regresiones aprobadas |
| 32 · Aplicar antecedentes con precedencia temporal | Pendiente | Pendiente. Falta contrato y regla para efectos sobre asignaciones y vigencia posteriores. Verificaciones históricas siguen sin importador |
| 32 · Aceptación persistente | Parcial | Parcial. Dos escenarios nuevos con PostgreSQL y Storage real preparados. Runner detenido antes de conectar |
| 09 · Autorización y ubicaciones | Parcial | Parcial. Se reutiliza el guard global y continúa pendiente la fuente oficial de ámbitos y la revalidación en Jobs |

Trazabilidad: RF-046/047 y RF-050/051 ganan revisión documental de la solicitud histórica, sin acreditar aplicación formal. RF-048/052 conservan sus criterios operativos. RF-081 incorpora fecha efectiva, archivo, huella, justificación y actor de revisión separados del origen original. Las pruebas nuevas están en test/activos/solicitudes-soporte.e2e-spec.ts. verify:solicitudes-soporte pasó 29 casos HTTP; tipos, lint, build, Prisma validate y generación limpia del cliente pasaron. La migración 20261113070000_revision_soporte_solicitud_historica añade la revisión y FK, sin aplicación en esta ronda. verify:solicitudes-soporte-db requiere base exclusiva confirmada. La verificación real de firma depende de la revisión humana del soporte aportado.

Métricas iniciales y finales: 30/32 implementados (93,75 %) y 9/32 con aceptación suficiente (28,13 %). Se actualiza el subcriterio documental del 32 y se conserva el estado parcial del entregable. El Informe 13 permanece como registro de su fecha de corte.


## Estado final del Informe13 — 11/11/2026

Informe guardado en backend/Informes/Nucleo/Informe 13 - Núcleo de activos y documentos.md, responsable Edwin Alejandro Orjuela Olarte según declaración. Consolida todos los avances desde Informe12; no asigna actividades antes de4:38p.m. ni distribuye cambios por franjas sin evidencia. Turnos declarados10/11 16–20 y11/11 06–10, total8horas; pruebas/cierre no se retrofechan.

Estado más reciente supera notas anteriores de incompatibilidad de consumidor: COSMOS_AUTH_MODE=ME autentica directamente mediante auth/me oficial y deriva identidad/permisos actuales sin JWT_SECRET ni JWKS previo. Predeterminado JWKS se conserva. En ME, ámbitos vacíos porque el contrato oficial no los publica; no se infieren de headers/dependencia. Ámbitos efectivos y consulta de servicio por autorId para Jobs siguen pendientes. No aceptación Cosmos vivo.

Último cierre reproducible verify:cierre-nucleo-13:127 unitarias/14archivos únicos y66 casos/8archivos de configuraciónE2E (59HTTP con dobles,7servicios ficticios sinHTTP). Total193casos únicos de esta selección, no de todo el backend;16nuevos de última ronda. Las repeticiones focales no se suman. Tipos/lint/build aprobados; DB protegido rechazado antes de conectar. Sin migraciones nuevas/aplicadas en esta ronda. Informe registra las2migraciones de rondas posteriores al12 y aceptación pendiente. No pruebas Frontend nuevas.

Matiz de matriz: 09 parcial→parcial (ME implementado, fuente de ámbitos/Jobs/aceptación pendientes);32 parcial→parcial (RF-073 LAI y pruebas ficticias añadidos, no aplicación histórica nueva). Las otras30filas se conservan de la referencia, no se reauditan íntegramente ni se reclasifican por este cierre. Inicial/final30/32 y9/32. Persisten vinculación de soportes/fecha/aplicación histórica, reglas de verificaciones y aceptación persistente indicadas con responsables en Informe13. No se declara completado todo el alcance solicitado.


## 11/11/2026 — Cierre previo a Informe13: LAI sin placa y ejemplos ficticios

Contrato31 amplía RF-073 a LAI: GET propuestas por literales no calculados y aula, sin confirmar; revisión existente admite elementoId solo sin placa, obtiene snapshot bajo bloqueo y audita actor/justificación. Consolidación revalida placa y regla temporal, conserva original y antecedentes posteriores. Cinco unitarias y2HTTP nuevas con datos ficticios/dobles; suite LAI ahora10HTTP. No cambia política histórica ni se cierra RF-073 global.

Se preparan ejemplos explícitamente ficticios de traspaso con soporte declarado/fecha, baja y verificación (revisor distinto de importador). Siete pruebas de servicios bajo configuración E2E, SIN HTTP, validan orquestación normal/fechas/pendientes, no replay nuevo ni autenticidad de firma ni rollback persistente. Alta de verificación actual rechaza campos históricos explícitos para no ignorar fecha/revisor silenciosamente. No hay importador histórico completo de verificaciones. Traspaso/baja siguen sin API interna exportada para replay y sin política que permita reescribir hechos posteriores: no se copia su lógica ni se aplica baja con reloj actual como si fuera histórica.

Cosmos contrastado directamente: sesión cliente transmite tokenAcceso opaco; emisor Software Monitorias HMAC y auth/me reconsulta cuenta ACTIVA/permisos/modulos, sin aulas/bodegas. Inventarios espera JWKS/issuer/audience. No hay autenticación de servicio por autorId con permisos/ámbitos de Inventarios ni revocación individual de sesiones identificada. El adaptador configurado no resuelve esas incompatibilidades. Mantener criterios09 parciales; no guardar tokens en Jobs.

Runner verify:cierre-nucleo-13 deduplica archivos de cinco verificadores e incluye nuevos casos. Informe13 detalla resultados finales, históricos y repetidos sin sumarlos como nuevos. Tipos/lint/build comprobados; verify:bajas-historicas-db rechazó antes de conectar por falta de base exclusiva. No migraciones nuevas ni aplicación de las previas. Métricas30/32 y9/32 conservadas, matriz original referenciada en Informe9/12. No hay aceptación real PostgreSQL/Cosmos por estas pruebas.

Este bloque termina coherente y se redacta Informe13 con todos los avances desde Informe12 a nombre de Edwin Alejandro Orjuela Olarte según declaración del responsable. Persisten tareas internas/externas indicadas en el informe; no se declara completado todo el09/32 ni se asignan cambios a horas sin evidencia.


## 11/11/2026 — Entregable 32, bloques baja PDF y RF-073 acotado

Bloque baja: implementados lector Python/pypdf real y especialización del recorrido de solicitudes Word para SOLICITUD_BAJA_HISTORICA; POST /solicitudes-historicas/bajas/archivos/:archivoId, GET preparación, PATCH vínculo y decisiones/consolidación genéricas existentes. PDF real comprobado visual/textualmente: 1bien placa2022112200000/cantidad1, Portatil DELL vostro14300, responsable JAIME ANTONIO BENITEZ, fecha03/11/2026, aprobación28/09/2023 distinta, concepto referenciado Alexander Diaz / Juan Duarte y observaciones completas. Conserva original/SHA/página/tabla/fila, texto, actor/auditoría y solicitud PENDIENTE_EVIDENCIA. No cambia vigencia/responsabilidad/ubicación, no usa nombres como soporte firmado. Reimportación conserva solicitud, cantidad no unitaria/tabla no reconocida queda pendiente. Contrato30 detalla límites y ejecución.

Dependencia nueva de ejecución: Python+pypdf6.10.0, scripts/pdf/extraer_texto.py y requirements.txt, PDF_PYTHON_EXECUTABLE o python en PATH. Runtime local ya disponible; no se instaló biblioteca ni se cambió paquete npm, ni hubo migración. Dependencia debe provisionarse en servidor y conservar scripts al desplegar. Sin lector retorna503; no se inventa extracción ni OCR.

Bloque RF-073: GET .../{traspasos|bajas}/:id/registros/:registroId/propuestas para filas sin placa. Propuestas por tokens de nombre/descripción disponibles, límite50 explorados/10devueltos, criterios explícitos y orden estable. No escribe ni confirma. PATCH vínculo humano con justificación revalida, audita y conserva fuente; consolidación vuelve a comprobar. Con placa exige vía exacta; no se aproximan identidades silenciosamente. Marca/serial/código/ubicación no homologados no se inventan, otros adaptadores sin cambios: RF-073 general sigue parcial.

Archivos: leer-solicitud-baja.ts, solicitudes-baja.service/controller.ts, revision-bajas.service.ts; reutilización mínima en solicitudes-traspaso.service.ts/revision-traspasos.service.ts/controller; registro activos.module.ts, tests PDF/HTTP y PG, runner protegido --baja-historica, package.json. verify:bajas-historicas:10 unitarias aprobadas (3PDF nuevas,7Word regresión),18 HTTP aprobadas (6bajas nuevas,12Word de las que2RF-073 nuevas). Lector/archivos reales; DB/Storage/JWT criptográfico simulados según suite, idempotencia probada solo simulada. Tipos/lint/build aprobados. verify:bajas-historicas-db rechazó antes de conectar por falta de base exclusiva confirmada; un escenario PostgreSQL preparado, no ejecutado. No se atribuye vigencia/rollback persistente a mocks. Aceptación integrada de Jobs/Storage/Cosmos/DB pendiente.

Matriz del Informe9:32 parcial→parcial, aceptación parcial→parcial;09 sin cambio. Métricas inicial/final30/32 y9/32, no nueva fila completa. La antigua ausencia de lector PDF queda superada. Subrecorridos disponibles: LAI histórico conservador, ubicación pendiente RF-079, Word solicitud/revisión, PDF solicitud/revisión y propuestas sin placa acotadas; no equivale a aplicación histórica ni migración completa. Faltan evidencias firmadas/entrega/visto bueno/concepto técnico, fechas efectivas respaldadas y contrato de replay que preserve hechos posteriores y evite bajas contradictorias; traspaso requiere conjunto atómico. Verificaciones históricas sin muestra suficiente, RF-073 en otras fuentes/campos y aceptación persistente siguen pendientes. Próximo paso: ejecutar verify:bajas-historicas-db con base exclusiva y lector provistos; obtener soportes/fecha y acordar replay con Módulos Paralelos, sin copiar su lógica ni alterar vigencia por solicitud.


## 11/11/2026 — Revisión de solicitudes de traspaso y contraste real de Cosmos

Bloque coherente completado: selección explícita/auditada de bienes y de dos profesores existentes, más consulta de preparación de la solicitud Word. Nuevo RevisionTraspasosService, ampliación de SolicitudesTraspasoController, revalidación bajo bloqueo en consolidación y test HTTP revision-traspasos.e2e-spec.ts. Rutas PATCH /solicitudes-historicas/traspasos/:id/registros/:registroId/vinculo, PATCH /:id/responsables y GET /:id/preparacion. Requiere administrador global e importación propia; actor sale de JWT. Originales/personas literales no se editan. Una revisión nueva reinicia decisiones; revisión idéntica no duplica auditoría. No admite bien seleccionado cuya placa contradiga la original, ni duplicar elemento en otra fila. Si no hay placa, admite selección expresa con justificación; no constituye propuesta aproximada automática ni cierre global RF-073. Revalida placa al consolidar y al consultar preparación; una ambigüedad nueva invalida vínculo automático, selección manual queda distinguida. Cambios de responsables prohibidos tras incorporar alguna fila; nunca cambian responsabilidad del activo.

La solicitud conserva operacionAplicada=false. Faltantes explícitos: evidencia firmada verificada, fecha efectiva confirmada, responsables/bienes por resolver y contrato de aplicación histórica. No hay endpoint vacío de aplicar ni vinculación falsa del original sin firmas. El servicio operativo de traspasos no está publicado en interfaz interna y exige condiciones actuales; no se importa clase privada ni se repiten sus escrituras. Para aplicar el conjunto falta soporte firmado, fecha efectiva respaldada y contrato de replay que preserve hechos posteriores y atomicidad del conjunto. No se verificó rollback PostgreSQL.

Cosmos revisado nuevamente, sin cambios a su repositorio: Software Monitorias/backend/src/auth/auth-token.service.ts sign/verify usa secreto HMAC; auth.controller.ts GET auth/me pasa por authentication.guard.ts, que consulta findAuthenticatedUser (estado ACTIVA) y reconstruye roles/permisos de BD. No hay blacklist/jti/revocación individual identificada ni consulta de servicio por autorId con ámbito Inventarios. Frontend Inventarios/features/auth/lib/cosmosSession.ts conserva tokenAcceso opaco y cosmosRequestHeaders lo envía como Bearer; x-cosmos-user-id y x-cosmos-aulas no sustituyen autorización. Inventarios CosmosJwtService exige JWKS/issuer/audience y obtiene actor sub; solo después llama CosmosEstadoService mediante COSMOS_AUTH_ME_URL. El token emitido hoy por el login HMAC no satisface ese contrato JWKS. Configurar la URL no traduce el token ni acredita integración. /auth/me tampoco publica aulas/bodegas: permisos se intersectan, ámbitos siguen claims previos, no se acredita revocación de ámbito en vivo. Se mantiene parcial, sin copiar secretos ni persistir Bearers en Jobs.

Contrato requerido de Plataforma: emisión compatible con validación Inventarios y ámbitos efectivos para el aplicativo, o cambio oficial del contrato de autenticación; consulta autenticada por identidad de servicio+autorId para verificar cuenta/permiso/ámbito antes de ejecutar y política de rechazo/reintento. Encolado→revocado→ejecución sigue pendiente y no se reporta simulado como aceptación. El contraste es estático; no se probó sesión real.

Comprobaciones de esta ronda: verify:solicitudes-traspaso:7 unitarias lector/consolidación (DOCX real con57 bienes y solicitud23/04/2025) y10 HTTP nuevas aprobadas, servicios/guards/config pública reales con persistencia y criptografía sustituidas. verify:oficiales-delegados:34 unitarias y12 HTTP aprobadas (incluye RF-079); verify:ubicaciones-tipo aprobado. Tipos/lint completo/build aprobados. verify:ubicacion-pendiente-db rechazó antes de conectar por falta de TEST_DATABASE_URL exclusiva y TEST_DATABASE_CONFIRMED=true. No migraciones ni nuevas dependencias. Los escenarios de aula/mixto/descarga/cambio de ámbito son simulados, no SQL/PostgreSQL real. La decisión RF-079 exclusivamente global permanece cerrada y cumple los guards/servicio existentes.

No se inicia el siguiente bloque grande antes de cerrar continuidad: PDF de baja suministrado disponible, lector/incorporación aún pendientes de implementación interna; no alegar muestra ausente. RF-073 propuestas aproximadas siguen pendientes (selección expresa incorporada aquí solo en solicitudes Word). Verificaciones históricas carecen de muestra suficiente/regla temporal; aplicación histórica de baja/traspaso requiere soporte/fecha/precedencia propios. Próximo bloque: lectura del PDF y solicitud revisable sin alterar vigencia; después propuestas sin placa. Sin nuevas aplicaciones a activos.

Matriz original consultada en backend/Informes/Nucleo/Informe 9 - Núcleo de activos y documentos.md. Inicial/final30/32 implementación (93,75%) y9/32 aceptación (28,13%). 09 parcial→parcial: JWT/actor/permisos y lectura delegada implementados con evidencia simulada, RF-079 decidido, compatibilidad Cosmos/ámbitos y revalidación Jobs pendientes, aceptación real no satisfecha. 32 parcial→parcial: revisión de identidad Word implementada y HTTP comprobado con dobles; no equivalen a aplicar57 traspasos, falta PDF/otras fuentes y aceptación persistente. No se cierra una fila ni se duplica entregable por endpoints nuevos. Cambios preservan el resto del repositorio.


## 11/11/2026 — Entregable 09: lectura delegada, Cosmos oficial y RF-079 decidido

Contrato [29](../Contratos/29-lectura-oficial-delegada-cosmos.md). Nuevas consultas /inventarios-profesores/consulta/:id/filas y /original/descarga con INVENTARIO_CONSULTAR. SQL filtra placa exacta/única y aula actual antes de contar/paginar, misma instantánea, orden estable. Original solo si todas sus filas/versions están autorizadas y hay cobertura de staging→publicación; sin cobertura/mixto/indeterminado reserva global. Storage genérico revalida también, evitando eludir con autoría/UUID. No cambia gestión, publicación, conciliación ni instantáneas.

Cosmos identificado por el usuario en C:/Users/ACER/Documents/Software Monitorias. GET /auth/me reconsulta ACTIVA y roles/permisos vía AuthenticationGuard/AuthService.findAuthenticatedUser. Adaptador adicional COSMOS_AUTH_ME_URL consume ese contrato tras verificar JWT, falla cerrado al rechazar/caer/discordar identidad y reduce permisos/administrador a vigentes. No se copian secretos ni se cambia Cosmos. No afirmar integración terminada: proveedor actual HMAC frente a JWKS Inventarios, sin ámbitos de Inventarios; falta contrato compatible. Endpoint no ofrece revocación individual de sesiones ni consulta por autorId con credencial de servicio para workers. No se guardan Bearers en Jobs; revalidación antes de ejecutar sigue pendiente.

RF-079: decisión APROBADA Y CERRADA, consulta/resolución por recorrido de migración exclusivamente administradores globales. No queda pendiente delegarla a encargados ni aulas=*. La prueba y código actuales confirman rechazo a limitado; consulta de alertas/importaciones conserva guard global. Esto supera preguntas históricas de delegación, sin modificar el alta manual ni lectura genérica de inventario global.

| Criterio del 09 | Implementación/evidencia actual | Aceptación |
|---|---|---|
| JWT, actor y permisos | Existentes; CosmosJwtService/guards y pruebas HTTP focales | Parcial, no JWKS oficial real |
| Usuario activo/permisos actuales en HTTP | Adaptador /auth/me configurable y 4 pruebas fetch sustituido | Parcial; compatibilidad HMAC/JWKS y ámbitos sin resolver |
| Revocación entre encolar y ejecutar | No implementada: falta consulta oficial por autorId/credencial servicio y contrato de sesión revocada | Pendiente, caso Job no ejecutado |
| Lectura delegada oficial por aula | ConsultaOficialDelegadaService/controller + helper ambito-fila-oficial; 10 unitarias y6 HTTP nuevas | Simulada, PostgreSQL/archivo real pendientes |
| Original mixto/cambio de ámbito | Política Storage compartida con consulta, prueba simulada de cambio; cobertura conservadora de todo staging | Parcial, concurrencia/persistencia pendientes |
| Pendiente ubicación RF-079 | Política global decidida; service/guards actuales y18 unitarias+6 HTTP reejecutadas | Parcial persistente, decisión cerrada |
| Restricción de tipo de ubicación con historia | Implementación previa conservada; no se revalida ni atribuye pruebas previas a esta ronda | Aceptación persistente previa pendiente |

Resultados actuales: 34 unitarias (14 nuevas) y12 HTTP (6 nuevas) aprobadas. Tipos/lint/build aprobados. Sin migración/dependencia, sin cambios de Frontend o repositorio Cosmos. No se verificó PostgreSQL ni Cosmos vivo; no se acredita cuenta revocada durante Job. Métrica inicial/final 30/32 y9/32; NO31/32 porque 09 sigue parcial. 32 sin reclasificación: fuentes/revisión histórica pendientes conservadas. Matriz base localizada en backend/Informes/Nucleo/Informe 9 - Núcleo de activos y documentos.md; no se reescribe el informe histórico.


## 11/11/2026 — Solicitud histórica Word: bloque parcial con cierre de continuidad

Contrato [28](../Contratos/28-solicitudes-historicas-traspaso.md). POST /solicitudes-historicas/traspasos incorpora DOCX propio autorizado en Importacion/RegistroImportacion existentes, por autor/SHA idempotente, tabla/fila y originales conservados. 57 bienes distintos y solicitud 23/04/2025 comprobados con muestra real. Consulta/decisiones/Jobs/consolidación genéricos disponibles para coincidencias exactas; consolidar registra PENDIENTE_EVIDENCIA y operacionAplicada=false, no cambia ubicación/responsabilidad/vigencia. Personas permanecen literales y fecha efectiva no inferida. Clasificación candidata de responsabilidad, no movimiento físico. No se utiliza original sin firmas como soporte firmado.

Archivos: migracion/leer-solicitud-traspaso.ts, solicitudes-traspaso.service.ts, solicitudes-traspaso.controller.ts y solicitudes-traspaso.spec.ts; registro en activos.module.ts. Sin migraciones ni cambios Plataforma/paralelos/Frontend. Siete tests aprobados: lectura real 57 bienes/fecha/personas/procedencia, secciones ausentes, XML/tamaño, consolidación sin escrituras y revalidación/actor simulados. Tipos/lint/build aprobados. Falta verificación HTTP, idempotencia/rollback persistentes; no se ejecutó base operativa ni PostgreSQL.

Bloque NO completo: falta resolución expresa de personas/correspondencias, vínculo autorizado de soporte y estado de preparación. CrearTraspaso exige responsable actual y bienes vigentes; aplicación requiere evidencia firmada/fecha efectiva, todos los bienes en una transacción. Servicio operativo no publicado en interfaz interna exportada: no se conecta clase privada ni se reproduce su lógica. Falta contrato/regla de replay que preserve hechos posteriores. La confirmación de staging no aplica operación.

Por reserva de cierre se termina aquí antes de iniciar bajas. PDF GIF-PR-001-FR-001 Baja portatil (1).pdf ya suministrado y disponible, pero no leído/procesado ni contabilizado en pruebas de esta ronda; no seguir registrándolo como muestra ausente. Próximo bloque: completar revisión/selección de traspaso y pruebas HTTP/persistentes; luego lector PDF y solicitud pendiente, sin aplicar baja sin evidencia/fecha/regla. No afirmar un bien extraído del PDF hasta comprobarlo.

Matriz: 32 parcial→parcial, aceptación parcial→parcial; criterio exige conjunto de orígenes históricos y preservación con evidencia integrada, no cumplido. 09 sin cambio por este bloque; conserva decisiones de delegación sobre null, usuario activo/revocación y validaciones reales. RF-043–048 aportan evidencia parcial de incorporación, sin verificar aplicación histórica; RF-050–052 sin avance de implementación. Inicial/final 30/32 implementación, 9/32 aceptación suficiente. La matriz no se reclasifica por pruebas unitarias. Se mantienen avances anteriores LAI y RF-079 sin declarar cerrado el 32.


## 11/11/2026 — RF-079: pendiente de ubicación y confirmación global

Implementado Backend, contrato [27](../Contratos/27-ubicacion-pendiente-migracion.md). ELEMENTO_MIGRACION v1 se registra en el pipeline existente: original autorizado, mapeo explícito nombre/placa, validación, revisión/confirmación genérica y consolidación de seleccionadas. Incorpora ubicación null con procedencia, historial, observación, alerta global y auditoría en transacción de fila. No modifica estado físico/enumeración ni asigna responsabilidad; alta manual conserva ubicación obligatoria. Nombre/placa obligatorios en esta versión; sin placa queda INCOMPLETA, placa existente EN_CONFLICTO y duplicados de archivo DUPLICADA.

POST /api/v1/elementos/migracion/registros/:registroId/ubicacion confirma con justificación y JWT administrador. Bloquea elemento y ubicación vigente, revalida null/sin períodos/estado/vigencia, crea asignación con origen/actor/fecha, resuelve alerta y audita atómicamente. Repetición mismo destino devuelve original, otro destino o cambio posterior da conflicto. SHA/coordenada e identidad estable protegen reimportación; bloqueo asesor serializa mismo origen. LAI revisado que completa null seguro también resuelve alerta en su transacción. No se alteran períodos previos ni estados/responsables.

Código nuevo: backend/src/modules/activos/migracion/ubicacion-pendiente.service.ts y controller.ts, spec unitario, test/activos/ubicacion-pendiente.e2e-spec.ts y ubicacion-pendiente.db.e2e-spec.ts. Registro en activos.module.ts; ajuste puntual de ubicacion-historica.service.ts y mock de pipeline LAI. Comandos nuevos verify:ubicacion-pendiente y verify:ubicacion-pendiente-db; selección focal añadida al runner protegido conservando modos previos. Sin migración, dependencia ni cambio Frontend/Plataforma.

Resultados actuales: 18/18 unitarias nuevas y 6/6 HTTP nuevas; regresión LAI 54/54 unitarias + 8/8 HTTP. Guards/filtro/servicios reales con criptografía JWT y persistencia sustituidas según suite. No acreditan concurrencia/rollback reales. Tipos, lint completo y build aprobados. Runner DB rechazó antes de conectar por faltar TEST_DATABASE_URL exclusiva y TEST_DATABASE_CONFIRMED=true; tres casos persistentes preparados y omitidos (concurrencia y dos rollbacks), sin uso de base operativa. Sin nueva ejecución de pilotos/migraciones ni aceptación navegador.

La antigua propuesta de agregar PENDIENTE_DE_UBICACION al estado físico queda superada para este recorrido por la instrucción de reutilizar modelo: null + procedencia explícita y alerta. No se habilita acceso nuevo a perfiles finitos. Pendiente exacto del 09: decidir si usuario no administrador acotado por aula puede ver/reclamar registros sin aula y confirmar hacia sus aulas, con qué cola/origen y permiso; actualmente denegado. Lectura global de inventario por aulas=* conserva contrato, pero no otorga confirmación/importación global. También permanecen usuario activo/revocación durante worker, autorización delegada de fuentes oficiales y aceptación persistente de políticas anteriores.

32 avanza en RF-079 para filas con identidad exacta sin cerrar el entregable: faltan orígenes históricos verificaciones/traspasos/bajas con muestras y reglas de identidad/fecha efectiva, tratamiento seguro de filas sin placa, conexión de este recorrido al cliente y aceptación real de LAI/migración. No se inventan adaptadores vacíos. Próximo paso: habilitar base exclusiva y ejecutar verify:ubicacion-pendiente-db y verify:lai-historico-db; aceptación de pipeline/Jobs/Storage/Cosmos y cliente por separado. Persiste condición anterior de regeneración limpia de Prisma al liberar DLL, no repetida ni declarada resuelta ahora. Inicial/final 30/32 implementados y 9/32 aceptación suficiente; sin reclasificar filas de matriz.


## 10/11/2026 — LAI histórico: incorporación Backend conservadora

Implementado el recorrido LAI_HISTORICO con original autorizado, copia de lectura, mapeo explícito 306, staging, revisión por fila, confirmación y consolidación usando Importaciones/Jobs existentes. Contrato [26](../Contratos/26-importacion-lai-historico.md) describe API, opciones, fechas y límites. Nuevos archivos en backend/src/modules/activos/lai: fecha-lai-historico.ts, inspeccionar-lai-historico.ts, plan-ubicacion-historica.ts, ubicacion-historica.service.ts, importacion-lai.service.ts, revision-lai.service.ts e importacion-lai.controller.ts; registro en activos.module.ts. Schema incorpora AntecedenteLai y migración 20261110010000_antecedentes_lai_historicos; guard de tipo de ubicación contempla esos antecedentes. No se modifica Plataforma, consumidores ni Frontend.

F147 del original real es serial Excel 46218, 15/07/2026; D3 es aprobación de plantilla, distinta. Revisión confirma significado físico e instante efectivo, corrige fecha solo con respaldo/autoría. Original/sha/coordenadas/literales se preservan. Identidad exacta única; estados y personas no se infieren. Incorpora/corrobora períodos sin sobrescribir posteriores; existencia puede anteceder al alta informática. Ubicación actual solo se completa si es nula y segura; nunca resuelve tránsito/novedad ni cambia responsabilidad.

Ejecución: npm run verify:lai-historico aprobó 54 unitarias en 4 suites (37 nuevas) y 8 HTTP nuevas. Archivo institucional/lector/adapter/revisión reales; DB, lease y almacenamiento sustituidos; worker reenviado al lector inline en tests. Tipos, lint completo, build, Prisma validate y sintaxis del runner aprobados. Pruebas cubren fechas, preservación posterior, discrepancias, corrección respaldada, duplicados, reejecución y rollback simulado. verify:lai-historico-db rechazó antes de conectar por faltar TEST_DATABASE_URL exclusiva y TEST_DATABASE_CONFIRMED=true. Seis pruebas PostgreSQL preparadas y omitidas, sin aceptación persistente ni migración aplicada. Prisma generate falló EPERM sobre DLL ocupada: tipos/delegado actualizados, regeneración limpia pendiente al liberarse el motor. No se detuvieron procesos ajenos ni se usó base operativa.

Lector compartido falla con MergeValue.toString en celdas combinadas nulas del 306. Núcleo ofrece copia normalizada descargable tras validar original, sin cambiar Plataforma. Verifica copia contra original y SHA en consolidación. Coordinar corrección upstream; copia no sustituye evidencia original. Trabajo completado no significa todas las filas exitosas: revisar conteos/diagnósticos reales de previsualización.

Pendientes concretos: RF-079 no tiene cerrado estado explícito frente a ubicación nula ni alcance limitado; no se implementa alta pendiente/alerta. 09 mantiene usuario activo/revocación en worker, lectura delegada de fuentes oficiales y ámbitos indeterminados: JWT/Jobs/Storage existen, falta contrato/decisión específica, no infraestructura genérica. Verificaciones históricas carecen de muestra independiente con fecha y estados completos. Traspaso DOCX 306 GIF-PR-005-FR-008 tiene fecha de solicitud y personas, sin prueba de firma/fecha efectiva ni correspondencia cédula/correo→Profesor; no usar el comando vigente para reescritura histórica. No se encontró muestra de baja en directorio institucional/repo inspeccionados ni regla de fecha efectiva para replay. No se crean adaptadores vacíos.

Próximo paso del bloque: liberar motor y regenerar Prisma; habilitar PostgreSQL exclusivo confirmado y ejecutar verify:lai-historico-db; después aceptación HTTP con Storage/Cosmos/Jobs reales y cliente. No iniciar otro origen hasta muestra/reglas de identidad y efecto histórico. Inicial y final 30/32 implementados y 9/32 con aceptación suficiente; 09 y 32 siguen parciales. No se cierran filas ni se atribuye aceptación a simulaciones.


## Avance 10/11/2026 — Catálogo autorizado de grupos/fotografías

Implementado y conectado en Frontend el catálogo paginado de grupos similares por nombre y sus fotografías consultables, conforme al contrato 25. Consulta previa a conteo/paginación por ámbito completo, propiedad de archivo, grupos vacíos/multiámbito y enlaces compartidos. Seleccionar solo consulta; creación, carga/asociación y descarga existentes se conservan. No se amplían permisos ni se modifica la política de Storage.

Evidencia: 24 unitarias backend (16 nuevas), 11 E2E HTTP nuevas con simulaciones, Frontend 221/221 (14 nuevas), tipos/lint/build correctos. Seis casos PostgreSQL preparados/omitidos, runner rechazó antes de conectar por falta de TEST_DATABASE_URL exclusiva confirmada. Aceptación navegador/API/Cosmos/Storage real pendiente. Sin migraciones o dependencias nuevas. La fotografía compartida ya estaba contabilizada como implementada: inicial/final 30/32 implementación, 9/32 aceptación; no se marca una fila nueva ni aceptación general. 09 y 32 sin cierre adicional.

## Avance 10/11/2026 — Política de tipo de ubicación, entregable 09

Implementada la decisión funcional aprobada: una ubicación con referencias de negocio conserva tipo; una sin uso admite corregirlo. PATCH permite renombrado y mismo tipo, rechaza íntegramente reclasificaciones prohibidas con 409 UBICACION_TIPO_CON_REFERENCIAS, conserva JWT/administración global/auditoría y consulta referencias actuales, históricas y documentales persistentes. Contrato 07 y decisiones detallan el alcance. No se exige ni incorpora selector Frontend de reclasificación.

Evidencia ejecutada: 17 unitarias focales (10 nuevas), 8 E2E HTTP nuevas con persistencia simulada, build/tipos/lint correctos. Migración 20261110000000_proteger_tipo_ubicacion_documental y 12 pruebas PostgreSQL preparadas; no aplicadas/ejecutadas por falta de TEST_DATABASE_URL exclusiva confirmada. Es condición del cierre persistente probar referencias y carreras con el comando verify:ubicaciones-db-e2e. No se marca aceptación por estas simulaciones.

El acuerdo de cambio de tipo deja de ser una decisión abierta, pero 09 sigue parcial por usuario activo/revocación, lectura delegada de fuentes oficiales por aula, ámbitos indeterminados de migración y aceptación real. Tránsito conserva RF-033 a RF-041 y apartado 14; no se cambia Movimientos. 32 sin cambios. Métricas conservadas: 30/32 implementados, 9/32 aceptación suficiente.

## Estado vigente — entregable 32, datos técnicos históricos (06/11/2026)

Bloque del Plan de Núcleo: HOJA_VIDA_HISTORICA v1 completa campos históricos marca/serie/modelo/tipoUso desde BD del XLSM por código exacto y único, sin sobrescribir correcciones, datos existentes o PDFs emitidos. Staging/revisión/confirmación/consolidación y procedencia por campo reutilizan Importaciones. El original de 192,6 MB se lee pasivamente y se extraen 1.154 filas/5 columnas a XLSX estático pequeño antes de cargarlo; extracción, lector y PDF comprobados, persistencia simulada. No se importaron esas filas a la base operativa.

[Contrato 17](../Contratos/17-importacion-tecnicos-historicos.md) contiene el mapeo, comando, decisiones pendientes y escenario protegido npm run verify:tecnicos-historicos-db (no ejecutado sin base exclusiva confirmada). GET /hojas-vida/elementos/:elementoId/procedencia permite consultar archivo/fila/fecha/versión por campo incorporado, con permiso y ámbito.

**Métrica inicial/final: 30/32 implementados (93,75 %), parciales 09 y 32; aceptación suficiente 9/32 (28,13 %), sin nuevos cierres.** El 32 avanza internamente pero no queda completo. Pendientes: aceptación PostgreSQL/worker/Storage y Cosmos, códigos sin equivalencia fiable, homologación de otras columnas/orígenes y fechas históricas. Siguiente paso: aceptar este recorrido y resolver las filas detenidas; no se inicia otro origen.


## Estado vigente — entregable 29 Backend (06/11/2026)

Implementada generación PDF por aula mediante POST /api/v1/documentos/generaciones con tipo HOJA_VIDA y solicitud.aulaId, compatible con el individual por elementoId. Captura coherente congelada, excluidos/causas, duplicados de placa, trabajos hijos estables, reintentos, progreso/contadores y PDFs individuales autorizados. Sin ZIP ni Frontend. Véase [contrato 16](../Contratos/16-lote-hojas-vida-aula.md), que define el consumo de Frontend, límites y comando persistente protegido.

**Métrica inicial: 29/32 implementados y 9/32 aceptación suficiente. Final: 30/32 implementados (93,75 %), dos parciales (09,32), ninguno no implementado; aceptación suficiente 9/32 (28,13 %), 22 parciales y uno pendiente.** Comprobaciones enfocadas con simulación de persistencia y PDFs/hilos reales; build/tipos/lint correctos. No se ejecutó PostgreSQL porque falta base exclusiva confirmada. PDF es la salida elegida; no se declara aprobación frente a RF-083.

Continuidad: equipo de aceptación debe configurar TEST_DATABASE_URL exclusiva, distinta de DATABASE_URL, y TEST_DATABASE_CONFIRMED=true, ejecutar npm run verify:hojas-vida-aula-db y comprobar fallos/reinicio con base, Storage y worker reales, además de Cosmos oficial. No hay migraciones nuevas. Los estados y pendientes anteriores siguientes son históricos salvo los acuerdos externos todavía abiertos.


Actualización de consolidación PDF (06/11/2026): datos técnicos vigentes combinados por clave, PATCH conserva campos omitidos, serial nuevo comprobado en nueva generación sin alterar origen/PDF anterior; resultado separado de observaciones y continuaciones numeradas. 22 mantenimientos en cuatro páginas, renderizado y extracción reales; persistencia simulada, PostgreSQL no ejecutado. **PDF es la salida elegida de esta implementación; RF-083 exige formato Excel para origen Excel y sigue sin aprobación/cierre institucional.** No aumenta aceptación: 9/32 suficientes; implementación elegida 29/32. Detalle y límites en contrato 15, apartado de consolidación.


Estado vigente 06/11/2026 — entregable 28 implementado: PDF individual desde formato adjunto, captura coherente, Jobs, instantánea, fotografía/historial, almacenamiento y descarga protegida. **29 completos/32 = 90,63 %, 2 parciales (09,32), 1 no implementado (29). Aceptación suficiente 9/32 = 28,13 %, 21 parciales y 2 pendientes.** Se conserva 28/32 y 9/32 como línea base de esta ronda; no se suma aceptación por renderizar o simular. Contrato 15 y continuidad detallan evidencia y comandos. Los estados siguientes son históricos.

- [x] Entregable 28: generación individual HOJA_VIDA PDF, estado y descarga con la referencia recibida.
- [ ] Aceptación persistente del 28 en base exclusiva confirmada, Cosmos oficial y revisión institucional/impresión.


Fecha base: 20/10/2026

Estado vigente del 04/11/2026 — generación LAI implementada desde referencia 306: solicitud, Jobs, instantánea, XLSX real, almacenamiento y descarga autorizada. Entregable 26 completo en implementación, aceptación parcial. **28 completos, 2 parciales (09,32), 2 no implementados (28,29), total 32: 87,50 %.** Aceptación: **9 suficientes/32 = 28,13 %, 20 parciales y 3 pendientes**. El 26 pasa de evidencia pendiente a parcial; no se acredita PostgreSQL/Cosmos/impresión nativa ni aprobación de la referencia. Hay migración nueva pendiente de ejecutar en base autorizada y regeneración de cliente bloqueada por DLL Windows. Los párrafos siguientes conservan los estados históricos de cada ronda.

Último avance — actor y mantenimiento histórico (04/11/2026): profesores y mantenimientos incorporan auditoría transaccional con actor autenticado. La fuente MANTENIMIENTO usa staging, confirmación y Jobs existentes; solo elementos vigentes, identidad exacta y ningún cambio operativo histórico. Procedencia consultable desde el mantenimiento, con enlace por ID desde la previsualización. El 09 sigue parcial por decisiones externas; 32 pasa de no implementado a parcial (faltan otros orígenes de migración). Tablero: **27 completos, 2 parciales (09,32), 3 no implementados (26,28,29), total 32; 27/32 = 84,38 %**. Aceptación sin reclasificar: **9 suficientes, 19 parciales, 4 pendientes; 9/32 = 28,13 %**. Las pruebas puntuales no cierran aceptación integral ni todos los orígenes del 32. Contrato y escenarios en CHANGELOG y continuidad.

Último avance del 04/11/2026: entregables 31 (catálogos por contrato en consumidores revisados) y 22 (recuperación persistente de cargas asociadas con Jobs) completos en implementación; 09 continúa parcial con auditoría de ubicaciones incorporada y decisiones de Cosmos/perfiles/tipo de catálogo abiertas. Matriz fija: 27 completos, 1 parcial, 4 no implementados de 32 (84,38 %). Aceptación respaldada: 9/32 (28,13 %); no hay nueva aceptación PostgreSQL. Se conservan las casillas de pruebas integrales pendientes.

Avance posterior del 04/11/2026: originales oficiales consultables y descargables por versión, con propiedad al asociar; fotografías de grupos con carga y descarga autorizadas; búsqueda exacta por UUID en `buscar`. Los entregables 16, 23 y 03 de la matriz de revisión pasan de parciales a completos en implementación. No son números RF. Tablero: 25/32 completos (78,13 %), 3 parciales y 4 no implementados; aceptación respaldada 9/32 (28,13 %), sin nuevos cierres persistentes. Las pruebas puntuales y limitaciones constan en continuidad; no se marcaron casillas de aceptación por compilar.

Avance del 04/11/2026: implementadas carga multipart de evidencia por elemento, metadatos y descarga autorizada mediante StorageService, con compensación del archivo nuevo si falla la asociación. Tipos, lint, 34 unitarias y 3 E2E simuladas relacionadas pasaron; aceptación con PostgreSQL, disco y Cosmos real pendiente. Fotografías, originales y generación documental no se consideran cerrados por este avance.

Este plan corresponde al frente de Núcleo de activos y documentos definido para 3 personas. Cubre el inventario general, ubicaciones, estados, observaciones, evidencias, verificaciones, profesores responsables, inventarios oficiales, conciliación por placa, LAI, hojas de vida y mantenimiento.

Este frente es dueño del contrato común de `Elemento`. Movimientos, traspasos, bajas, importaciones, documentos y frontend dependen de que dicho contrato sea estable, pero no deben acceder directamente a sus tablas.

---

## 0. Reglas del frente

- [ ] Implementar flujos funcionales completos, no capas o archivos aislados.
- [ ] Mantener separados propietario institucional, profesor responsable, encargado Cosmos y ubicación física.
- [x] Exigir nombre y ubicación en alta manual; permitir placa ausente.
- [x] Asignar identificador interno único y no enviarlo a formatos oficiales.
- [x] Impedir placa repetida entre elementos vigentes sin borrar contradicciones históricas.
- [x] No bloquear operaciones por atributos opcionales faltantes.
- [x] No editar filas de inventarios oficiales importados.
- [x] No copiar la descripción operativa al LAI si existe una descripción oficial aplicable.
- [x] Mantener historia de ubicación, responsabilidad, estados, observaciones y mantenimiento; `GET /elementos/:id/historial` expone esos eventos sin alterar los registros previos.
- [ ] Exponer servicios internos para otros módulos; no permitir acceso directo a tablas del núcleo.
- [ ] Cerrar cada fase con pruebas unitarias, e2e, compilación TypeScript y actualización de contratos.

---

## 1. Dependencias previas con Plataforma e integración

Plataforma debe entregar o acordar:

- [x] `PrismaModule` y `PrismaService` compartidos.
- [x] Autenticación Cosmos, usuario actual y guards de permisos/ámbito (Plataforma publica los componentes; Núcleo y Módulos Paralelos ya los integran en parte de sus rutas. La cobertura funcional de cada módulo y la aceptación contra Cosmos real siguen pendientes).
- [x] Formato común de errores y paginación (`HttpExceptionFilter`, `platform/pagination.ts` y respuestas `{ items, total, pagina, tamano }`); los filtros específicos siguen validados por cada contrato.
- [x] Servicio de almacenamiento para evidencias y fotografías.
- [x] Servicio de auditoría y correlación.
- [x] Interfaz de trabajos de exportación y repositorio de documentos generados: `GET /trabajos`, consulta periódica, estado/progreso y descarga autorizada; las demostraciones locales se muestran separadas.

Mientras no estén listos, el frente puede desarrollar dominio, DTOs, servicios y pruebas con adaptadores mockeados.

Revisión del 27/10/2026: Plataforma ya expone almacenamiento y auditoría con correlación. Núcleo usa `AuditService` en observaciones, evidencias, verificaciones y comandos internos, dentro de la misma transacción. La carga y lectura segura de binarios sigue pendiente de autenticación Cosmos y de conectar `StorageService`; las evidencias aún reciben una referencia del cliente. `ActivosApi` está exportado por `ActivosModule`; Movimientos, Traspasos y Bajas consultan y ejecutan cambios de activos dentro de sus transacciones. El flujo de observación, evidencia, verificación, tránsito, traslado, traspaso firmado y baja se verificó en un esquema temporal de PostgreSQL. Ya no hay consultas o escrituras directas sobre `Elemento` y sus asignaciones en esos servicios; quedan lecturas de relaciones de activos en las vistas de detalle/documento de módulos paralelos.

Revisión del 31/10/2026: Plataforma ya contiene `CosmosJwtGuard`, `PermisosGuard`, `ActorActualGuard`, `UsuarioActual` y `AutorizacionCosmosService`. Las previsualizaciones de LAI y hojas de vida comprueban JWT, permiso documental y ámbito de aula cuando la autenticación está activa. Las lecturas de elementos y ubicaciones exigen `INVENTARIO_CONSULTAR` y filtran en Prisma los listados y totales por aulas autorizadas; detalle e historial usan el mismo ámbito. Las escrituras y otros contratos aún no aplican estas protecciones y los DTO de escritura reciben `actorId`; por ello la casilla de autenticación integral permanece abierta. `StorageModule` conserva una política de lectura que deniega por defecto y tampoco hay flujo HTTP autorizado de binarios para Núcleo.

Avance de implementación del 03/11/2026, pendiente de aceptación funcional: se conectaron permisos y actor JWT a escrituras de elementos, verificaciones, mantenimientos, grupos, inventarios oficiales y conciliación. El ámbito de escrituras sobre elementos se valida en la transacción después del bloqueo; sin ubicación actual se deniega a usuarios de ámbito limitado. Las lecturas de profesores, inventarios y conciliación quedaron restringidas al permiso global de gestión; falta una política de consulta por aula para otros perfiles. `GET /conciliacion/pendientes` ahora filtra alertas antes de contar y paginar y usa la fuente de responsabilidad vigente. La casilla de autenticación integral sigue abierta por escrituras de ubicaciones y pruebas de aceptación; la bandeja RF-012 tampoco se declara verificada por falta de prueba HTTP/PostgreSQL con filtros combinados.

Avance posterior de aislamiento: los detalles de Bajas, Traspasos y Movimientos ya no incluyen la relación `Elemento` desde Prisma; obtienen sus campos mediante `ActivosApi.resumenPorIds` y conservan la respuesta existente. La prueba unitaria de integración de los tres consumidores pasó (7/7), junto con tipos y lint. La casilla global de límites entre módulos sigue abierta hasta revisar todos los consumidores y ejecutar aceptación HTTP/PostgreSQL en una base exclusiva de pruebas.

---

## 2. Semana 1 - Modelo, estados y contratos compartidos

Objetivo: estabilizar la base que utilizarán todos los frentes.

### 2.1 Modelo mínimo

- [x] Definir `Elemento`, `Ubicacion`, `AsignacionUbicacion`, `Observacion`, `Evidencia` y `Verificacion`.
- [x] Definir `ProfesorResponsable`, `AsignacionResponsable`, `InventarioProfesor` y `FilaInventarioProfesor`.
- [x] Definir `HojaVida`, `GrupoElementosSimilares` o mecanismo equivalente, `Fotografia` y `Mantenimiento`.
- [x] Definir claves, índices, vigencia temporal y restricciones de integridad.
- [x] Definir borrado lógico o vigencia donde la historia no pueda desaparecer.

### 2.2 Estados normalizados

- [x] Administrativo: Vigente, Dado de baja.
- [x] Operativo: Funcionando, Funcionando con novedad, Dañado, En mantenimiento, No verificado, No reparable.
- [x] Obsolescencia: No determinada, No obsoleto, Obsoleto funcional, Obsoleto tecnológico, Obsoleto funcional y tecnológico.
- [x] Ubicación: En ubicación, En tránsito, Con novedad de traslado.
- [x] Responsabilidad: Confirmado, Pendiente, Inconsistencia, Sin funcionario.
- [x] Documentar transiciones permitidas y qué módulo puede producir cada una.

### 2.3 Contrato de lectura compartido

- [x] Publicar resumen de elemento para selección en otros módulos.
- [x] Publicar detalle con estado actual e identificadores relacionados.
- [x] Publicar búsqueda por placa normalizada sin alterar el valor original.
- [x] Publicar consultas de resumen y detalle por lista de identificadores para operaciones masivas mediante `ActivosApiService`, registrado y exportado por `ActivosModule`.
- [x] Publicar comandos internos para cambiar ubicación o responsabilidad con fuente, actor y transacción; Movimientos conserva tránsito y novedad, y Traspasos conserva la fecha efectiva firmada.

Criterio de cierre: movimientos, documentos, importaciones y frontend pueden desarrollar contra contratos estables sin conocer las tablas del núcleo.

---

## 3. Semana 2 - Inventario general, ubicaciones y verificaciones

Objetivo: reemplazar el manejo disperso por un inventario único y consultable.

### 3.1 Contratos propuestos

- [x] `POST /elementos`
- [x] `GET /elementos?buscar=&placa=&ubicacionId=&aulaId=&profesorId=&estado=`
- [x] `GET /elementos/:id`
- [x] `PATCH /elementos/:id`
- [x] `GET /elementos/:id/historial`
- [x] `POST /elementos/:id/observaciones`
- [x] `POST /elementos/:id/evidencias`
- [x] `POST /elementos/:id/verificaciones`
- [x] `GET /ubicaciones`
- [x] `POST /ubicaciones`
- [x] `PATCH /ubicaciones/:id`

### 3.2 DTOs y validaciones

- [x] `CreateElementoDto`: nombre y ubicacionId requeridos; placa y atributos técnicos opcionales.
- [x] `UpdateElementoDto`: solo campos operativos editables.
- [x] `CreateObservacionDto`: texto y vínculo opcional con proceso.
- [x] `CreateVerificacionDto`: ubicación observada, estados, observación y evidencias.
- [x] Normalizar placa para comparación y conservar valor original.
- [x] Bloquear duplicado vigente con respuesta de conflicto legible.
- [x] Rechazar `Pendiente de ubicación` en alta manual.

### 3.3 Servicio

- [x] Crear elemento con identificador interno seguro.
- [x] Implementar filtros paginados e índices necesarios.
- [x] Obtener vistas por aula, ubicación y profesor desde el mismo registro.
- [x] Registrar cambios históricos en vez de sobrescribir la única evidencia del pasado.
- [x] Integrar observaciones, evidencias y auditoría en la misma transacción; la conservación segura del archivo binario continúa pendiente en la integración de almacenamiento.
- [x] Permitir verificación física y actualizar datos actuales mediante una regla explícita de precedencia.

### 3.4 Pruebas

- [x] Alta con placa y sin placa.
- [x] Rechazo de placa duplicada vigente.
- [x] Alta manual sin ubicación rechazada.
- [x] Consulta con filtros combinados.
- [x] Historial antes y después de verificación; la secuencia por elemento y el relleno de registros anteriores se prueban en PostgreSQL y con `npm run verify:migracion-historial`.
- [x] Elemento incompleto continúa disponible para operaciones.

Criterio de cierre: el frontend puede administrar y consultar el inventario único, y otros módulos pueden seleccionar elementos de forma segura.

---

## 4. Semana 3 - Profesores e inventarios oficiales

Objetivo: representar las fuentes oficiales sin confundirlas con usuarios Cosmos ni permitir su alteración.

### 4.1 Contratos propuestos

- [x] `GET /profesores-responsables`
- [x] `POST /profesores-responsables`
- [x] `PATCH /profesores-responsables/:id`
- [x] `GET /profesores-responsables/:id/inventarios`
- [x] `POST /inventarios-profesores` para registrar metadatos de una nueva instantánea.
- [x] `GET /inventarios-profesores/:id`
- [x] `GET /inventarios-profesores/:id/filas`
- [x] `GET /inventarios-profesores/buscar-placa/:placa`

La extracción física del archivo la implementa Plataforma; este frente valida y consolida el contenido de negocio mediante un adaptador acordado.

### 4.2 Reglas

- [x] El profesor puede existir sin cuenta Cosmos.
- [x] Cada carga crea una instantánea inmutable y versionada.
- [x] Se conserva archivo original, profesor, fecha de fuente, fecha de carga y autor.

El registro de una nueva instantánea exige que `referenciaArchivo` sea el UUID de un `ArchivoAlmacenado` de tipo `IMPORTACION`; la versión nueva conserva una clave foránea al archivo y audita su creación. En PostgreSQL se verificó que el binario original puede leerse y conserva su huella. Sigue pendiente el endpoint de carga y lectura autorizada de Plataforma para usuarios finales.
- [x] Las filas oficiales no tienen endpoint de edición.
- [x] Solo las instantáneas vigentes participan en conciliación actual, sin eliminar versiones anteriores.
- [x] La descripción literal conserva espacios, caracteres y texto de la fuente.

### 4.3 Pruebas

- [x] Crear profesor sin usuario.
- [x] Registrar dos versiones y consultar ambas.
- [x] Serializar dos cargas concurrentes del mismo profesor y conservar versiones consecutivas; prueba PostgreSQL en `elementos.concurrencia.e2e-spec.ts`.
- [x] Verificar que no exista mutación de filas oficiales.
- [x] Buscar placa con cero, una y múltiples coincidencias.

Criterio de cierre: el sistema puede responder en qué inventario oficial aparece una placa, a nombre de quién y con qué descripción literal.

---

## 5. Semana 4 - Conciliación de responsabilidad y depuración

Objetivo: determinar el estado de responsabilidad sin inventar decisiones.

### 5.1 Resultado de conciliación

- [x] Una coincidencia vigente: responsabilidad Confirmada.
- [x] Cero coincidencias: Pendiente y alerta.
- [x] Varias coincidencias: Inconsistencia y alerta, sin escoger profesor.
- [x] Elemento sin placa: Sin funcionario o asignación explícita justificada según su historia.
- [x] Traspaso firmado posterior: prevalece sobre una instantánea oficial anterior y conserva explicación en auditoría.

### 5.2 Contratos propuestos

- [x] `POST /conciliacion/elementos/:id`
- [x] `POST /conciliacion/inventarios/:inventarioId`
- [x] `GET /conciliacion/pendientes`
- [x] `GET /conciliacion/conflictos/:id`
- [x] `POST /conciliacion/conflictos/:id/resolver` con profesor, justificación, historial y auditoría transaccional.
- [x] `GET /profesores-responsables/:id/elementos`

### 5.3 Implementación

- [x] Crear servicio idempotente de conciliación.
- [x] Registrar regla aplicada, fuentes candidatas, resultado, fechas y actor/proceso en auditoría inmutable.
- [x] Integrar precedencia temporal sin borrar contradicciones históricas: prevalece el traspaso firmado posterior; una fuente oficial posterior conserva ambas evidencias, abre conflicto temporal y admite resolución manual auditada.
- [x] Exponer información suficiente para la bandeja de depuración.
- [x] Emitir condiciones de alerta mediante la interfaz interna de Plataforma.

### 5.4 Pruebas

- [x] Coincidencia única automática.
- [x] Ausencia genera pendiente.
- [x] Duplicidad genera inconsistencia.
- [x] Traspaso firmado posterior prevalece; probado también en PostgreSQL con un inventario oficial anterior.
- [x] Reejecución no duplica asignaciones ni alertas.

Criterio de cierre: cada elemento consultado explica quién figura a cargo, con qué nivel de certeza y a partir de qué fuente.

Estado al 27/10/2026: la comparación temporal preserva un traspaso firmado posterior y deja una fuente oficial posterior como conflicto pendiente, con ambas fechas y candidatos en auditoría. Las condiciones sin coincidencias, múltiples y temporales generan una alerta persistente e idempotente; la resolución manual la cierra. El conflicto temporal puede resolverse manualmente aun cuando el traspaso mantenga el estado `CONFIRMADO`. Falta definir una política automática para fuentes oficiales posteriores y exponer la bandeja autorizada de alertas de Plataforma.

---

## 6. Semana 5 - LAI por aula

Objetivo: construir el conjunto de datos exacto del LAI y entregarlo al motor documental.

### 6.1 Contratos propuestos

- [x] `GET /lai/previsualizacion?aulaId=&fechaCorte=`
- [x] `POST /lai/generaciones`
- [x] `GET /lai/generaciones/:id`
- [x] `GET /lai/generaciones/:id/descarga`

### 6.2 Reglas

- [x] Incluir todos los elementos activos físicamente ubicados en el aula a la fecha de corte.
- [x] Usar descripción literal del inventario oficial aplicable cuando la placa tenga fuente confirmada.
- [x] Incluir elementos sin placa, pendientes o inconsistentes.
- [x] Dejar vacío en la salida cualquier dato no disponible.
- [x] No imprimir identificador interno.
- [x] Detectar placas repetidas antes de producir el lote.
- [x] Mostrar advertencias sin bloquear la generación salvo que el archivo resultante sea técnicamente inválido.

### 6.3 Implementación

- [x] Crear un DTO documental independiente de entidades Prisma.
- [x] Construir previsualización con fuente de cada campo y advertencias.
- [x] Renderizar el DTO con ExcelJS en Núcleo y publicar resultado mediante Jobs/Storage de Plataforma (recorrido autorizado en el encargo del formato 306).
- [x] Registrar versión de plantilla, usuario, fecha de corte y elementos incluidos.
- [x] Validar contenido y estructura del XLSX contra la referencia 306: renderizador-lai.service.spec.ts y generaciones-lai.e2e-spec.ts. Aceptación institucional e impresión nativa pendientes.

### 6.4 Pruebas

- [x] Aula con elementos de distintos profesores.
- [x] Elemento sin placa y elemento sin responsable.
- [x] Descripción oficial distinta del nombre operativo.
- [x] Elemento trasladado físicamente antes de la fecha de corte.
- [x] Lote sin placas repetidas y campos faltantes vacíos.

La previsualización deja vacía la descripción de un elemento con placa y responsable confirmado si no existe una única fila oficial aplicable. Señala `DESCRIPCION_OFICIAL_NO_DISPONIBLE` o `DESCRIPCION_OFICIAL_AMBIGUA` para revisión, sin sustituir el dato por el nombre operativo ni ocultar el elemento. Desde el 04/11/2026 hay renderizador ExcelJS y generación/descarga desde la referencia 306 recibida; la aprobación institucional, impresión nativa y aceptación PostgreSQL siguen pendientes.

La consulta del LAI usa una transacción de lectura `RepeatableRead` y busca las filas oficiales del aula en una sola consulta. Esto evita mezclar cambios concurrentes de ubicación, responsabilidad e inventarios y mantiene la asociación de cada descripción con su profesor y placa.

Desde el 31/10/2026, la previsualización exige JWT, `DOCUMENTO_LAI_GENERAR` y ámbito del aula cuando Cosmos está habilitado; E2E prueba 401, 403 y acceso autorizado. Las rutas de generación y descarga se implementaron el 04/11/2026 y tienen pruebas HTTP/disco con PostgreSQL y JWT simulados; no se acredita aceptación integral.

Criterio de cierre: el LAI contiene exactamente el inventario físico del aula y queda listo para presentar sin edición manual.

---

## 7. Semana 6 - Hojas de vida, fotografías y mantenimiento

Objetivo: generar y mantener el expediente técnico de cada elemento elegible.

### 7.1 Elegibilidad

- [x] Exigir placa.
- [x] Exigir profesor responsable confirmado.
- [x] Exigir que el elemento sea reparable.
- [x] Devolver razones explícitas cuando no sea elegible.
- [x] Tratar fotografía faltante como pendiente no bloqueante.

### 7.2 Contratos propuestos

- [x] `GET /hojas-vida/elegibles?aulaId=`
- [x] `GET /hojas-vida/elementos/:elementoId`
- [x] `GET /hojas-vida/previsualizacion-lote?aulaId=` prepara un documento por elemento elegible y lista los excluidos con causas.
- [x] `POST /documentos/generaciones` con HOJA_VIDA y elementoId o aulaId; sustituye la ruta propuesta /hojas-vida/generaciones (contratos 15/16).
- [x] `POST /grupos-similares`
- [x] `POST /grupos-similares/:id/fotografia`
- [x] `GET /elementos/:id/mantenimientos`
- [x] `POST /elementos/:id/mantenimientos`
- [x] `PATCH /mantenimientos/:id`

Referencia histórica anterior al 06/11/2026 (sustituida por POST /documentos/generaciones, contrato 15): la previsualización ya entrega los datos, pero Plataforma aún no tiene plantillas aprobadas, renderizado, almacenamiento de resultados ni trabajos persistentes. Se marcará cuando produzca y conserve un archivo real consultable, individual o por lote.

Nota histórica previa a las referencias recibidas: los formatos originales de LAI y hoja de vida no estaban en este repositorio. Desde el 06/11/2026 la referencia PDF de hoja de vida está preservada y tiene generación individual (contrato 15). El PDF de requisitos exige producir Excel o Word según el modelo original y conservar su diseño institucional; la descripción textual del formato no sustituye la plantilla aprobada. Por eso las rutas de generación y descarga de las semanas 5 y 6 siguen pendientes.

### 7.3 Reglas e implementación

- [x] Vincular la hoja de vida al elemento, no al aula o profesor actuales.
- [x] Usar ubicación y responsabilidad vigentes en cada nueva captura/exportación; posteriores reintentos conservan la instantánea.
- [x] Compartir una fotografía mediante grupo de similares sin duplicar binarios: cada foto nueva referencia por clave foránea un `ArchivoAlmacenado` de tipo `FOTOGRAFIA`; la misma foto en el grupo es idempotente.
- [x] Registrar fecha, tipo, descripción, responsable, resultado y evidencia de mantenimiento.
- [x] Actualizar estado operativo mediante transición explícita cuando un mantenimiento lo requiera.
- [x] Generar archivos individuales o lote por aula mediante trabajos asíncronos (entregables 28/29, PDF elegido; aceptación institucional separada).

### 7.4 Pruebas

- [x] Elegible y cada causal de no elegibilidad.
- [x] Fotografía compartida entre elementos similares: dos hojas de vida consultan el mismo registro y archivo de grupo en PostgreSQL; se verificó la lectura y la huella del binario almacenado.
- [x] Generación permitida sin fotografía con espacio vacío; comprobada con el renderizador PDF real, reapertura y revisión visual (contrato 15; persistencia simulada).
- [x] Historia permanece después de movimiento y traspaso; verificado en PostgreSQL junto con la ubicación y el responsable actuales de la previsualización.
- [x] Exportación masiva contiene un PDF por elemento elegible y expone cada descarga autorizada; comprobada con dos resultados reabiertos y 22 mantenimientos por documento (contrato 16; persistencia simulada).

La previsualización de lote permite comprobar los elementos elegibles, los excluidos y las fotografías faltantes. La exportación individual y masiva ya reutiliza Jobs, Storage y el renderizador PDF; su aceptación con PostgreSQL/Storage reales y la aprobación institucional del formato siguen pendientes.

Las consultas de elegibilidad, hoja individual y lote usan una instantánea de lectura `RepeatableRead` para que ubicación, responsable, fotografía y mantenimientos correspondan al mismo estado de la base de datos.

Desde el 31/10/2026, las tres lecturas exigen JWT y `DOCUMENTO_HOJA_VIDA_GENERAR` cuando Cosmos está habilitado. Las consultas por aula comprueban el ámbito solicitado; la hoja individual comprueba la ubicación actual dentro de su misma instantánea de lectura. La generación individual y por aula está implementada; la aceptación persistente/institucional continúa pendiente (contratos 15/16).

Criterio de cierre: las hojas de vida pueden generarse por aula a partir del mismo inventario del LAI y mantienen el historial técnico por elemento.

---

## 8. Semanas 7 y 8 - Integración con movimientos, importaciones y documentos

- [x] Permitir que Movimientos consulte y cambie ubicación mediante el servicio publicado.
- [x] Permitir que Traspasos cambie responsabilidad de forma transaccional y registre su fuente.
- [x] Permitir que Bajas cambie vigencia sin borrar historia.
- [x] Revalidar los registros históricos confirmados de las fuentes aprobadas al consolidar antes de modificar el Núcleo (contratos 26, 27 y 33–36).
- [x] Bloque 32: importación histórica de marca/serie/modelo/tipoUso por código de inventario de BD, con revisión, no sobrescritura y procedencia (contrato 17).
- [x] Cerrar la implementación de los orígenes aprobados del 32, con depuración de filas sin correspondencia suficiente.
- [ ] Ejecutar la aceptación persistente del 32 y el cotejo con datos institucionales en un entorno exclusivo.
- [x] Reconciliar nuevamente solo las placas de la instantánea nueva y la inmediatamente anterior, incluidas las retiradas; no reconsiderar placas que solo figuran en versiones más antiguas.
- [ ] Probar LAI y hojas de vida con el motor documental y archivos reales.
- [ ] Integrar auditoría, alertas, permisos y almacenamiento definitivos.
- [ ] Publicar contratos listos para frontend y retirar mocks correspondientes.

Avance del 06/11/2026: el contrato 15 ya tiene consumidor Frontend tipado para solicitar por `elementoId`, consultar el trabajo y descargar por `/documentos/generaciones/:id/descarga`. La pantalla conserva separada la ficha demostrativa; edición y mantenimiento todavía son locales y no se marca retirada integral de mocks ni aceptación HTTP real.

Ampliación del 06/11/2026: el panel real ya obtiene hasta 100 elementos autorizados, carga expediente/datos técnicos vigentes, guarda marca/serie/modelo/tipo de uso mediante `PATCH /elementos/:id`, lista y registra mantenimientos y solicita/descarga un PDF nuevo. `GET /hojas-vida/elementos/:id` expone de forma compatible `elementoId` y `datosTecnicos` consolidados. La pantalla de trabajos consume la cola persistente y distingue las demostraciones locales. Compilación completa correcta; falta ejecutar el recorrido con API, Cosmos, PostgreSQL y Storage reales, por lo que las casillas de aceptación y retirada integral de mocks permanecen abiertas.

Criterio de cierre: los demás frentes modifican el inventario únicamente mediante contratos del núcleo y la historia permanece coherente.

La conciliación selectiva se verificó en PostgreSQL con tres versiones consecutivas: la segunda reconsidera la placa retirada y la nueva; la tercera no vuelve a procesar la placa que solo existía en la primera. La integración automática desde Importaciones sigue pendiente porque ese módulo aún no publica un flujo de consolidación en el backend.

---

## 9. Semanas 9 y 10 - Migración piloto y estabilización

- [ ] Cargar muestras de LAI, inventarios de profesores, hojas de vida y mantenimientos.
- [x] Medir consultas paginadas con volumen representativo; el piloto de 10.000 y 100.000 elementos registra 30 muestras por consulta y `EXPLAIN` en `Docs/Nucleo/trazabilidad-rf.md`. Queda abierta la decisión de índice para búsqueda textual.
- [x] Revisar índices de placa, ubicación, responsable y estados.
- [ ] Comparar LAI y hojas de vida contra los modelos institucionales.
- [x] Ejecutar pruebas de concurrencia sobre placa, verificación y conciliación. Las pruebas ejecutadas usan PostgreSQL en un esquema temporal; siguen pendientes otros cruces y la coordinación de bloqueos con consumidores externos.
- [x] Documentar reglas de precedencia y procedimientos de depuración en `Docs/Nucleo/precedencia-y-depuracion.md`.
- [ ] Demostrar los criterios de aceptación asociados a RF-001 a RF-032.

---

## 10. Distribución interna de las 3 personas

### Persona A - Activos y ubicaciones

- [x] Modelo común, CRUD, búsquedas, estados e historial; `verify:activos-db-e2e` y `verify:migracion-historial`.
- [x] Observaciones, evidencias y verificaciones; `verify:activos-api` y E2E PostgreSQL. Autorización de archivos aún pendiente.
- [x] Servicios internos de cambio de ubicación y vigencia; `verify:activos-api`.

### Persona B - Responsables oficiales y conciliación

- [x] Profesores responsables e inventarios versionados; E2E PostgreSQL incluye dos cargas concurrentes del mismo profesor.
- [x] Búsqueda por placa, conciliación y precedencia; pruebas unitarias, E2E y `verify:activos-api`.
- [x] Vistas por profesor y bandeja de inconsistencias (consulta agrupada de profesor con confirmados, pendientes, inconsistencias y bajas implementada bajo `GET /profesores-responsables/:id/elementos?agrupado=true`; bandeja de inconsistencias mediante `GET /conciliacion/pendientes` y `GET /conciliacion/conflictos/:id`).

### Persona C - Documentos técnicos

- [x] LAI y su previsualización de datos; generación de archivo pendiente de motor y plantilla.
- [x] Hojas de vida, grupos similares y fotografías en previsualización y persistencia; exportación pendiente de motor y plantilla.
- [x] Mantenimientos: registro, edición, transición operativa e historial; `mantenimientos.service.spec.ts`, `documentos-tecnicos.e2e-spec.ts` y `verify:activos-api`.
- [x] Adaptación de mantenimientos al motor documental PDF del entregable 28; continuaciones comprobadas con 22 registros. Aceptación institucional/persistente pendiente.

### Revisión cruzada

- [x] Persona A revisa que los documentos usen ubicación histórica/vigente correctamente.
- [x] Persona B revisa que LAI y hojas de vida usen responsabilidad y fuente oficial correctas.
- [x] Persona C revisa que los contratos comunes contengan toda la información documental sin acoplarse a Prisma.

Revisión cruzada documentada en `Docs/Nucleo/trazabilidad-rf.md`: se revisó el uso de intervalos en LAI, valores vigentes en hojas de vida y DTO documentales independientes. La revisión no sustituye la comparación de los archivos con plantillas institucionales ni valida exportaciones aún inexistentes.

---

## 11. Integración semanal

- [x] Actualizar contratos y catálogo de estados; los cambios de contrato se registran en `Docs/Contratos/CHANGELOG.md`.
- [x] Ejecutar migraciones desde una base limpia mediante `npm run verify:migrations` en un esquema temporal.
- [x] Ejecutar pruebas unitarias, e2e y verificación de tipos; las pruebas e2e que requieren `TEST_DATABASE_URL` siguen omitidas si no se configura esa variable.
- [ ] Probar al menos un flujo con Frontend y otro con Módulos paralelos.
- [x] Revisar eventos críticos en auditoría.
- [ ] Confirmar que ningún módulo externo accede directamente a tablas del núcleo.

La revisión de índices confirmó los índices de `Elemento.placaNormalizada`, ubicación actual y estados, además de los índices de asignaciones por ubicación y profesor y de filas oficiales por placa. `verify:activos-api` comprueba eventos de auditoría de observación, evidencia, elemento, inventario oficial y conciliación. La revisión posterior identificó lecturas mediante relaciones Prisma de `elemento` en los detalles de Movimientos, Traspasos y Bajas; el lint de importaciones no detecta estos accesos. El criterio de ausencia total de acceso externo queda pendiente.

---

## 12. Orden recomendado de entrega

1. Modelo y contratos compartidos.
2. Inventario general y ubicaciones.
3. Profesores e inventarios oficiales.
4. Conciliación de responsabilidad.
5. LAI.
6. Hojas de vida y mantenimiento.
7. Integración con movimientos, importaciones y documentos.
8. Migración piloto y estabilización.

Este orden protege la fuente oficial y permite que cada documento se construya sobre el mismo elemento, su ubicación física y su responsabilidad comprobada.

## Cierre adicional del Informe13 — Cosmos ME

Implementado COSMOS_AUTH_MODE=ME: autentica el Bearer directamente con auth/me del repositorio oficial, sin exigir JWKS previamente ni copiar secretos. Configuración validada, HTTPS producción, fallo cerrado, cuenta/permisos actuales de respuesta oficial. Dos pruebas nuevas del consumidor con HTTP sustituido; no sesión real. Ámbitos aulas/bodegas vacíos por ausencia en contrato, no se confía en encabezados. JWKS sigue predeterminado. Supera el bloqueo de incompatibilidad del consumidor en notas anteriores, no la aceptación desplegada. Fuente oficial de ámbitos y consulta por identidad de servicio para workers siguen pendientes; no se guardan tokens. Métricas30/32 y9/32 sin cambio; ver Informe13 y contrato31.
