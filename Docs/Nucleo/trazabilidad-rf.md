# Trazabilidad de requisitos funcionales

## 13/11/2026 — Regresión automatizada de Núcleo

Tras corregir el montaje de pruebas y habilitar el lector PDF local, Inventarios pasó 368 unitarias y 131 E2E sin PostgreSQL. Se comprobaron por separado los workers compilados de lectura XLSX y renderizado LAI. El informe de Antigravity aporta evidencia adicional de los casos simulados de bodega, autorización del autor de Jobs y migración histórica. La [continuidad](continuidad-implementacion.md) distingue ambas ejecuciones. La aceptación integrada del 09 y del 32 sigue pendiente y la matriz conserva **32/32 implementados y 9/32 con aceptación suficiente**.

## 13/11/2026 — Autorización efectiva en bodega y trabajos

El criterio de autorización por acción y ámbito del apartado 14 queda implementado para la bodega única y la ejecución de trabajos. El [contrato 38](../Contratos/38-cosmos-bodega-y-autorizacion-jobs.md) define la fuente por autor y la credencial dedicada. Las pruebas focalizadas cubren permisos independientes de bodega, revocación de ámbito o permiso de LAI y tratamiento de indisponibilidad. Aceptación integrada pendiente.

## 13/11/2026 — Fuente de ámbito de aula del entregable 09

El apartado 14 se aplica al ámbito de aulas del usuario autenticado con el responsable vigente de Cosmos en modo ME. El [contrato 37](../Contratos/37-cosmos-ambito-aulas.md) cubre correspondencia de UUID, permisos de operación y manejo de reasignación. Pruebas focalizadas del consumidor y regresiones de acceso delegado aprobadas con HTTP o persistencia sustituidos. Queda pendiente la aceptación integrada y los criterios de bodega y Jobs.

## 13/11/2026 — Implementación del 32 cerrada y aceptación pendiente

| RF | Cobertura de implementación | Evidencia |
| --- | --- | --- |
| RF-070, RF-071, RF-075, RF-076, RF-077 y RF-078 | Fuente explícita, vista de staging, clasificación, confirmación y consolidación por fila | [Contrato de Importaciones](../Contratos/08-plataforma-importaciones-staging.md) y pruebas de pipeline de LAI y mantenimientos |
| RF-072 y RF-073 | Normalización para comparación y propuestas por datos disponibles, con confirmación humana y revalidación del serial y del bien | [Contrato 35](../Contratos/35-homologacion-verificaciones-historicas.md), [contrato 36](../Contratos/36-homologacion-mantenimientos-datos-tecnicos.md) y pruebas de identidad y LAI sin placa |
| RF-074, RF-080 y RF-081 | Conservación del original, procedencia y precedencia de hechos posteriores. Los conflictos quedan visibles para revisión | [Contrato 34](../Contratos/34-aplicacion-historica.md) y pruebas de preparación de solicitudes y precedencia de verificaciones |
| RF-079 | Alta y resolución de ubicación pendiente reservadas a migración y administración global | [Contrato 27](../Contratos/27-ubicacion-pendiente-migracion.md) y suite de ubicación pendiente |

Implementación **31/32**. Aceptación suficiente **9/32**. La evidencia de esta ronda cubre el comportamiento con datos de prueba y servicios persistentes sustituidos. Se mantiene pendiente la aceptación integrada y el cotejo del catálogo institucional.

## 13/11/2026 — RF-073 en mantenimiento y expediente técnico

RF-072, RF-073, RF-074, RF-078 y RF-081 avanzan en MANTENIMIENTO y HOJA_VIDA_HISTORICA mediante propuestas, selección auditada, confirmación de staging y revalidación al consolidar. Se conserva el original, la serie, el vínculo y el criterio de no sobrescritura. Aceptación funcional diferida. El [contrato 36](../Contratos/36-homologacion-mantenimientos-datos-tecnicos.md) identifica los escenarios, las restricciones y las correspondencias que requieren datos institucionales.

## 13/11/2026 — Homologación de verificaciones

| Requisito | Estado y evidencia |
| --- | --- |
| RF-009 | El registro manual está disponible en POST /api/v1/elementos/:id/verificaciones. La revisión institucional comunicada indica que actualmente no hay formato de respaldo. El XLSX técnico corresponde a una eventual migración del apartado 16.1 |
| RF-072 y RF-073 | Parcial. El adaptador de verificaciones propone candidatos por datos del XLSX y el controlador permite vínculo humano. LAI y solicitudes admiten desambiguación de placas por serie. Falta comprobar la correspondencia institucional y los demás orígenes |
| RF-074 y RF-080 | Parcial. El adaptador protege hechos posteriores y el primer registro si no se puede ordenar por fecha efectiva. La contradicción de vigencia se devuelve con las fechas de ambas fuentes |
| RF-078 y RF-081 | Parcial. La revisión registra justificación y actor. Importaciones conserva confirmación, original, hoja y fila. El historial expone fecha y precisión originales en procedencia |

El [contrato 35](../Contratos/35-homologacion-verificaciones-historicas.md) describe las rutas y las comprobaciones pendientes. La revisión estática no incrementa la aceptación integrada.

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


## 10/11/2026 — Entregable 32, subrecorrido LAI_HISTORICO

Contrato [26](../Contratos/26-importacion-lai-historico.md), código backend/src/modules/activos/lai/importacion-lai.service.ts, revision-lai.service.ts y ubicacion-historica.service.ts. Estado del subrecorrido: implementado Backend, aceptación parcial; ninguna fila global se reclasifica. Inicial/final 30/32 implementación y 9/32 aceptación suficiente.

| RF | Evidencia y alcance de esta ronda | Límite pendiente |
|---|---|---|
| RF-073 | Identificación exacta por placa; candidatos/ambigüedad visibles en revisión | No se implementa coincidencia aproximada sin placa; no se declara cerrado |
| RF-074 | Plan temporal rechaza discrepancias, muestra fuentes y conserva períodos posteriores; lai-historico.spec.ts e importacion-lai.pipeline.spec.ts | Persistencia real pendiente |
| RF-075 | Filas incompletas permanecen en staging/depuración | No crea nuevos elementos incompletos en LAI; no cierre general |
| RF-076 | Pipeline prueba rollback de fila fallida y continuación de válida | Transacción/lease simulados; PostgreSQL pendiente |
| RF-077 | Clasificaciones/diagnósticos y previsualización mediante pipeline existente | Aceptación integrada real pendiente |
| RF-078 | Revisión explícita y decisión genérica CONFIRMAR, autor server y revalidación antes de consolidar | JWT criptográfico/DB sustituidos en pruebas |
| RF-079 | Alta manual conserva restricción; LAI solo completa null seguro en elemento existente | Alta de migración pendiente de ubicación + alerta no implementadas; representación/ámbito sin acuerdo |
| RF-080 | No prevalece silenciosamente: corrobora o inserta hueco seguro, conflicto ante discrepancia; fuentes visibles en diagnóstico | No crea política automática para otros orígenes ni resuelve sus decisiones abiertas |
| RF-081 | AntecedenteLai conserva archivo original/sha/coordenada/versión/fecha y revisión respaldada con FK | Migración no aplicada; consulta de procedencia en previsualización, sin nueva conexión de campo Frontend |

Ejecución actual: npm run verify:lai-historico: 54/54 unitarias, 37 nuevas, y 8/8 HTTP nuevas. Suites lai-historico.spec.ts, importacion-lai.pipeline.spec.ts, lai.service.spec.ts, ubicaciones.service.spec.ts; HTTP test/activos/importacion-lai.e2e-spec.ts. Fuente XLSX real y código de dominio/servicio reales con persistencia/Storage/leases y criptografía sustituidos según suite; no aceptación completa. Tipos, lint, build y Prisma validate aprobados. verify:lai-historico-db rechazó antes de conexión por entorno exclusivo ausente; test/activos/importacion-lai.db.e2e-spec.ts contiene 6 casos omitidos. No se ejecutaron pilotos ni migraciones operativas. Prisma generate pendiente de repetición limpia por EPERM de DLL ocupada. No se atribuyen pruebas históricas de otros bloques a esta ejecución.


## 10/11/2026 — RF-028: catálogo y conexión de fotografías compartidas

GET /grupos-similares y GET /grupos-similares/:grupoId/fotografias completan búsqueda/selección real en FotografiasReales. Se aplica ámbito completo antes de contar/paginar, se conserva tratamiento de vacíos/globales/multiámbito y se filtran fotos según autoría y todos los grupos del archivo. Metadatos repite esas restricciones; descarga mantiene revalidación de Storage. No cambia compartición/idempotencia ni se crean nuevas políticas.

Evidencia ejecutada: backend/src/modules/activos/grupos-similares/catalogo-grupos.spec.ts, grupos-similares.service.spec.ts, archivos-fotografias.service.spec.ts y platform/storage/politica-archivo-cosmos.service.spec.ts: 24/24 (16 nuevas). backend/test/activos/catalogo-grupos.e2e-spec.ts: 11/11 nuevas, HTTP y guards reales con persistencia/Storage/JWT criptográfico simulados. Frontend api/catalogoGrupos.test.ts agrega 14; npm test total 221/221 en 22 archivos. Tipos/lint/build aprobados con alcance descrito en continuidad/contrato 25.

Seis casos catalogo-grupos.db.e2e-spec.ts preparados pero omitidos: el runner verify:grupos-db-e2e rechazó antes de conectar por falta de base exclusiva confirmada. No aceptación PostgreSQL, Cosmos o navegador/Storage reales. El crecimiento de evidencia parcial no verifica integralmente RF-028 ni modifica estados globales. Inicial/final: 30/32 implementación y 9/32 aceptación. El catálogo amplía la capacidad ya contabilizada; no se suma un nuevo entregable. Sin nuevas migraciones o dependencias.

## 10/11/2026 — Política aprobada de tipo de ubicación y conservación histórica

