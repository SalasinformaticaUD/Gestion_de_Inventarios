# Informe 6 — Núcleo de activos y documentos

| Campo | Información |
| --- | --- |
| Fechas | 27 y 28 de octubre de 2026 |
| Responsable | Edwin Alejandro Orjuela Olarte |
| Rol | Monitor |
| Turno del 27 de octubre | 4:00 p. m. a 8:00 p. m. |
| Turno del 28 de octubre | 6:00 a. m. a 10:00 a. m. |
| Duración total | 8 horas |
| Frente | Núcleo de activos y documentos |

## Propósito de los turnos

Continuar el plan de implementación del Núcleo a partir del estado acumulado del Informe 5, reforzar la integridad de las operaciones simultáneas, completar el orden del historial, mejorar las consultas de responsabilidad y avanzar en los pendientes funcionales de inventario y depuración.

Este informe consolida las actividades adicionales al Informe 5 para los dos turnos indicados, sin distribuir cada modificación entre jornadas cuando no existe un registro individual que lo permita. Distingue los avances con resultados de pruebas reportados de los últimos cambios observados en código, cuya ejecución fue interrumpida sin informe final.

## Actividades realizadas en los turnos

1. **Pruebas persistentes de inventario y ajuste del listado.** Se habilitó la ejecución de pruebas del Núcleo en esquemas temporales de PostgreSQL mediante `verify:activos-db-e2e`. Se comprobaron placa única, claves foráneas, rollback, filtros combinados y conservación de historia después de una baja. Las cinco pruebas pendientes del Informe 5 se reportaron ejecutadas dentro de este recorrido. El listado de elementos se ajustó para seleccionar los campos necesarios, aplicar el filtro de estado a su dimensión correspondiente y mantener un orden estable de paginación. Se conservó el requisito de ubicación obligatoria en alta manual.

2. **Concurrencia de altas y verificaciones físicas.** Se probaron cinco altas simultáneas con la misma placa: una creación y cuatro conflictos `PLACA_DUPLICADA`. La prueba inicial de verificaciones simultáneas detectó auditorías que partían del mismo estado anterior. Se corrigió mediante bloqueo de la fila del elemento antes de leer su estado dentro de la transacción. Se conservó un ajuste de fechas de verificaciones para mantener su orden; su retirada no se consideró segura para todos los consumidores.

3. **Bloqueo compartido y operaciones sobre varios elementos.** Se incorporó el helper de bloqueo compartido y se extendió su uso a edición, verificación, comandos internos, mantenimiento y conciliación. Se reportaron pruebas de verificación frente a edición, baja, movimiento y mantenimiento, así como conciliaciones simultáneas. Para operaciones sobre varios elementos se ordenaron y deduplicaron identificadores. Se publicó `ActivosApi.bloquearConjunto(ids, tx)` y se añadieron pruebas con transacciones que reciben los identificadores en orden inverso. La revisión encontró consumidores que ya empleaban consultas por lote con bloqueo; esto no sustituye la revisión de consumidores futuros.

4. **Secuencia determinista del historial.** Se implementaron un contador por elemento, `RegistroHistorialElemento` y la migración `20261027090000_secuencia_historial`. El historial se ordena por secuencia de registro, diferenciándola de la fecha efectiva del acontecimiento. La migración incorpora unicidad por elemento y secuencia, disparadores para siete tipos de evento y relleno de registros anteriores mediante fecha e identificador. Se reportaron pruebas de verificaciones y observaciones concurrentes y de mantenimiento con fecha efectiva antigua. El orden de los registros antiguos es reconstruido, porque su orden original de registro no se almacenaba. Se documentó que el relleno requiere bloqueos exclusivos y planificación antes de aplicarse a una base poblada real.

5. **Integridad de evidencias y migración con datos existentes.** Se reforzó la validación de referencias a archivos existentes de tipo `EVIDENCIA` y de sus datos asociados. Se añadió la relación `Evidencia.archivoAlmacenadoId` y la migración `20261027060000_evidencia_archivo`. Los registros históricos sin archivo válido se conservaron con la nueva relación nula. Se creó `verify:migracion-historial` para comprobar migraciones sobre datos previos, conservación de evidencias, secuencia y rollback. El escenario reportó cuatro evidencias conservadas: una vinculada a archivo y tres sin vínculo. También comprueba el rechazo de referencias antiguas nulas, ya que la columna original era obligatoria.