RF-010 / integridad 13.1: PATCH /ubicaciones/:id rechaza cambiar tipo si existen referencias operativas o documentales persistentes, incluidas históricas, para evitar que una antigua AULA deje de reconocerse en consultas por corte. La regla de inmutabilidad con uso es un acuerdo funcional aprobado en esta ronda, no una frase literal del RF. El renombrado y el mismo tipo permanecen permitidos. RNF-05 / apartado 14: conserva JWT, administrador global y auditoría transaccional existentes; no acredita usuario activo/revocación ni modifica asignaciones Cosmos. RF-033 a RF-041 conservan las responsabilidades del movimiento; no se modifica ese módulo.

Evidencia ejecutada: backend/src/modules/activos/ubicaciones/ubicaciones.service.spec.ts y lai/lai.service.spec.ts: 17/17, 10 nuevas. backend/test/activos/ubicaciones-tipo.e2e-spec.ts: 8/8 nuevas, HTTP /api/v1 y filtro público con persistencia y verificación JWT simuladas. Build, tipos y lint backend correctos. Prueba LAI de corte anterior simulada aprobada. Comando: npm run verify:ubicaciones-tipo.

Evidencia preparada, no ejecutada: backend/test/activos/ubicaciones-tipo.db.e2e-spec.ts, 12 casos omitidos por falta de entorno exclusivo; npm run verify:ubicaciones-db-e2e rechazó antes de conectar. La migración 20261110000000_proteger_tipo_ubicacion_documental coordina referencias JSON con FOR UPDATE del PATCH mediante KEY SHARE y revalida AULA. No se atribuye aceptación a esa migración ni a carreras PostgreSQL hasta ejecutarlas. Sin cierre global de RF o del 09; matriz sin cambios, 30/32 implementación y 9/32 aceptación.

## 10/11/2026 — Evidencia adicional de verificación física y hojas de vida

Integración cliente del contrato existente de verificaciones: selección de IDs del historial del elemento sin verificación asociada, revalidación del servidor y refresco posterior. Nueva solicitud individual de hoja de vida con clave independiente después de finalizar la anterior; los resultados conocidos siguen descargables y la captura anterior no se reemplaza. No se modifica el criterio de elegibilidad, el alcance autorizado ni la regla de estados.

Evidencia ejecutada: frontend/src/features/inventarios/api/verificacionesGeneraciones.test.ts (14 pruebas nuevas de selección, conflictos, resultados, identidad, estado, claves y cancelación del cliente); suite Frontend 207/207. Backend elementos.service.spec.ts 25/25 y scripts/verify-hoja-vida-pdf.cjs correcto (PDF real con persistencia simulada, captura posterior y PDF anterior conservado). Tipos, lint dirigido y build Frontend correctos. El comando focal npm run verify:verificaciones-generaciones ejecuta 33 pruebas incluyendo activosRealesApi.test.ts.

Esta evidencia acredita reglas/cliente y regresión simulada, no recorrido integrado ni aceptación de RF. La lista de PDF es local a la pantalla; no sustituye el almacenamiento backend o la consulta de Trabajos. Pendiente aceptación con Cosmos, permisos, Storage, worker y PostgreSQL reales. Se conservan los estados RF y las métricas previas.

## 10/11/2026 — Consumo de alertas y notificaciones de Plataforma

Conexión Frontend de las condiciones de conciliación relacionadas con RF-018/RF-019/RF-020 y consulta de contexto existente, sin cambiar las reglas que las producen o resuelven. Alertas globales y notificaciones individuales se consultan independientemente; la falta de permiso global no se usa para bloquear la bandeja personal. Solo TRABAJO_FALLIDO abierto se reconoce por endpoint genérico publicado; condiciones funcionales mantienen resolución desde su módulo. No se acredita cierre de RF-012 ni otros RF por esta conexión.

Evidencia ejecutada: seguimientoRealApi.test.ts, 26 casos nuevos de DTO/listas reales incluso con modo general mock, filtros exactos, credenciales/correlación, errores independientes, acciones permitidas, PATCH de lectura/leer-todas, lectura sin borrar eventos, retorno de registro distinto de notificación, ausencia de reintentos y navegación contextual segura. npm test: 193/193 en 20 archivos (base 167/19); TypeScript, ESLint dirigido y build correctos. Comando frontend: npm run verify:alertas-notificaciones.

Backend existente: build y verificador verify-alertas-recuperacion-focused.cjs aprobados con servicios Jobs/Alertas y doble de persistencia. No se ejecutan suites PostgreSQL de alertas/notificaciones ni validación Cosmos real. La aceptación pendiente incluye propiedad individual, lectura colectiva, permisos globales y resolución funcional correcta. Las rutas profundas publicadas por Movimientos/Entregas aún no tienen página propia: la interfaz conserva el enlace de origen como referencia y abre el módulo disponible, sin acreditar navegación exacta ni integración completa de esos módulos.

## 10/11/2026 — Entregable 32: consulta Frontend de procedencia técnica

Implementado consumo de GET /hojas-vida/elementos/:elementoId/procedencia. El expediente presenta valores históricos incorporados y vigentes guardados por separado, archivo derivado, registro/importación, hoja/fila, consolidación, versión y origen XLSM, sin inferir nuevas correspondencias, sobrescribir correcciones ni modificar documentos emitidos. La lista vacía solo se refiere a HOJA_VIDA_HISTORICA; errores de acceso/red no se muestran como falta de procedencia. Sin descarga de original ni permiso adicional por conocer sus metadatos.

Evidencia ejecutada: frontend/src/features/inventarios/api/procedenciaTecnica.test.ts, 11 casos nuevos de endpoint real, sesión/correlación, origen derivado/XLSM, entradas por campo, vacíos/null, respuesta vacía, errores 401/403/404, red y cancelación. npm test: 167/167 en 19 archivos, base 156/18. TypeScript, ESLint dirigido y build correctos; npm run verify:procedencia-tecnica es el comando focal frontend. Backend npm run verify:tecnicos-historicos aprobado: build, pruebas enfocadas con lector/PDF reales y persistencia simulada; no se presenta como PostgreSQL ni como nuevas unitarias de backend.

El 32 permanece parcial y su aceptación no aumenta: faltan correspondencias/otros campos aprobados y aceptación PostgreSQL/Cosmos/Storage con datos autorizados. La revisión de contratos 18–24 de Plataforma confirma oportunidades de consumo documental/alertas y preparación del piloto, no su ejecución. Paquetes actuales aceptan LAI_GENERAR/DOCUMENTO_GENERAR, no los PDF HOJA_VIDA_GENERAR; no se acredita ZIP de hojas de vida por aula por la sola existencia de POST /documentos/paquetes.

## 09/11/2026 — Consumo real de inventario y catálogo de ubicaciones

Avance de implementación Frontend para RF-001/002/004/005/006/007/009/010: alta con ubicacionId, placa original opcional, listado/paginación y filtros exactos, detalle real, PATCH permitido, POST de observación, verificación física básica e historial existente. Los soportes conservan carga/descarga autorizada del recorrido de RF-008. Estados y datos se leen del contrato correspondiente; el resumen no se interpreta como un expediente completo. Nueva página real de ubicaciones con alta y renombrado, sin adoptar la política abierta de cambio de tipo.

Evidencia ejecutada: frontend/src/features/inventarios/api/activosRealesApi.test.ts, 19 casos nuevos: resumen sin valores fabricados, filtros por UUID, estados del dominio, validación/restauración de filtros y página, detalle, alta/edición sin actor ni campos prohibidos, placa original/null, observación/verificación en endpoint propio, catálogo completo/paginado, alta/renombrado, 400/403/404/409 y red sin reintentos. Total npm test: 156/156 en 18 archivos frente a 137/17 de línea base. TypeScript, ESLint dirigido y build correctos. Comando focal: npm run verify:inventario-ubicaciones desde frontend.

Regresión backend ejecutada: 29/29 unitarias (elementos.service.spec.ts, ubicaciones.service.spec.ts) y 14/14 E2E (test/activos/elementos.e2e-spec.ts). La persistencia de esas comprobaciones es simulada; no se acredita PostgreSQL/JWKS/Cosmos real ni recorrido de navegador integrado. Las verificaciones Frontend nuevas no sustituyen aceptación de autorización, unicidad persistente o transacciones. Se conservan los estados de aceptación previos y la matriz global; la conexión no cierra los entregables 09/32.

## 09/11/2026 — LAI: previsualización Frontend desde el contrato documental

Corregido el consumidor de GET /lai/previsualizacion: UUID de aula y corte ISO UTC compartidos con los criterios de generación. Se elimina la consulta al listado general con nombre de aula y posible cliente mock. El DTO conserva filas, valores/fuentes, responsabilidad, vacíos y advertencias; no se reconstruye en Frontend la selección histórica o la descripción oficial. La vista se invalida al cambiar aula/corte y no sustituye errores por muestras o por un resultado vacío exitoso.

Evidencia ejecutada: frontend/src/features/inventarios/api/laiPrevisualizacion.test.ts, 12 casos nuevos de endpoint exacto sin mocks productivos, autenticación/correlación, fechas normalizadas, igualdad de criterios preview/generación, vacíos/fuentes/advertencias, corte alternativo, validación previa, resultado vacío, 400/401/403/red y AbortSignal. npm test: 137/137 en 17 archivos (base 125/16). TypeScript, ESLint dirigido y build aprobados. Comando focal: npm run verify:previsualizacion-lai desde frontend.

Backend existente ejecutado: 9/9 unitarias de selección/servicio LAI en dos suites y 9/9 E2E de autorización en lai-autorizacion.e2e-spec.ts. La E2E usa configuración HTTP pública y guards, con servicios de datos y validación JWT simulados; no acredita PostgreSQL/Cosmos real. No se cambian los estados de aceptación de los RF de LAI ni la métrica de entregables. Esta corrección de consumo no equivale a aprobación institucional o verificación persistente del XLSX.

## 09/11/2026 — RF-030: consumo Frontend de evidencias, corrección y procedencia

Implementado el enlace de evidencias del mismo elemento al crear mantenimiento; selección basada en historial y vínculos del listado, con revalidación definitiva del servidor. Cada mantenimiento muestra sus soportes y utiliza la descarga autorizada existente. Se consume PATCH de descripción/resultado sin modificar fecha/responsable/tipo/estado/evidencias, y GET de procedencia muestra origen publicado o ausencia explícita sin fabricar datos. Los cambios de estado, actor y auditoría siguen a cargo del backend existente.

Evidencia ejecutada: frontend/src/features/inventarios/api/mantenimientosApi.test.ts (15 casos nuevos: selección libre/ocupada/verificada/desconocida, creación con/sin soportes, corrección parcial y campos prohibidos excluidos, rechazo de vacíos, procedencia importada/nula, errores 403/404/409 y pérdida de red sin reintento). Total npm test: 125 aprobadas / 16 archivos frente a 110 / 15 en la línea base de esta ejecución. TypeScript, ESLint dirigido y build aprobados. Comando focal frontend: npm run verify:mantenimientos.

Regresión backend ejecutada: npm test -- --runInBand --runTestsByPath src/modules/activos/mantenimientos/mantenimientos.service.spec.ts src/modules/activos/mantenimientos/actor-auditoria.spec.ts → 10/10 en 2 suites. Persistencia simulada; no acredita transacciones PostgreSQL ni Cosmos/JWKS real. Los tests de cliente simulan HTTP, no se presenta como recorrido de aceptación de navegador/API.

RF-030 conserva aceptación parcial: falta el recorrido con API, PostgreSQL, actor/ámbito y Storage reales, concurrencia por disponibilidad de evidencia y contraste de documentos nuevos/emitidos. El refresco del historial consume RF-010 existente; no se introduce transición nueva. No se aumenta la aceptación global ni se recalcula la matriz de entregables.

## Estado vigente — entregable 32, datos técnicos históricos (06/11/2026)

Bloque del Plan de Núcleo: HOJA_VIDA_HISTORICA v1 completa campos históricos marca/serie/modelo/tipoUso desde BD del XLSM por código exacto y único, sin sobrescribir correcciones, datos existentes o PDFs emitidos. Staging/revisión/confirmación/consolidación y procedencia por campo reutilizan Importaciones. El original de 192,6 MB se lee pasivamente y se extraen 1.154 filas/5 columnas a XLSX estático pequeño antes de cargarlo; extracción, lector y PDF comprobados, persistencia simulada. No se importaron esas filas a la base operativa.

[Contrato 17](../Contratos/17-importacion-tecnicos-historicos.md) contiene el mapeo, comando, decisiones pendientes y escenario protegido npm run verify:tecnicos-historicos-db (no ejecutado sin base exclusiva confirmada). GET /hojas-vida/elementos/:elementoId/procedencia permite consultar archivo/fila/fecha/versión por campo incorporado, con permiso y ámbito.

**Métrica inicial/final: 30/32 implementados (93,75 %), parciales 09 y 32; aceptación suficiente 9/32 (28,13 %), sin nuevos cierres.** El 32 avanza internamente pero no queda completo. Pendientes: aceptación PostgreSQL/worker/Storage y Cosmos, códigos sin equivalencia fiable, homologación de otras columnas/orígenes y fechas históricas. Siguiente paso: aceptar este recorrido y resolver las filas detenidas; no se inicia otro origen.


## Estado vigente — entregable 29 Backend (06/11/2026)

Implementada generación PDF por aula mediante POST /api/v1/documentos/generaciones con tipo HOJA_VIDA y solicitud.aulaId, compatible con el individual por elementoId. Captura coherente congelada, excluidos/causas, duplicados de placa, trabajos hijos estables, reintentos, progreso/contadores y PDFs individuales autorizados. Sin ZIP ni Frontend. Véase [contrato 16](../Contratos/16-lote-hojas-vida-aula.md), que define el consumo de Frontend, límites y comando persistente protegido.

**Métrica inicial: 29/32 implementados y 9/32 aceptación suficiente. Final: 30/32 implementados (93,75 %), dos parciales (09,32), ninguno no implementado; aceptación suficiente 9/32 (28,13 %), 22 parciales y uno pendiente.** Comprobaciones enfocadas con simulación de persistencia y PDFs/hilos reales; build/tipos/lint correctos. No se ejecutó PostgreSQL porque falta base exclusiva confirmada. PDF es la salida elegida; no se declara aprobación frente a RF-083.

Continuidad: equipo de aceptación debe configurar TEST_DATABASE_URL exclusiva, distinta de DATABASE_URL, y TEST_DATABASE_CONFIRMED=true, ejecutar npm run verify:hojas-vida-aula-db y comprobar fallos/reinicio con base, Storage y worker reales, además de Cosmos oficial. No hay migraciones nuevas. Los estados y pendientes anteriores siguientes son históricos salvo los acuerdos externos todavía abiertos.


Actualización de consolidación PDF (06/11/2026): datos técnicos vigentes combinados por clave, PATCH conserva campos omitidos, serial nuevo comprobado en nueva generación sin alterar origen/PDF anterior; resultado separado de observaciones y continuaciones numeradas. 22 mantenimientos en cuatro páginas, renderizado y extracción reales; persistencia simulada, PostgreSQL no ejecutado. **PDF es la salida elegida de esta implementación; RF-083 exige formato Excel para origen Excel y sigue sin aprobación/cierre institucional.** No aumenta aceptación: 9/32 suficientes; implementación elegida 29/32. Detalle y límites en contrato 15, apartado de consolidación.


## Estado vigente — entregable 28 (06/11/2026)

Hoja de vida individual PDF implementada desde la referencia adjunta. Contrato y mapeo: [15-hoja-vida-pdf](../Contratos/15-hoja-vida-pdf.md). Se reutilizan HojasVidaService, Jobs, Storage, auditoría e instantánea inmutable de GeneracionDocumento; sin migraciones nuevas. Renderizado real comprobado (foto 2:1, ausencia, 22 mantenimientos y continuaciones), integración de persistencia simulada; build, tipos y lint correctos. Original preservado con huella/procedencia. Sin base exclusiva confirmada no se ejecutó PostgreSQL. Aceptación disponible con npm run verify:hoja-vida-pdf-db y guard TEST_DATABASE_URL/TEST_DATABASE_CONFIRMED; requiere también validación Cosmos y diseño institucional.

Métrica inicial: 28/32 implementados y 9/32 aceptación suficiente. Final: **29/32 implementados (90,63 %), 2 parciales (09,32), 1 no implementado (29)**. **9/32 aceptación suficiente (28,13 %), 21 parciales y 2 pendientes**. El 28 solo cambia de pendiente a parcial en aceptación. Entregable 29 fuera de alcance; no equivale a RF-028 ni RF-029. Historial anterior conservado a continuación.


## 04/11/2026 — LAI real: implementación del entregable 26

El entregable 26 pasa de no implementado a completo en código: solicitar, trabajo, instantánea persistente, renderizado XLSX, almacenamiento y descarga. Evidencia ejecutada: [renderizador](../../backend/src/modules/activos/lai/renderizador-lai.service.spec.ts), [selección histórica](../../backend/src/modules/activos/lai/lai.service.spec.ts), [reglas del DTO](../../backend/src/modules/activos/domain/previsualizar-lai.spec.ts), [recorrido HTTP y disco](../../backend/test/activos/generaciones-lai.e2e-spec.ts), [autorización existente](../../backend/test/activos/lai-autorizacion.e2e-spec.ts). Con npm run verify:nucleo-lai pasaron 18 unitarias (4 suites) y 14 E2E (2 suites); 7 unitarias y 5 E2E son nuevas. Build, tipos sin emisión, lint y prisma validate correctos. No se ejecutaron suites completas ni PostgreSQL. Prisma generate se intentó y falló por EPERM al reemplazar la DLL de motor de Windows; no se detuvieron otros procesos.

RF-022 a RF-025 y RF-032 avanzan a evidencia de XLSX real con diseño de referencia, literalidad, campos vacíos y advertencias; conservan aceptación parcial. Los casos de placas repetidas se cubren en el dominio del DTO; las advertencias no son una condición de rechazo del renderer. Las E2E nuevas conservan servicio de generaciones, JobsService, renderizador, StorageService/política y disco reales; sustituyen Prisma, captura de datos, JWT criptográfico y el reclamo del worker. No acreditan snapshot/FK/lease/rollback PostgreSQL ni JWKS real. La selección histórica continúa probada con dobles y evidencia histórica previa, no fue reejecutada contra PostgreSQL en esta ronda.

Se comprobó 0, 3 y 160 elementos, tres secciones, más filas que el modelo y descripción extensa con continuaciones, placas textuales, ausencia de datos personales del ejemplo/ID interno, XLSX reabierto y resultado descargado. Se inspeccionó una vista orientativa de A1:K37; el importador visual convierte blancos y cadenas numéricas, por lo que se restauraron esos valores solo en la vista en memoria. No se modificó el XLSX para esa vista; no equivale a impresión Excel nativa ni aprobación institucional.

Matriz fija: inicial 27 completos, 2 parciales (09,32), 3 no implementados (26,28,29). Final 28 completos, 2 parciales (09,32), 2 no implementados (28,29), 32 total: **28/32 = 87,50 %**. Aceptación suficiente conserva **9/32 = 28,13 %**; 26 pasa de evidencia pendiente a parcial por HTTP/XLSX/disco real con persistencia simulada: **9 suficientes, 20 parciales, 3 pendientes**. No se cambia el denominador ni se equipara a horas de trabajo. La falta de aprobación institucional/impresión es aceptación pendiente, no se declara la plantilla aprobada.

## 04/11/2026 — Evidencia puntual: actor y adaptador de mantenimiento