6. **Ajustes de conciliación y explicación de fuentes.** Se mantuvo el procesamiento transaccional por elemento y el reintento de conflictos de serialización. Se amplió la información de las coincidencias oficiales y de los conflictos, incluyendo procedencia y datos de alertas. Se extendieron los casos de referencia para coincidencia única, ausencia, duplicidad, elementos sin placa, placas retiradas entre versiones, precedencia de traspasos, reejecución, alertas y auditoría. Se conservó la política de conflicto y resolución manual cuando una fuente oficial posterior contradice un traspaso firmado; no se aprobó una política automática nueva.

7. **Versionado concurrente de inventarios oficiales.** Se corrigieron problemas de cierre temporal de versiones creadas muy próximas y, posteriormente, una carrera al registrar dos inventarios del mismo profesor. La solución bloquea la fila del profesor antes de calcular la versión. La prueba PostgreSQL reportó versiones 1 y 2, conservación de ambas instantáneas, solo la segunda vigente y dos eventos de auditoría. Esta corrección no requirió una migración nueva en la ronda en que se realizó.

8. **Paginación de ubicaciones y configuración pública de pruebas.** Se estableció la respuesta `{items, total, pagina, tamano}` en la consulta de ubicaciones, con página 1, tamaño 25 por defecto y máximo 100. Se registró el cambio de contrato y la necesidad de adaptación de sus consumidores. Las pruebas HTTP pertinentes se alinearon con `configureApp`, el prefijo `/api/v1`, las validaciones y el formato público de errores. Se incorporaron comprobaciones de placa duplicada, elemento inexistente, entrada inválida y rechazo de ubicación pendiente en alta manual.

9. **Pilotos sintéticos y análisis de consultas.** Se creó y amplió el piloto para 10.000 y 100.000 elementos, con ubicaciones, profesores, inventarios y antecedentes técnicos sintéticos. Se analizaron listados, búsquedas, historial, conciliación y previsualizaciones. El script pasó a capturar el SQL real de Prisma de listado y conteo para profesor y texto. Se descartó una estrategia global con `relationJoins` porque afectaba otras consultas y se conservó una consulta SQL parametrizada localizada en las fuentes de conciliación, dentro de su transacción. Para 2.000 filas se reportó una reducción de 16.008 a 14.941 consultas, pero la mediana pasó de 3.485 a 3.657 ms: se documentó como reducción de consultas, sin acreditar aceleración uniforme. No se creó `pg_trgm` ni otro índice nuevo como resultado de estos experimentos. Tras priorizar el cierre funcional, se detuvo la ampliación de pilotos masivos.

10. **Vista agrupada por profesor — RF-021.** Se añadió `GET /profesores-responsables/:id/elementos?agrupado=true`, con grupos de confirmados, pendientes, inconsistencias y bajas, además de totales. Se conservó la consulta plana previa sin el parámetro. Se reportaron pruebas unitarias, HTTP y una comprobación PostgreSQL de escenarios de la vista. En una revisión posterior se identificó una condición demasiado amplia para bajas. El último cambio visible la restringe a `estadoAdministrativo = DADO_DE_BAJA`, eliminando que una fecha de fin de vigencia baste por sí sola para clasificar un elemento como baja. Esta última corrección aún requiere comprobación de regresión, especialmente para elementos traspasados que continúan vigentes.

11. **Estado inicial de responsabilidad — RF-003.** En los últimos cambios visibles, el estado de responsabilidad inicial del alta manual se sustituyó de `PENDIENTE` a `SIN_FUNCIONARIO`, alineándolo con el requisito identificado para elementos sin profesor. No se cuenta con resultados de pruebas posteriores a esta modificación. Debe verificarse su efecto sobre historial, consultas y conciliación, conservando `PENDIENTE` en los escenarios donde corresponda.

12. **Ampliación parcial de la bandeja de depuración — RF-012.** Se incorporaron parámetros de origen, campo faltante, severidad y estado de revisión al controlador y servicio de pendientes. Se incluyeron elementos `SIN_FUNCIONARIO` y se enriqueció la respuesta con campo faltante, severidad, estado de revisión y alertas. La revisión de los fragmentos visibles detectó que severidad y estado se aplican al consultar las alertas después de seleccionar, paginar y contar elementos. Por ello, la implementación no permite todavía afirmar que ambos filtros restrinjan correctamente el conjunto y su total. También queda por revisar la selección de origen histórico, la validación de valores y la prioridad entre varias alertas. Esta actividad se registra como avance parcial.