- Entregable 09, parcial: altas/correcciones de profesores y mantenimiento toman UsuarioActual y auditan en la transacción. Evidencia: [actor-auditoria.spec.ts](../../backend/src/modules/activos/mantenimientos/actor-auditoria.spec.ts), 8 casos. Se comprueba actor no suplantable, responsable independiente, creación sin transición, valores anteriores/posteriores y propagación del fallo sin confirmar el callback simulado. No demuestra rollback PostgreSQL.
- Entregable 32, antes no implementado, ahora parcial: fuente MANTENIMIENTO versión 1 para elementos existentes vigentes. Evidencia: [adaptador y procedencia](../../backend/src/modules/activos/mantenimientos/importacion-mantenimientos.service.spec.ts), [conexión al motor común](../../backend/src/modules/activos/mantenimientos/importacion-mantenimientos.pipeline.spec.ts). XLSX real en memoria; persistencia y lease simulados. Se cubren errores por fila, identidad exacta, revalidación de vigencia, responsable, idempotencia por registro y resultados de procedencia; no cambia el estado operativo. Otros orígenes de migración permanecen fuera de este cierre.
- RF-030 y RF-031 (mantenimiento/hoja de vida): [lectura del expediente](../../backend/src/modules/activos/hojas-vida/hojas-vida.service.spec.ts) conserva mantenimiento histórico y expone su identificador para consultar procedencia; [dominio documental](../../backend/src/modules/activos/domain/hoja-vida.spec.ts) conserva elegibilidad y formato previo. No se generó un documento final ni se validaron plantillas.
- Ejecución acotada: `npm run verify:nucleo-mantenimientos`, `npx tsc --noEmit --incremental false --project tsconfig.json`, `npm run lint` desde backend. Resultado final: 47/47 casos en 7 suites correctos (29 nuevos), tipos y lint correctos; límites de evidencia en continuidad. No se ejecutaron PostgreSQL, migraciones, pilotos ni aceptación integral. No hay TEST_DATABASE_URL ni confirmación de base exclusiva en el entorno de esta ronda.
- Métrica fija tras la implementación: 27 completos, 2 parciales (09,32), 3 no implementados (26,28,29) de 32; **84,38 %**. Aceptación permanece **9 suficientes, 19 parciales y 4 pendientes**, **28,13 %**. El 32 conserva aceptación integral pendiente; las pruebas unitarias nuevas aportan evidencia limitada y no reclasifican la aceptación de todo ese entregable. Los porcentajes cuentan entregables, no esfuerzo. No se modifica la clasificación RF global por estos dobles.

Último cierre del 04/11/2026: aislamiento de consumidores de profesores/ubicaciones implementado mediante ActivosApi; recuperación de evidencias/fotos mediante reservas persistentes en Trabajo y worker existente (RF-008/RNF-17); actor/auditoría transaccional de Ubicaciones incorporados. Tipos/lint correctos; 19 unitarias de contratos/consumidores, 21 de recuperación/Storage/evidencias/fotos, 4 de Ubicaciones y 16 E2E simuladas relacionadas ejecutadas. Se añadieron pruebas con disco temporal para limpieza idempotente, asociación conservada, reserva incongruente, error y agotamiento de intentos. Prisma está simulado en esas pruebas: reinicio, lease, FK y commit PostgreSQL reales siguen pendientes. La matriz de aceptación permanece 9 suficientes, 19 parciales, 4 pendientes sobre 32 entregables; no equivale a RF-001–032 ni a Cosmos real.

Avance del 04/11/2026 (implementación, sin nueva aceptación persistente): RF-005 incluye coincidencia de ID interno UUID en `buscar`; RF-014/016 incorporan propiedad al registrar el original y recuperación ligada a versión mediante `originales-inventarios.service.ts`; RF-028 incorpora carga/consulta/descarga de fotos por grupo, propiedad y ámbitos, manteniendo la foto compartida en los datos de hojas de vida. Se ejecutaron 8 unitarias de inventarios/originales, 11 relacionadas con fotografías/política/evidencias, 3 E2E HTTP con servicios y verificador JWT sustituidos y 25 unitarias de Elementos; tipos y lint correctos. Estos conteos corresponden a comandos distintos. La suite PostgreSQL de autorización ajusta su archivo válido al autor del gestor; la de Elementos añade búsqueda por UUID. Ambas quedan sin ejecutar por ausencia de base exclusiva confirmada. La clasificación de aceptación RF permanece igual.

RF-008, avance del 04/11/2026: carga multipart, metadatos y descarga por elemento implementados en `archivos-evidencias.controller.ts` y `archivos-evidencias.service.ts`, reutilizando StorageService y la asociación auditada existente. Pasaron 34 unitarias relacionadas y 3 E2E HTTP simuladas; tipos y lint correctos. Se prueban compensación del archivo nuevo, rechazo por ámbito/autoría, transporte multipart y respuesta binaria. **Parcial**: falta ejecutar el recorrido conjunto HTTP/disco/PostgreSQL en base exclusiva confirmada y JWT/JWKS real. La E2E sustituye el servicio del recorrido y el verificador JWT, por lo que no demuestra persistencia real.

La revisión más reciente implementa orden de historial por secuencia de registro mediante la migración `20261027090000_secuencia_historial`; el relleno previo usa fecha e ID como aproximación. [La prueba de concurrencia](../../backend/test/activos/elementos.concurrencia.e2e-spec.ts) comprueba secuencias sin huecos y el orden de un mantenimiento con fecha efectiva antigua. [La verificación de migración](../../backend/scripts/verify-migracion-historial.cjs) prueba datos antiguos, empates y rollback en un esquema temporal. Los requisitos cuyo criterio incluye identidad, archivos recuperables o documentos finales permanecen parciales.

## Estado de criterios RF-001 a RF-032

La evidencia concreta y las dependencias se detallan en las tablas posteriores. Estado de cierre: RF-002, RF-013, RF-015, RF-017, RF-021, RF-026: **verificado** para el comportamiento de backend cubierto por pruebas. RF-001, RF-004 a RF-012, RF-014, RF-016, RF-018 a RF-020, RF-022 a RF-025, RF-028 a RF-032: **parcial**, por autorización, acceso a archivos, interfaz o exportaciones reales. RF-003: **no verificado**, porque la regla inicial difiere del criterio documentado. RF-027: **parcial**, por generación documental pendiente. La clasificación no implica aprobación integral del sistema.

## Contratos de Núcleo revisados

Se revisaron las rutas públicas siguientes y sus servicios; no se identificaron respuestas quemadas en código de producción. Las pruebas usan datos simulados o bases temporales. La revisión no acredita que Frontend ya consuma los contratos ni que estén autorizados.

- Elementos: `POST /elementos`, `GET /elementos`, `GET /elementos/:id`, `PATCH /elementos/:id`, `GET /elementos/:id/historial`, `POST /elementos/:id/observaciones`, `POST /elementos/:id/evidencias`, `POST /elementos/:id/verificaciones`.
- Ubicaciones: `GET /ubicaciones`, `POST /ubicaciones`, `PATCH /ubicaciones/:id`.
- Profesores: `GET /profesores-responsables`, `POST /profesores-responsables`, `PATCH /profesores-responsables/:id`, `GET /profesores-responsables/:id/inventarios`, `GET /profesores-responsables/:id/elementos`.
- Inventarios: `POST /inventarios-profesores`, `GET /inventarios-profesores/:id`, `GET /inventarios-profesores/:id/filas`, `GET /inventarios-profesores/buscar-placa/:placa`.
- Conciliación: `POST /conciliacion/elementos/:id`, `POST /conciliacion/inventarios/:inventarioId`, `GET /conciliacion/pendientes`, `GET /conciliacion/conflictos/:id`, `POST /conciliacion/conflictos/:id/resolver`.
- Documentos y mantenimiento: `GET /lai/previsualizacion`, `GET /hojas-vida/elegibles`, `GET /hojas-vida/elementos/:elementoId`, `GET /hojas-vida/previsualizacion-lote`, `GET /elementos/:id/mantenimientos`, `POST /elementos/:id/mantenimientos`, `PATCH /mantenimientos/:id`, `POST /grupos-similares`, `POST /grupos-similares/:id/fotografia`.

| RF | Requisito (resumen) | Endpoint o servicio | Prueba clave |
| --- | --- | --- | --- |
| RF-001 | Alta con nombre y ubicación; placa opcional | `POST /elementos` | Alta con y sin placa |
| RF-002 | Placa única entre vigentes | `POST /elementos` | Duplicado vigente devuelve `409 PLACA_DUPLICADA` |
| RF-003 | Elemento sin profesor responsable | `POST /elementos` | Queda en responsabilidad `Sin funcionario` |
| RF-004 | Campos ausentes no bloquean | `GET /elementos/:id` | Elemento incompleto sigue operable |
| RF-005 | Búsqueda y filtros combinables | `GET /elementos` | Filtros combinados |
| RF-006 | Vistas por aula, ubicación y profesor | `GET /elementos` con `aulaId`, `ubicacionId`, `profesorId` | El mismo elemento aparece en varias vistas sin copias |
| RF-007 | Observaciones cronológicas | `POST /elementos/:id/observaciones` | Autor, fecha, texto y vínculo opcional |
| RF-008 | Evidencias | `POST /elementos/:id/evidencias` | Se conserva tipo, fecha, autor y relación |
| RF-009 | Verificaciones físicas | `POST /elementos/:id/verificaciones` | Guarda ubicación observada, estados y observaciones |
| RF-010 | Historial | `GET /elementos/:id/historial` | Secuencia reconstruible antes y después de una verificación |
| RF-011 | Baja sin borrar | Servicio interno de cambio de vigencia | Sale de activos y permanece en histórico |
| RF-012 | Bandeja de depuración | Sin dueño definido; ver decisiones abiertas | Pendiente de asignación |

El mapeo RF a persona es una propuesta; el plan asigna RF-001 a RF-032 al frente completo. El filtro por profesor depende de datos de la Persona B, consumidos vía contrato y no por tablas.

## Verificación de Persona A — 27 de octubre de 2026

| RF | Estado y evidencia |
| --- | --- |
| RF-001 | Verificado parcialmente: E2E HTTP simulado cubre alta con y sin placa y falta de ubicación; E2E con PostgreSQL cubre alta con placa, ubicación inexistente y rechazo de `PENDIENTE_DE_UBICACION` en el alta manual. Sigue pendiente la autorización por aula. |
| RF-002 | Verificado en PostgreSQL: el alta de una placa normalizada duplicada devuelve 409 y puede reutilizarse tras cerrar la vigencia anterior. |
| RF-003 | Pendiente de aclaración: el alta actual inicia en `PENDIENTE`, mientras el resumen de esta tabla indica `Sin funcionario`. No se ha cambiado la regla. |
| RF-004 | Cubierto por prueba unitaria para campos opcionales ausentes; falta validación funcional completa con permisos. |
| RF-005 | Verificado parcialmente en HTTP con PostgreSQL: búsqueda, aula, estado y paginación combinados; se probaron valores de las cinco dimensiones de estado. Falta medición con volumen representativo y autorización. |
| RF-006 | Cubierto por pruebas unitarias de filtros por aula, ubicación y profesor; falta recorrido integral con permisos y datos oficiales. |
| RF-007 | Verificado en HTTP con PostgreSQL: una observación permanece en el historial después de la baja; falta identidad autenticada. |
| RF-008 | Persistencia de metadatos y auditoría comprobada en el recorrido PostgreSQL; pendiente validar el archivo real y el acceso autorizado desde el endpoint. |
| RF-009 | Verificado parcialmente: el recorrido PostgreSQL comprueba la actualización de estados e historia; el E2E real comprueba rechazo de evidencia inexistente sin persistir verificación ni cambio de estado. Falta autorización. |
| RF-010 | Verificado en PostgreSQL para eventos de estado, ubicación, responsabilidad, mantenimiento, observaciones, evidencias y verificaciones en los recorridos disponibles; falta integración de acceso por ámbito. |
| RF-011 | Verificado en HTTP y PostgreSQL: la baja deja el historial consultable, excluye el elemento del filtro `VIGENTE` y permite reutilizar la placa. |

La ejecución `npm run verify:activos-db-e2e` utiliza un esquema temporal migrado. Los controladores y servicios de elementos y ubicaciones consultan Prisma; las respuestas simuladas identificadas pertenecen a pruebas y no se sirven desde esos controladores o servicios. Las verificaciones indicadas no sustituyen las pruebas con Cosmos, carga autorizada ni rendimiento con datos representativos.

## Piloto de volumen y concurrencia — 27 de octubre de 2026

- **RF-002:** cinco altas HTTP simultáneas con la misma placa produjeron una respuesta 201 y cuatro respuestas 409 `PLACA_DUPLICADA`; PostgreSQL conservó un único elemento vigente. La prueba corre mediante `npm run verify:activos-db-e2e` en un esquema temporal.
- **RF-005:** `npm run pilot:activos-volumen` creó 10.000 elementos y 50 ubicaciones sintéticas; 3.334 elementos no tenían placa y 2.000 estaban dados de baja. La consulta del servicio combinó texto, estado operativo, ubicación y página de 25; obtuvo 34 coincidencias. Después de una ejecución de calentamiento, diez mediciones locales dieron mínimo 1,88 ms, mediana 2,19 ms y p95/máximo 3,44 ms. El valor incluye las consultas del servicio a PostgreSQL, pero no la red HTTP ni autorización; no representa un ambiente de producción.
- **RF-009 y RF-010:** después de corregir el fallo detectado en el piloto, tres verificaciones HTTP simultáneas registran los tres eventos, sus estados históricos y sus auditorías en una secuencia coherente; el orden de las verificaciones en el historial coincide con esa secuencia. La suite de PostgreSQL pasó con 9 pruebas. La concurrencia cruzada con otros flujos sigue pendiente de revisión.

El piloto no determina un objetivo de tiempo ni demuestra rendimiento con datos institucionales y carga concurrente representativa. Sus datos y el esquema temporal se eliminan al terminar.

## Evidencia de RF-001 a RF-012

| RF | Evidencia principal y límite |
| --- | --- |
| RF-001 | [Alta HTTP](../../backend/test/activos/elementos.db.e2e-spec.ts) y [pruebas de Elementos](../../backend/src/modules/activos/elementos/elementos.service.spec.ts); permisos por aula pendientes. |
| RF-002 | [Altas concurrentes](../../backend/test/activos/elementos.concurrencia.e2e-spec.ts) y restricción parcial en PostgreSQL. |
| RF-003 | [Alta inicial](../../backend/src/modules/activos/elementos/elementos.service.ts) usa `PENDIENTE`; discrepancia con `SIN_FUNCIONARIO` sin resolver. |
| RF-004 | [Prueba de Elementos](../../backend/src/modules/activos/elementos/elementos.service.spec.ts) para datos incompletos; exportación real pendiente. |
| RF-005 | [Pruebas HTTP reales](../../backend/test/activos/elementos.db.e2e-spec.ts) y [piloto](../../backend/scripts/seed-volumen.cjs); permisos pendientes. |
| RF-006 | [Pruebas de filtros](../../backend/src/modules/activos/elementos/elementos.service.spec.ts); integración de acceso por ámbito pendiente. |
| RF-007 | [Prueba de historia tras baja](../../backend/test/activos/elementos.db.e2e-spec.ts); actor autenticado pendiente. |
| RF-008 | [Validación de referencia](../../backend/test/activos/elementos.db.e2e-spec.ts) y [archivo real de prueba](../../backend/scripts/verify-activos-api.cjs); recuperación autorizada pendiente. |
| RF-009 | [Verificación real y rollback](../../backend/test/activos/elementos.db.e2e-spec.ts), [concurrencia](../../backend/test/activos/elementos.concurrencia.e2e-spec.ts); identidad pendiente. |
| RF-010 | [Historia y concurrencia](../../backend/test/activos/elementos.concurrencia.e2e-spec.ts) y [migración poblada](../../backend/scripts/verify-migracion-historial.cjs): secuencia por elemento para los siete tipos; el orden anterior a la migración se reconstruye por fecha e ID. Acceso autorizado por ámbito pendiente. |
| RF-011 | [Baja e historia](../../backend/test/activos/elementos.db.e2e-spec.ts); documento exportado histórico pendiente. |
| RF-012 | [Servicio de conciliación](../../backend/src/modules/activos/conciliacion/conciliacion.service.ts) muestra candidatos, decisión y alertas; bandeja completa filtrable y autorizada pendiente. |

## Complemento de trazabilidad RF-013 a RF-032

| RF | Evidencia y estado |
| --- | --- |
| RF-013 | Creación independiente de Cosmos: [prueba de profesores](../../backend/src/modules/activos/profesores-responsables/profesores-responsables.service.spec.ts). |
| RF-014 | Versiones y referencia al original: [verificador PostgreSQL](../../backend/scripts/verify-activos-api.cjs); [E2E concurrente](../../backend/test/activos/elementos.concurrencia.e2e-spec.ts) comprueba versiones 1 y 2, filas y auditorías sin perder la anterior. Carga HTTP autorizada pendiente. |
| RF-015 | Inmutabilidad de filas: [pruebas de PostgreSQL](../../backend/test/activos/modelo-minimo.db.e2e-spec.ts). |
| RF-016 | Búsqueda de placas en fuentes vigentes: [pruebas de inventarios](../../backend/src/modules/activos/inventarios-profesores/inventarios-profesores.service.spec.ts); requiere acceso autorizado al original. |
| RF-017 | Coincidencia única: [pruebas de conciliación](../../backend/src/modules/activos/conciliacion/conciliacion.service.spec.ts). |
| RF-018 | Sin coincidencias y alerta: [pruebas de conciliación](../../backend/src/modules/activos/conciliacion/conciliacion.service.spec.ts), [PostgreSQL](../../backend/scripts/verify-activos-api.cjs). |
| RF-019 | Coincidencias múltiples: [pruebas de conciliación](../../backend/src/modules/activos/conciliacion/conciliacion.service.spec.ts); bandeja de alertas autorizada pendiente. |
| RF-020 | Traspaso firmado posterior preservado: [verificador PostgreSQL](../../backend/scripts/verify-activos-api.cjs); política automática para fuente posterior no validada. |
| RF-021 | Vista agrupada completa por profesor implementada en `conciliacion.service.ts` y probada con unitarias y PostgreSQL: diferencia confirmados, pendientes, inconsistencias y bajas con totales consolidados (`?agrupado=true`). |
| RF-022 | Datos por ubicación y fecha en [pruebas LAI](../../backend/src/modules/activos/domain/previsualizar-lai.spec.ts); generación real pendiente de motor y plantilla. |
| RF-023 | Descripción literal en [pruebas LAI](../../backend/src/modules/activos/domain/previsualizar-lai.spec.ts); comparación de la celda exportada pendiente. |
| RF-024 | Filas sin placa o responsable en [pruebas LAI](../../backend/src/modules/activos/domain/previsualizar-lai.spec.ts); exportación real pendiente. |
| RF-025 | Advertencias en [pruebas LAI](../../backend/src/modules/activos/domain/previsualizar-lai.spec.ts); descarga no bloqueante pendiente de generación documental. |
| RF-026 | Elegibilidad en [pruebas de dominio](../../backend/src/modules/activos/domain/hoja-vida.spec.ts). |
| RF-027 | Un DTO por elegible en [prueba de lote](../../backend/src/modules/activos/hojas-vida/hojas-vida.service.spec.ts); archivos y trabajos persistentes pendientes. |
| RF-028 | Referencia compartida y huella comprobadas en [PostgreSQL](../../backend/scripts/verify-activos-api.cjs); acceso autorizado y archivos exportados pendientes. |
| RF-029 | Fotografía vacía no bloquea previsualización en [prueba de lote](../../backend/src/modules/activos/hojas-vida/hojas-vida.service.spec.ts); generación y presentación en interfaz pendientes. |
| RF-030 | Registro de mantenimientos en [pruebas](../../backend/src/modules/activos/mantenimientos/mantenimientos.service.spec.ts); validación de documento exportado y evidencia recuperable pendientes. |
| RF-031 | Historia y datos vigentes después de traslado y traspaso en [PostgreSQL](../../backend/scripts/verify-activos-api.cjs); exportación pendiente. |
| RF-032 | Detección de placas repetidas en [pruebas LAI](../../backend/src/modules/activos/domain/previsualizar-lai.spec.ts); validación sobre el archivo generado pendiente. |

El estado de RF-001 a RF-012 figura arriba. [Pruebas HTTP y PostgreSQL de concurrencia](../../backend/test/activos/elementos.concurrencia.e2e-spec.ts) cubren además verificaciones frente a edición, baja y movimiento y conciliaciones simultáneas. [Piloto de volumen](../../backend/scripts/seed-volumen.cjs) mide consultas y previsualizaciones con datos sintéticos.

## Revisión cruzada y medición ampliada — 27 de octubre de 2026