13. **Documentación, trazabilidad y revisión de integración.** Se actualizaron el plan, decisiones abiertas, trazabilidad RF y changelog de contratos. Se documentaron la secuencia del historial, los límites del relleno histórico, los cambios de evidencias y paginación, las mediciones y la vista por profesor. Se corrigió una referencia desactualizada de RF-010 que aún indicaba falta de orden global. Se distinguieron pruebas HTTP de referencias a suites relacionadas. La revisión posterior al Informe 5 detectó lecturas de relaciones de activos en detalles de Movimientos, Traspasos y Bajas, por lo que la ausencia total de acceso externo a tablas del Núcleo permanece pendiente. También se consolidó contexto de continuidad para el cambio de agente de implementación.

## Validaciones ejecutadas

La tabla reúne los últimos resultados de ejecución comunicados en los cierres disponibles. **Corresponden al estado anterior a las últimas modificaciones de RF-003, clasificación de bajas de RF-021 y filtros de RF-012.** La ejecución posterior se interrumpió sin informe final ni resultados de pruebas adicionales. Por tanto, estos resultados no certifican el estado final de esos tres cambios.

| Validación | Resultado |
| --- | --- |
| Pruebas unitarias del backend | 111 aprobadas en 24 suites en el último cierre disponible |
| Pruebas E2E del backend | 26 aprobadas y 30 omitidas por configuración del entorno de pruebas |
| Compilación y lint del backend | Exitosos en el último cierre con resultados disponibles |
| Migraciones desde esquema vacío | 16 aplicadas; se reportaron verificaciones de rollback e inmutabilidad de auditoría |
| E2E específicas del Núcleo en PostgreSQL | 22 aprobadas según el último reporte; incluye pruebas de concurrencia y versionado |
| Recorrido de API del Núcleo en PostgreSQL | Exitoso en observación, evidencia, verificación, movimiento, traspaso, precedencia temporal, resolución manual, fotografía compartida, hoja de vida, baja e historial |
| Migración con datos históricos | Cuatro evidencias conservadas y comprobación de seis secuencias consecutivas, además de validaciones de referencias y rollback |
| Pilotos sintéticos y EXPLAIN | Ejecutados durante las rondas de análisis; no repetidos después del último cambio funcional ni equivalentes a un piloto institucional |
| Últimos cambios de RF-003, RF-021 y RF-012 | Observados en capturas de código; sin resultados posteriores de compilación, lint o pruebas |

Los verificadores pueden compartir escenarios: sus conteos no deben sumarse como pruebas únicas. Las 22 pruebas del verificador PostgreSQL no demuestran, por sí solas, cobertura de las 30 omitidas en la suite general. El reporte de la vista agrupada mantuvo el conteo PostgreSQL previo, por lo que queda por precisar si su comprobación amplió una prueba existente o modificó la composición de la suite.

## Estado acumulado del módulo al cierre

El Núcleo conserva las capacidades descritas en el Informe 5 y suma mecanismos de concurrencia, bloqueo de conjuntos, historial secuenciado, migración comprobada con datos históricos, integridad de evidencias, paginación de ubicaciones, análisis del SQL real y una consulta agrupada por profesor. Se reportó corregido el versionado concurrente de inventarios oficiales.

Los cambios más recientes avanzan en el estado inicial sin profesor, el criterio de bajas de la vista agrupada y los filtros de depuración. La sesión que los produjo alcanzó su límite sin cierre formal; estos cambios necesitan recuperación, corrección de los puntos identificados y verificación final antes de marcar los requisitos como terminados.

Las previsualizaciones de LAI y hojas de vida continúan preparando información, pero no generan por sí mismas archivos institucionales descargables. Las funciones acumuladas incluyen trabajo anterior: este informe distingue las ampliaciones posteriores y no atribuye la construcción completa del sistema a los dos turnos registrados.

## Pendientes y motivos