- Ubicación: [LAI](../../backend/src/modules/activos/lai/lai.service.ts) utiliza los intervalos de asignación y vigencia a la fecha de corte; [hojas de vida](../../backend/src/modules/activos/hojas-vida/hojas-vida.service.ts) lee la ubicación actual en `RepeatableRead`. Los documentos finales siguen pendientes del motor y las plantillas.
- Responsabilidad y fuente: LAI asocia filas oficiales aplicables por profesor, placa y fecha; hojas de vida lee el responsable vigente. [Pruebas LAI](../../backend/src/modules/activos/domain/previsualizar-lai.spec.ts), [pruebas de lote](../../backend/src/modules/activos/hojas-vida/hojas-vida.service.spec.ts) y [verificador PostgreSQL](../../backend/scripts/verify-activos-api.cjs) respaldan partes de esas reglas.
- Contratos: [contrato interno de activos](../../backend/src/modules/activos/contracts/activos-api.ts), [DTO LAI](../../backend/src/modules/activos/domain/previsualizar-lai.ts) y [DTO de hoja de vida](../../backend/src/modules/activos/domain/hoja-vida.ts) no exponen entidades Prisma. Queda pendiente validar los archivos contra las plantillas institucionales.
- Las vistas de detalle de `movimientos-internos.service.ts`, `traspasos-responsabilidad.service.ts` y `bajas.service.ts` incluyen relaciones Prisma de `elemento`. La búsqueda de accesos directos a delegados y el lint de importaciones no detectan estas lecturas anidadas.

Piloto local: 10.000 elementos, 50 ubicaciones, 50 profesores y 50 inventarios; historia sintética de 500 observaciones y 500 mantenimientos. La fotografía del piloto usa metadatos sintéticos y no acredita lectura de un binario. Diez mediciones de servicio posteriores a un calentamiento, en milisegundos:

| Consulta | Mínimo | Mediana | P95 | Máximo |
| --- | ---: | ---: | ---: | ---: |
| Combinada | 1,83 | 2,17 | 3,16 | 3,16 |
| Placa | 0,92 | 1,11 | 1,51 | 1,51 |
| Aula | 1,40 | 1,72 | 2,01 | 2,01 |
| Profesor | 1,52 | 1,73 | 2,08 | 2,08 |
| Historial, 1.000 eventos | 7,68 | 8,72 | 10,15 | 10,15 |
| Ubicaciones, lista sin paginar | 0,61 | 0,73 | 0,89 | 0,89 |
| Placa oficial | 1,15 | 1,42 | 1,59 | 1,59 |
| LAI de aula | 11,56 | 12,65 | 14,02 | 14,02 |
| Lote de hojas de vida | 14,95 | 25,57 | 28,20 | 28,20 |
| Conciliación de inventario | 402,95 | 418,76 | 445,81 | 445,81 |

`EXPLAIN (ANALYZE, BUFFERS)` utilizó los índices de placa normalizada, ubicación actual y profesor/vigencia en las tres consultas examinadas. La conciliación hace operaciones por elemento y merece medición con datos y carga representativos antes de proponer cambios. En esa ejecución anterior la ruta de ubicaciones aún no estaba paginada. Los tiempos no incluyen red HTTP ni permisos y no son objetivos de producción.

## Cierre de mediciones con 30 muestras — 27 de octubre de 2026

Pilotos ejecutados en esquemas temporales: 10.000 elementos/50 ubicaciones y 100.000/500. El P95 usa el valor en la posición `ceil(0,95 × 30)` después de ordenar. Valores en milisegundos; cada celda es mínimo / mediana / P95 / máximo.

| Consulta | 10.000 | 100.000 |
| --- | --- | --- |
| Filtros combinados | 1,64 / 2,04 / 2,85 / 2,86 | 1,74 / 1,89 / 2,42 / 3,25 |
| Búsqueda de texto | 11,75 / 13,44 / 17,42 / 26,49 | 102,76 / 106,07 / 130,56 / 132,58 |
| Placa | 0,78 / 1,15 / 1,47 / 1,82 | 0,75 / 0,85 / 1,23 / 1,35 |
| Aula | 1,24 / 1,60 / 2,35 / 2,46 | 1,26 / 1,43 / 2,23 / 2,28 |
| Profesor | 1,43 / 1,85 / 2,55 / 2,58 | 8,42 / 9,53 / 13,98 / 15,60 |
| Historial de 1.000 eventos | 7,82 / 8,66 / 10,83 / 12,64 | 7,12 / 7,53 / 9,08 / 9,34 |
| Ubicaciones paginadas, volumen inicial | 0,77 / 0,85 / 1,47 / 1,69 | 1,01 / 1,14 / 1,49 / 1,56 |
| Ubicaciones paginadas, 1.000 | 1,21 / 1,55 / 2,66 / 2,80 | 1,26 / 1,40 / 1,88 / 1,96 |
| Búsqueda de placa oficial | 1,19 / 1,55 / 2,66 / 2,69 | 5,19 / 5,47 / 6,13 / 7,14 |
| LAI de aula | 11,79 / 13,24 / 15,28 / 16,65 | 18,55 / 20,11 / 23,38 / 24,16 |
| Lote de hojas de vida | 15,28 / 26,77 / 31,10 / 39,25 | 23,02 / 24,38 / 28,24 / 30,41 |
| Conciliación de inventario | 405,45 / 433,05 / 496,14 / 497,67 | 3.193,10 / 3.592,14 / 10.532,02 / 10.610,66 |

El inventario conciliado tenía 200 y 2.000 filas, respectivamente. Los planes explicados de texto usaron `Seq Scan`: 3,93 ms y 50,34 ms; los planes de filtros combinados usaron el índice de ubicación: 0,07 ms y 0,131 ms. Esos tiempos son los del SQL explicado, no los de extremo a extremo del servicio. Los datos son sintéticos, los tiempos no incluyen HTTP ni autorización y el esquema se elimina al finalizar. La propuesta de índice está en decisiones abiertas.


## Mediciones finales con secuencia de historial — 27 de octubre de 2026

Treinta muestras después de calentamiento, milisegundos: mínimo / mediana / P95 / máximo. Son llamadas locales al servicio con datos sintéticos, sin red ni autorización.

| Consulta | 10.000 elementos / 50 ubicaciones | 100.000 elementos / 500 ubicaciones |
| --- | --- | --- |
| Filtros combinados | 1,94 / 2,18 / 3,35 / 4,24 | 2,13 / 2,64 / 3,15 / 3,27 |
| Texto | 11,22 / 12,03 / 12,96 / 13,22 | 118,94 / 135,29 / 207,48 / 316,45 |
| Placa | 0,74 / 0,83 / 1,19 / 1,35 | 0,99 / 1,17 / 1,54 / 1,89 |
| Aula | 1,50 / 1,74 / 2,28 / 2,49 | 1,80 / 2,37 / 2,86 / 2,86 |
| Profesor | 1,45 / 1,57 / 2,16 / 2,85 | 19,60 / 22,12 / 31,02 / 31,36 |
| Historial, 1.000 eventos | 13,57 / 15,33 / 18,36 / 18,60 | 15,18 / 19,69 / 29,05 / 30,69 |
| Ubicaciones iniciales | 0,75 / 0,99 / 1,34 / 1,42 | 1,27 / 1,50 / 2,71 / 2,79 |
| Ubicaciones, 1.000 | 1,21 / 1,36 / 2,28 / 2,41 | 1,37 / 1,53 / 2,02 / 2,68 |
| Placa oficial | 1,15 / 1,40 / 1,99 / 2,04 | 0,71 / 0,89 / 1,31 / 1,36 |
| LAI | 11,60 / 13,05 / 16,54 / 19,75 | 12,70 / 13,89 / 20,03 / 21,28 |
| Hojas de vida | 12,94 / 15,63 / 18,97 / 22,78 | 15,04 / 17,12 / 23,05 / 23,20 |
| Conciliación: 200 / 2.000 filas | 329,88 / 346,51 / 393,75 / 407,93 | 3.411,78 / 3.900,01 / 5.094,13 / 6.868,83 |

La línea base de esta ronda para conciliación fue 417,51 / 465,70 / 540,70 / 608,28 ms y 3.230,59 / 3.501,66 / 10.177,62 / 10.285,38 ms, respectivamente. No se implementó optimización de conciliación: las diferencias reflejan variación de medición. El perfil final registró 1.608 SQL, 107 transacciones y 107 bloqueos para 107 elementos, y 16.008 SQL, 1.067 transacciones y 1.067 bloqueos para 1.067 elementos. Ningún `ROLLBACK` observado; duraciones SQL acumuladas reportadas 19 y 64 ms, tiempos de pared 744,03 y 7.566,53 ms. No equivalen al costo total de servidor por el redondeo del instrumento.

`EXPLAIN (ANALYZE, BUFFERS)`: texto `Seq Scan`, 3,929 / 47,242 ms; combinada índice de ubicación, 0,065 / 0,121 ms; consulta representativa por profesor `Hash Join` + `Seq Scan`, 2,192 / 23,934 ms; conteo por profesor mediante índices, 0,274 / 2,860 ms. La consulta de candidatos usa índices de placa y de inventario, 0,025 / 0,032 ms. La consulta por profesor explicada es representativa y no garantiza ser idéntica al SQL generado por Prisma.

La verificación `npm run verify:migracion-historial` aplica migraciones con datos previos: conserva cuatro evidencias, vincula una y deja tres sin vínculo, y verifica secuencias y rollback. El esquema anterior rechazaba referencias nulas por `NOT NULL`. Las [pruebas PostgreSQL](../../backend/test/activos/elementos.concurrencia.e2e-spec.ts) verifican la secuencia concurrente, fecha efectiva anterior, bloqueo inverso y conciliación mixta.


## Matriz de contratos públicos — revisión del 28 de octubre de 2026

El estado «parcial» se refiere a integración completa; las rutas sí cuentan con implementación de Núcleo. Los archivos `*.e2e-spec.ts` están en `backend/test/activos`, los `*.service.spec.ts` en su módulo y los `*.cjs` en `backend/scripts`. La suite indicada es evidencia relacionada y no implica cobertura HTTP individual de cada ruta; las pruebas simuladas comprueban formato y reglas, y los verificadores PostgreSQL cubren recorridos seleccionados. No se observan respuestas literales en los controladores y servicios; esta conclusión se apoya además en el origen Prisma de las respuestas y en las pruebas de persistencia, no solo en una búsqueda textual.

| Contrato | Implementación | Suite o verificador relacionado | Dependencia / estado |
| --- | --- | --- | --- |
| `POST /elementos` | `backend/src/modules/activos/elementos/elementos.controller.ts` | `elementos.db.e2e-spec.ts` | Cosmos y permiso por aula; parcial |
| `GET /elementos` | `backend/src/modules/activos/elementos/elementos.controller.ts` | `elementos.db.e2e-spec.ts; seed-volumen.cjs` | Cosmos y datos reales; parcial |
| `GET /elementos/:id` | `backend/src/modules/activos/elementos/elementos.controller.ts` | `elementos.e2e-spec.ts` | Cosmos y permiso por aula; parcial |
| `PATCH /elementos/:id` | `backend/src/modules/activos/elementos/elementos.controller.ts` | `elementos.db.e2e-spec.ts` | Cosmos y permiso por aula; parcial |
| `GET /elementos/:id/historial` | `backend/src/modules/activos/elementos/elementos.controller.ts` | `elementos.concurrencia.e2e-spec.ts; verify-migracion-historial.cjs` | Acceso por ámbito; parcial |
| `POST /elementos/:id/observaciones` | `backend/src/modules/activos/elementos/elementos.controller.ts` | `elementos.db.e2e-spec.ts` | Actor autenticado; parcial |
| `POST /elementos/:id/evidencias` | `backend/src/modules/activos/elementos/elementos.controller.ts` | `elementos.db.e2e-spec.ts` | Carga y lectura autorizada; parcial |
| `POST /elementos/:id/verificaciones` | `backend/src/modules/activos/elementos/elementos.controller.ts` | `elementos.concurrencia.e2e-spec.ts` | Actor autenticado; parcial |
| `GET /ubicaciones` | `backend/src/modules/activos/ubicaciones/ubicaciones.controller.ts` | `ubicaciones.service.spec.ts; elementos.db.e2e-spec.ts` | Frontend debe leer total y recorrer páginas; parcial |
| `POST /ubicaciones` | `backend/src/modules/activos/ubicaciones/ubicaciones.controller.ts` | `elementos.db.e2e-spec.ts` | Cosmos; parcial |
| `PATCH /ubicaciones/:id` | `backend/src/modules/activos/ubicaciones/ubicaciones.controller.ts` | `ubicaciones.service.spec.ts` | Cosmos; parcial |
| `GET /profesores-responsables` | `backend/src/modules/activos/profesores-responsables/profesores-responsables.controller.ts` | `profesores-inventarios.e2e-spec.ts` | Datos oficiales y autorización; parcial |
| `POST /profesores-responsables` | `backend/src/modules/activos/profesores-responsables/profesores-responsables.controller.ts` | `profesores-inventarios.e2e-spec.ts` | Autorización; parcial |
| `PATCH /profesores-responsables/:id` | `backend/src/modules/activos/profesores-responsables/profesores-responsables.controller.ts` | `profesores-responsables.service.spec.ts` | Autorización; parcial |
| `GET /profesores-responsables/:id/inventarios` | `backend/src/modules/activos/profesores-responsables/profesores-responsables.controller.ts` | `profesores-inventarios.e2e-spec.ts` | Datos oficiales; parcial |
| `GET /profesores-responsables/:id/elementos` | `backend/src/modules/activos/profesores-responsables/profesores-responsables.controller.ts` | `profesores-inventarios.e2e-spec.ts` | Datos oficiales; parcial |
| `POST /inventarios-profesores` | `backend/src/modules/activos/inventarios-profesores/inventarios-profesores.controller.ts` | `verify-activos-api.cjs` | Carga de archivos autorizada; parcial |
| `GET /inventarios-profesores/:id` | `backend/src/modules/activos/inventarios-profesores/inventarios-profesores.controller.ts` | `profesores-inventarios.e2e-spec.ts` | Acceso autorizado al original; parcial |
| `GET /inventarios-profesores/:id/filas` | `backend/src/modules/activos/inventarios-profesores/inventarios-profesores.controller.ts` | `profesores-inventarios.e2e-spec.ts` | Acceso autorizado; parcial |
| `GET /inventarios-profesores/buscar-placa/:placa` | `backend/src/modules/activos/inventarios-profesores/inventarios-profesores.controller.ts` | `inventarios-profesores.service.spec.ts` | Datos oficiales; parcial |
| `POST /conciliacion/elementos/:id` | `backend/src/modules/activos/conciliacion/conciliacion.controller.ts` | `elementos.concurrencia.e2e-spec.ts` | Actor autenticado; parcial |
| `POST /conciliacion/inventarios/:inventarioId` | `backend/src/modules/activos/conciliacion/conciliacion.controller.ts` | `elementos.concurrencia.e2e-spec.ts; seed-volumen.cjs` | Actor autenticado; parcial |
| `GET /conciliacion/pendientes` | `backend/src/modules/activos/conciliacion/conciliacion.controller.ts` | `profesores-inventarios.e2e-spec.ts` | Bandeja autorizada; parcial |
| `GET /conciliacion/conflictos/:id` | `backend/src/modules/activos/conciliacion/conciliacion.controller.ts` | `elementos.concurrencia.e2e-spec.ts` | Bandeja autorizada; parcial |
| `POST /conciliacion/conflictos/:id/resolver` | `backend/src/modules/activos/conciliacion/conciliacion.controller.ts` | `verify-activos-api.cjs` | Actor autenticado; parcial |
| `GET /lai/previsualizacion` | `backend/src/modules/activos/lai/lai.controller.ts` | `documentos-tecnicos.e2e-spec.ts; seed-volumen.cjs` | Motor y plantilla institucional; parcial |
| `GET /hojas-vida/elegibles` | `backend/src/modules/activos/hojas-vida/hojas-vida.controller.ts` | `documentos-tecnicos.e2e-spec.ts` | Motor documental; parcial |
| `GET /hojas-vida/elementos/:elementoId` | `backend/src/modules/activos/hojas-vida/hojas-vida.controller.ts` | `hojas-vida.service.spec.ts` | Plantilla y archivo; parcial |
| `GET /hojas-vida/previsualizacion-lote` | `backend/src/modules/activos/hojas-vida/hojas-vida.controller.ts` | `hojas-vida.service.spec.ts; seed-volumen.cjs` | Trabajos y motor documental; parcial |
| `GET /elementos/:id/mantenimientos` | `backend/src/modules/activos/mantenimientos/mantenimientos.controller.ts` | `documentos-tecnicos.e2e-spec.ts` | Actor autenticado; parcial |
| `POST /elementos/:id/mantenimientos` | `backend/src/modules/activos/mantenimientos/mantenimientos.controller.ts` | `mantenimientos.service.spec.ts` | Actor autenticado; parcial |
| `PATCH /mantenimientos/:id` | `backend/src/modules/activos/mantenimientos/mantenimientos.controller.ts` | `mantenimientos.service.spec.ts` | Actor autenticado; parcial |
| `POST /grupos-similares` | `backend/src/modules/activos/grupos-similares/grupos-similares.controller.ts` | `documentos-tecnicos.e2e-spec.ts` | Autorización; parcial |
| `POST /grupos-similares/:id/fotografia` | `backend/src/modules/activos/grupos-similares/grupos-similares.controller.ts` | `verify-activos-api.cjs` | Lectura autorizada del binario; parcial |

La pantalla `frontend/src/features/inventarios/components/ComplementosApp.tsx` usa ubicaciones locales; no se modificó. Un consumidor que necesite todas las ubicaciones debe leer `total` y recorrer páginas hasta cubrirlo.


## Estado por criterio tras validación actual — 28 de octubre de 2026

«Verificado» significa que el comportamiento de backend citado pasó su prueba; no acredita integración institucional completa. Ningún criterio que exige Cosmos, archivos recuperables o documentos finales se declara completo.

| RF | Backend | Criterio integral | Evidencia | Faltante concreto |
| --- | --- | --- | --- | --- |
| RF-001 | parcial | pendiente | `elementos.db.e2e-spec.ts` | Cosmos y permisos por aula |
| RF-002 | verificado | cubierto en el alcance citado | `elementos.concurrencia.e2e-spec.ts` | Ninguno para unicidad de placa |
| RF-003 | no verificado | pendiente | `elementos.service.ts` | Aclarar PENDIENTE frente a SIN_FUNCIONARIO |
| RF-004 | parcial | pendiente | `elementos.service.spec.ts` | Permisos y validación funcional completa |
| RF-005 | parcial | pendiente | `elementos.db.e2e-spec.ts; seed-volumen.cjs` | Autorización y datos institucionales |
| RF-006 | parcial | pendiente | `elementos.service.spec.ts` | Permisos y datos oficiales |
| RF-007 | parcial | pendiente | `elementos.db.e2e-spec.ts` | Actor autenticado |
| RF-008 | parcial | pendiente | `elementos.db.e2e-spec.ts` | Carga y lectura autorizada de binarios |
| RF-009 | parcial | pendiente | `elementos.concurrencia.e2e-spec.ts` | Actor autenticado |
| RF-010 | parcial | pendiente | `elementos.concurrencia.e2e-spec.ts; verify-migracion-historial.cjs` | Acceso autorizado por ámbito |
| RF-011 | parcial | pendiente | `elementos.db.e2e-spec.ts` | Validación de documentos históricos finales |
| RF-012 | parcial | pendiente | `conciliacion.service.ts` | Bandeja filtrable y autorizada |
| RF-013 | verificado | cubierto en el alcance citado | `profesores-responsables.service.spec.ts` | Ninguno para alta de catálogo |
| RF-014 | parcial | pendiente | `verify-activos-api.cjs` | Carga autorizada del archivo original |
| RF-015 | verificado | cubierto en el alcance citado | `modelo-minimo.db.e2e-spec.ts` | Ninguno para inmutabilidad de filas |
| RF-016 | parcial | pendiente | `inventarios-profesores.service.spec.ts` | Acceso autorizado al original |
| RF-017 | verificado | cubierto en el alcance citado | `conciliacion.service.spec.ts; elementos.concurrencia.e2e-spec.ts` | Ninguno para coincidencia única |
| RF-018 | parcial | pendiente | `conciliacion.service.spec.ts` | Bandeja de alertas autorizada |
| RF-019 | parcial | pendiente | `conciliacion.service.spec.ts` | Bandeja de alertas autorizada |
| RF-020 | parcial | pendiente | `verify-activos-api.cjs; elementos.concurrencia.e2e-spec.ts` | Política aprobada para fuente posterior |
| RF-021 | verificado | cubierto en el alcance citado | `conciliacion.service.spec.ts; elementos.concurrencia.e2e-spec.ts; profesores-inventarios.e2e-spec.ts` | Ninguno para la consulta agrupada backend (confirmados, pendientes, inconsistencias y bajas) |
| RF-022 | parcial | pendiente | `previsualizar-lai.spec.ts` | Motor y plantilla institucional |
| RF-023 | parcial | pendiente | `previsualizar-lai.spec.ts` | Archivo LAI generado para comparar |
| RF-024 | parcial | pendiente | `previsualizar-lai.spec.ts` | Archivo LAI generado |
| RF-025 | parcial | pendiente | `previsualizar-lai.spec.ts` | Descarga documental |
| RF-026 | verificado | cubierto en el alcance citado | `hoja-vida.spec.ts` | Ninguno para elegibilidad de dominio |
| RF-027 | parcial | pendiente | `hojas-vida.service.spec.ts` | Motor, plantilla y resultado persistido |
| RF-028 | parcial | pendiente | `verify-activos-api.cjs` | Lectura autorizada y archivos exportados |
| RF-029 | parcial | pendiente | `hojas-vida.service.spec.ts` | Generación y presentación final |
| RF-030 | parcial | pendiente | `mantenimientos.service.spec.ts` | Documento y evidencia recuperable |
| RF-031 | parcial | pendiente | `verify-activos-api.cjs` | Exportación documental posterior |
| RF-032 | parcial | pendiente | `previsualizar-lai.spec.ts` | Validación sobre archivo LAI generado |