| Pendiente | Motivo o dependencia |
| --- | --- |
| Cierre y verificación de los últimos cambios | La última ejecución se interrumpió sin informe ni resultados finales; falta comprobar el estado del código y los recorridos afectados |
| RF-003: alta manual sin profesor | El valor inicial se cambió a `SIN_FUNCIONARIO`, pero falta comprobar efectos y pruebas de regresión |
| RF-021: clasificación por profesor | Falta verificar la corrección de bajas, traspasos, asociación histórica, grupos y totales antes de sostener su cierre completo |
| RF-012: filtros completos de depuración | Severidad y estado deben restringir elementos antes del conteo y paginación; también falta revisar origen, valores admitidos y selección de alertas |
| Autenticación Cosmos y permisos por aula | Faltan identidad y autorización reales; recibir el actor desde el cuerpo no acredita autenticación |
| Carga y lectura autorizadas de archivos | El almacenamiento interno y sus relaciones existen, pero falta el recorrido autorizado para usuarios finales |
| Consolidación desde Importaciones y ubicación pendiente en migración | Falta el contrato de entrada y acordar la representación de ubicación desconocida sin alterar la exigencia del alta manual |
| Generación y descarga de LAI y hojas de vida | Faltan las piezas documentales reales, plantillas aprobadas, procesamiento persistente y almacenamiento de resultados |
| Validación de archivos institucionales | Requiere documentos generados y comparación con los modelos aprobados |
| Eliminación de lecturas directas desde módulos paralelos | Se detectaron accesos a relaciones internas; no se recibió evidencia posterior de su sustitución por ActivosApi |
| Política ante fuente oficial posterior a traspaso | Sigue abierta la decisión automática; se conserva el conflicto y la resolución manual auditada |
| Frontend e integración de ubicaciones paginadas | Es necesario conectar contratos reales y respetar el total y las páginas; no hay demostración de integración completa |
| Piloto institucional y aceptación RF | Faltan muestras reales y evidencia de cierre integral de los requisitos; las pruebas sintéticas no lo sustituyen |
| Búsqueda de texto a escala | La propuesta de índice es opcional y permanece pendiente de una decisión justificada; no es un cierre funcional acreditado |
| Respaldo Git y continuidad | La inspección encontró seguimiento incompleto y un repositorio interno sin commits; no se reportó una regularización posterior |

## Próximos pasos

1. Recuperar el estado de la ejecución interrumpida y preservar los cambios correctos, identificando cualquier modificación incompleta.
2. Completar RF-012 para aplicar filtros sobre el conjunto correcto antes de contar y paginar, con validaciones y pruebas combinadas.
3. Probar RF-003 y RF-021, incluyendo elementos sin profesor, asignaciones históricas, traspasos, bajas reales y compatibilidad de la consulta anterior.
4. Ejecutar compilación, lint y pruebas afectadas, y actualizar el plan únicamente con resultados comprobados.
5. Sustituir accesos directos de módulos consumidores mediante ActivosApi y avanzar en las integraciones cuyas dependencias estén disponibles.
6. Coordinar identidad Cosmos, acceso autorizado a archivos, Importaciones y plantillas/motor documental para cerrar los recorridos externos.
7. Mantener un punto de continuidad antes de agotar el límite de una sesión, registrando archivos modificados, pruebas, estado parcial y siguiente acción.

## Referencias

Rutas relativas al repositorio del proyecto:

- `Docs/Planes/02-plan-nucleo-activos-documentos.md`.
- `Docs/Nucleo/estados-y-transiciones.md`.
- `Docs/Nucleo/precedencia-y-depuracion.md`.
- `Docs/Nucleo/decisiones-abiertas.md`.
- `Docs/Nucleo/trazabilidad-rf.md`.
- `Docs/Contratos/CHANGELOG.md`.
- `backend/prisma/schema.prisma` y sus migraciones.
- `backend/src/modules/activos/domain/bloquear-elemento.ts`.
- `backend/src/modules/activos/contracts/activos-api.ts`.
- `backend/src/modules/activos/contracts/activos-api.service.ts`.
- `backend/src/modules/activos/elementos/elementos.service.ts`.
- `backend/src/modules/activos/inventarios-profesores/inventarios-profesores.service.ts`.
- `backend/src/modules/activos/conciliacion/conciliacion.service.ts`.
- `backend/src/modules/activos/conciliacion/conciliacion.controller.ts`.
- `backend/src/modules/activos/profesores-responsables/profesores-responsables.controller.ts`.
- Pruebas unitarias y E2E del frente en `backend/src/modules/activos/` y `backend/test/activos/`.
- `backend/scripts/verify-activos-api.cjs`.
- `backend/scripts/verify-activos-db-e2e.cjs`.
- `backend/scripts/verify-migracion-historial.cjs`.
- `backend/scripts/seed-volumen.cjs`.

Fuentes de consolidación: Informe 5, registro de sesión adicional, inspección comunicada de la ronda 6, cierres posteriores de implementación y capturas de los últimos cambios. La elaboración de este documento no incluyó una nueva ejecución de pruebas ni una inspección independiente del repositorio de implementación.