Avance implementado el 03/11/2026, **sin verificación funcional integral**: RF-001, RF-007 a RF-010 y RF-030 incorporan guards, actor JWT y control transaccional de ámbito en las escrituras aplicables; RF-014 y RF-017 a RF-020 incorporan permiso global y actor JWT para carga y conciliación. Las lecturas de profesores, inventarios y conciliación se restringen al permiso global de gestión; falta una política de consulta por aula para perfiles de solo lectura. RF-012 incorpora validación de parámetros, filtros previos al conteo/paginación y selección determinista de alertas en `conciliacion.service.ts`. Se ejecutaron build, lint y pruebas unitarias puntuales; faltan E2E con Cosmos activo y PostgreSQL para cambiar el estado de aceptación de cualquiera de estos RF. Las escrituras de ubicaciones siguen sin cierre de autorización.

Verificación preparada el 03/11/2026: `autorizacion-rf012.db.e2e-spec.ts` cubre rutas HTTP de alta de elementos, observaciones, carga de inventario, conciliación y `GET /conciliacion/pendientes` con guards reales, token simulado solo en su verificación criptográfica y persistencia PostgreSQL. La suite **no se ejecutó**: falta `TEST_DATABASE_URL` de una base exclusiva de pruebas y `TEST_DATABASE_CONFIRMED=true`. Por ello RF-001, RF-007 a RF-010, RF-012, RF-014 y RF-017 a RF-020 mantienen su estado previo. `conciliacion.service.ts` usa ahora `RepeatableRead` para construir la bandeja desde una misma instantánea; pasó la unitaria relacionada, pero sigue pendiente la comprobación PostgreSQL. El tipado completo pasó tras corregir 18 errores en archivos de pruebas; 36 unitarias afectadas, 13 E2E simuladas relacionadas y lint pasaron en esta ronda. La verificación con JWKS/Cosmos real continúa pendiente aun cuando la nueva suite llegue a pasar.


## Cierre funcional de esta ejecución — 28 de octubre de 2026

La nueva prueba PostgreSQL `elementos.concurrencia.e2e-spec.ts` registra dos inventarios oficiales a la vez para el mismo profesor y comprueba versiones 1 y 2, filas conservadas, una única versión vigente y dos auditorías. La misma suite compara reglas de conciliación para coincidencia única, ausencia, duplicidad, placa retirada, traspaso firmado anterior y posterior, elemento sin placa e idempotencia; comprueba asignaciones, alertas y auditorías. Las 22 pruebas PostgreSQL pasaron en esquema temporal.

La lectura de candidatos de conciliación ahora usa una unión SQL parametrizada dentro de la transacción, después del bloqueo; reduce una consulta por elemento. El piloto de 200 filas registró 1.608 consultas antes y 1.501 después; el de 2.000, 16.008 antes y 14.941 después. Las mediciones de tiempo no permiten afirmar una mejora uniforme: medianas de 439,69/396,22 ms y 3.485,23/3.657,03 ms. La corrida adicional de 10.000 filas del experimento anterior registró 80.000 consultas y mediana 20.859,41 ms para la referencia, y 69.334 consultas y mediana 20.978,70 ms para `relationJoins` global; esa característica se retiró por su alcance transversal. No se repitió a 10.000 filas con la unión localizada tras el cambio de prioridad.

El SQL real de `GET /elementos` se capturó en el piloto y explicó por separado listado y conteo. A 10.000 elementos, profesor usó el índice de asignaciones y accesos por clave a elementos (0,642/0,441 ms de SQL explicado); texto recorrió 10.000 elementos con `Seq Scan` (7,877/4,371 ms). A 100.000, profesor mostró `Hash Join` y `Seq Scan` para el listado de 1.600 coincidencias (32,692 ms), con conteo mediante el índice de asignaciones y clave primaria (aprox. 3 ms). Texto usó `Seq Scan` en listado y conteo (292,329/68,677 ms en una corrida con carga variable). La consulta capturada incluye filtros, orden, `LIMIT`, `OFFSET` y parámetros del servicio; `EXPLAIN` tipa el UUID de profesor al reproducirla fuera de Prisma. No se agregaron índices.

## Revalidación de la base actual — 31 de octubre de 2026

Se ejecutaron `npm run build` y `npm run lint` sin errores; `npm test -- --runInBand` pasó 120/120 pruebas en 27 suites. `npm run test:e2e -- --runInBand` pasó 26 pruebas y omitió 30 que requieren configuración de PostgreSQL o Plataforma en la suite general. `npm run verify:migrations` aplicó 17 migraciones desde esquema vacío; `npm run verify:activos-api` pasó el recorrido de Núcleo; `npm run verify:activos-db-e2e` pasó 22/22 pruebas PostgreSQL en tres suites; `npm run verify:migracion-historial` conservó cuatro evidencias y verificó seis eventos consecutivos tras rollback. Estos resultados corresponden a la base observada en esta fecha, no a nuevas pruebas añadidas en esta revisión. No se repitió el piloto de volumen; las mediciones de arriba son históricas.

Plataforma ahora incluye guards y extractor Cosmos. En esta ronda se conectaron a `GET /lai/previsualizacion` y a las tres lecturas de hojas de vida. `lai-autorizacion.e2e-spec.ts` verifica 401 sin JWT, 403 sin permiso, 403 fuera del aula y éxito autorizado; `hojas-vida.service.spec.ts` comprueba el ámbito de la hoja individual dentro de `RepeatableRead`. Las demás rutas de Núcleo aún no están protegidas ni filtran por aula. RF-022 a RF-029 siguen parciales por generación y validación de archivos finales; la protección de estas previsualizaciones no constituye cierre integral.

Validación posterior al cambio: build y lint correctos; 121/121 unitarias, 32 E2E generales correctas y 30 omitidas, 22/22 E2E PostgreSQL; 17 migraciones aplicadas desde esquema vacío, `verify:activos-api` y `verify:migracion-historial` correctos. El aumento frente a la base fue de una prueba unitaria y seis E2E de autorización. Los códigos 401 y 403 se comprobaron con el filtro HTTP público. No se ejecutó un nuevo piloto de volumen ni una prueba con un servidor JWKS real: la E2E sustituye solo el verificador JWT para probar permisos y ámbitos de los controladores.

Avance posterior del mismo día: las lecturas de elementos y ubicaciones filtran en Prisma por los IDs de aula del JWT; el total paginado usa el mismo filtro, y detalle e historial quedan inaccesibles fuera del ámbito. `elementos.service.spec.ts`, `ubicaciones.service.spec.ts`, `lai-autorizacion.e2e-spec.ts` y `elementos.db.e2e-spec.ts` comprueban consulta, guards y resultado con PostgreSQL. Se añaden tres unitarias, tres E2E simuladas y una PostgreSQL respecto del conteo anterior. Las rutas de escritura siguen pendientes; RF-001, RF-005 a RF-010 continúan parciales por ese alcance y por la configuración real de Cosmos.

Validación final tras las lecturas de inventario: `npm run build` y `npm run lint` correctos; `npm test -- --runInBand` 124/124 en 27 suites; `npm run test:e2e -- --runInBand` 35 correctas y 31 omitidas; `npm run verify:activos-db-e2e` 23/23 en PostgreSQL; `npm run verify:migrations` 17 migraciones; `npm run verify:activos-api` y `npm run verify:migracion-historial` correctos. Las 31 omitidas en la suite general incluyen la nueva prueba de PostgreSQL, ejecutada por separado en `verify:activos-db-e2e`. No se ejecutó un piloto nuevo ni se verificó un proveedor JWKS real.
## Cierre adicional del Informe13 — Cosmos ME

Implementado COSMOS_AUTH_MODE=ME: autentica el Bearer directamente con auth/me del repositorio oficial, sin exigir JWKS previamente ni copiar secretos. Configuración validada, HTTPS producción, fallo cerrado, cuenta/permisos actuales de respuesta oficial. Dos pruebas nuevas del consumidor con HTTP sustituido; no sesión real. Ámbitos aulas/bodegas vacíos por ausencia en contrato, no se confía en encabezados. JWKS sigue predeterminado. Supera el bloqueo de incompatibilidad del consumidor en notas anteriores, no la aceptación desplegada. Fuente oficial de ámbitos y consulta por identidad de servicio para workers siguen pendientes; no se guardan tokens. Métricas30/32 y9/32 sin cambio; ver Informe13 y contrato31.
