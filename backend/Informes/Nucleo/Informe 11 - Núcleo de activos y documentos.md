# Informe 11 — Núcleo de activos y documentos

| Campo | Información |
| --- | --- |
| Fecha del consolidado | 09 de noviembre de 2026 |
| Responsable | Esteban Bautista |
| Rol | Monitor |
| Jornada | 09 de noviembre de 2026, 8:00 a. m. a 10:00 a. m. |
| Duración total declarada | 2 horas |
| Frente | Núcleo de activos y documentos |
| Alcance | Revisión del plan y cierre de conexiones de mantenimiento, previsualización LAI, inventario general y ubicaciones |

La jornada y su duración corresponden a lo indicado por el responsable para este informe. Se consolida el trabajo de esta sesión posterior al Informe 10, sin atribuir una distribución exacta de minutos a cada actividad. Se distinguen implementación, pruebas con HTTP o persistencia simulados y aceptación integrada pendiente. Las conexiones documentadas en informes anteriores se consideran antecedentes; no se presentan nuevamente como implementaciones de esta jornada.

## Propósito de la jornada

Contrastar el plan completo del Núcleo y los documentos de continuidad, decisiones, estados, precedencia y trazabilidad con el código existente. A partir de los pendientes con contratos y reglas definidos, completar el consumo de evidencias/corrección/procedencia de mantenimientos, corregir la previsualización documental del LAI y sustituir las demostraciones de inventario general y ubicaciones por sus contratos reales, sin modificar reglas del backend.

## Actividades realizadas

1. **Revisión del plan y de la carpeta de Núcleo.** Se revisaron las semanas del plan, informes previos y los cinco documentos de Docs/Nucleo. Se separaron funciones existentes con aceptación pendiente, conexiones concretas faltantes y decisiones institucionales no aprobadas. Se identificaron notas históricas que todavía describían como ausentes actor autenticado, almacenamiento, staging o generación documental ya implementados. No se adoptaron decisiones de negocio ni se recalculó la matriz global como parte de esa revisión.

2. **Evidencias en mantenimientos.** El formulario dejó de enviar siempre evidenciaIds vacío y ahora transmite la selección del usuario. Las candidatas provienen del historial real del elemento, con verificacionId explícitamente nulo, excluyendo las ya asociadas a otro mantenimiento. Si no se conocen los vínculos, no se ofrecen evidencias como disponibles. Se reutiliza la carga existente de archivos y la disponibilidad definitiva sigue revalidándose en la transacción backend. Al cambiar de elemento se limpia la selección y se descartan respuestas del historial desmontado. Se muestran los soportes asociados y su descarga autorizada.

3. **Corrección de mantenimientos.** Se conectó PATCH /mantenimientos/:id para modificar únicamente descripción y resultado. Solo se envían campos modificados; se rechazan correcciones sin cambios y borrados no admitidos por el DTO. No se alteran fecha, responsable, tipo, estados ni evidencias desde este formulario. Tras guardar se recargan expediente, mantenimientos e historial. La auditoría y el actor autenticado continúan siendo responsabilidad del backend existente y los documentos emitidos conservan su instantánea.

4. **Procedencia de mantenimientos.** Se conectó GET /mantenimientos/:id/procedencia para mostrar fuente, versión del adaptador, archivo, importación, registro, hoja, fila y fecha de consolidación. Una procedencia nula se presenta como ausencia de procedencia de importación registrada, sin inferir que el registro sea manual ni confundirla con un error de acceso. Los metadatos no conceden permiso de lectura del archivo original.

5. **Corrección de previsualización LAI.** Se retiró la consulta al inventario general por nombre de aula, que podía utilizar mocks y no tomaba la fecha de corte. La pantalla utiliza GET /lai/previsualizacion con UUID del aula y fecha de corte ISO UTC. Los criterios de aula/corte se comparten con la solicitud de generación. Se conserva el DTO documental real: filas, valores, fuentes, responsabilidad y advertencias. Las descripciones oficiales ausentes o ambiguas no se sustituyen por nombres operativos en el Frontend.

6. **Coherencia de la previsualización.** Aula y fecha de corte son entradas controladas; cambiar cualquiera invalida la vista anterior. Las consultas canceladas o invalidadas no actualizan resultados. Se diferencia un aula sin filas de un error de red o autorización. Las advertencias del servidor no bloquean la generación y se aclara que la consulta previa no reserva el contenido de la captura posterior.

7. **Inventario general real.** Se sustituyeron listado, detalle y formulario local de InventariosApp por clientes y componentes que siempre consumen la API. El listado utiliza filtros publicados por buscar, placa, aulaId, ubicacionId, profesorId y estado, con paginación de 25/50/100. Se representan únicamente los campos del resumen backend, sin inventar categoría, estados operativos o responsables ausentes en esa respuesta. El detalle consulta sus cinco estados, ubicación y responsable actuales. Filtros, página y tamaño se conservan al volver de detalle mediante almacenamiento de consulta validada, sin guardar credenciales ni registros del inventario.

8. **Alta y edición alineadas con el dominio.** El alta solicita nombre y ubicación vigente por ID, placa opcional y atributos técnicos opcionales. Conserva la placa ingresada; el backend realiza la normalización de comparación. No envía profesor, actor libre ni estado de ubicación. La edición utiliza exclusivamente nombre, placa, estado operativo y obsolescencia; no cambia ubicación, responsabilidad ni vigencia mediante PATCH general. Se reconsulta el detalle después de editar para mostrar el responsable vigente, que no siempre aparece en la respuesta del PATCH.

9. **Observaciones, verificación e historial.** Las observaciones se registran mediante su POST específico, en lugar de sobrescribir texto desde el formulario de edición. El detalle incorpora verificación física básica con estados y ubicación observados; se conserva la regla backend que no sustituye automáticamente ubicación, responsabilidad ni estado administrativo vigentes. Esta verificación básica envía evidenciaIds vacío; la selección de soportes específicos para verificaciones permanece pendiente. Historial y carga/descarga de evidencias reutilizan el recorrido real ya existente.

10. **Catálogo de ubicaciones.** La ruta /inventarios/ubicaciones dejó de redirigir al inventario y ahora ofrece consulta paginada, creación con tipos publicados y renombrado. Los selectores de ubicación recorren todas las páginas autorizadas. No se habilita cambio de tipo de ubicaciones con historia mientras siga abierta esa decisión del entregable 09. Las escrituras conservan la autorización de administración global del backend.

11. **Seguridad y documentación.** Las vistas intervenidas no presentan un perfil ficticio de administrador ni deciden el ámbito por nombres de aula. Se reutilizan encabezados de sesión y errores con correlación, sin reintentos automáticos de escrituras. Se actualizaron continuidad, trazabilidad, decisiones abiertas, CHANGELOG de contratos y, en el bloque de inventario, el plan Frontend. No se alteraron estados, reglas de precedencia, servicios backend ni migraciones.

## Validaciones ejecutadas

| Bloque | Línea base Frontend | Cierre Frontend | Pruebas nuevas | Regresión backend ejecutada |
| --- | --- | --- | --- | --- |
| Mantenimiento: evidencias, corrección y procedencia | 110 pruebas / 15 archivos | 125 pruebas / 16 archivos | 15 | 10 unitarias en 2 suites |
| Previsualización LAI | 125 pruebas / 16 archivos | 137 pruebas / 17 archivos | 12 | 9 unitarias en 2 suites y 9 E2E de autorización |
| Inventario general y ubicaciones | 137 pruebas / 17 archivos | 156 pruebas / 18 archivos | 19 | 29 unitarias en 2 suites y 14 E2E de elementos |

Los totales Frontend son acumulados; no se suman entre filas. La línea base ejecutada hoy fue de 110 pruebas, distinta de las 109 históricas del Informe 10; no se atribuye esa diferencia al trabajo nuevo de esta jornada. Se añadieron 46 pruebas en estos tres bloques, hasta un cierre de 156 aprobadas en 18 archivos.

En cada bloque aprobaron TypeScript sin emisión, ESLint dirigido a los archivos de código/pruebas afectados y build de producción. No se presenta el lint dirigido como un lint global del repositorio. Las compilaciones incluyeron las rutas de inventario, nuevo elemento, detalle y ubicaciones.

Las pruebas Frontend simulan HTTP y cubren contratos, filtros, estados, cuerpos sin campos prohibidos, selección de evidencias, correcciones, procedencia, fechas/cortes, respuestas vacías, errores y ausencia de reintentos automáticos. Las pruebas backend citadas usan persistencia simulada; las E2E de autorización también simulan servicios y validación JWT. Sus respuestas 400/401/403/404 esperadas no son fallos finales. No acreditan aceptación con PostgreSQL, Cosmos/JWKS o Storage reales.

Comandos focales disponibles desde frontend:

```text
npm run verify:mantenimientos
npm run verify:previsualizacion-lai
npm run verify:inventario-ubicaciones
npm test
npx tsc --noEmit --incremental false
npm run build
```

Comprobaciones backend ejecutadas desde backend:

```text
npm test -- --runInBand --runTestsByPath src/modules/activos/mantenimientos/mantenimientos.service.spec.ts src/modules/activos/mantenimientos/actor-auditoria.spec.ts
npm test -- --runInBand --runTestsByPath src/modules/activos/domain/previsualizar-lai.spec.ts src/modules/activos/lai/lai.service.spec.ts
npm run test:e2e -- --runInBand --runTestsByPath test/activos/lai-autorizacion.e2e-spec.ts
npm test -- --runInBand --runTestsByPath src/modules/activos/elementos/elementos.service.spec.ts src/modules/activos/ubicaciones/ubicaciones.service.spec.ts
npm run test:e2e -- --runInBand --runTestsByPath test/activos/elementos.e2e-spec.ts
```

Los comandos focales de Frontend están incluidos en el total de 156; no constituyen pruebas adicionales al sumarlos. En esta jornada no se ejecutaron migraciones, pilotos de volumen, baterías completas backend ni aceptación PostgreSQL. La redacción de este informe utiliza los resultados ya registrados y no implica otra ejecución de pruebas.

## Estado acumulado del módulo al cierre

Quedan conectados los tres bloques descritos usando contratos existentes: mantenimiento con evidencias/corrección/procedencia, previsualización LAI por aula y corte reales, e inventario general/ubicaciones. Las funciones anteriores de generación, responsables, inventarios oficiales, conciliación y auditoría se mantienen como antecedentes del Informe 10.

El resumen Dashboard y otros consumidores del gateway de demostración no se migraron en este alcance. Tampoco se declara finalizada la selección de evidencias para verificaciones físicas, la consulta navegable de grupos/fotografías, la procedencia de datos técnicos históricos en la interfaz ni todos los orígenes de importación. No se modificaron los módulos de Plataforma, Importaciones o Módulos Paralelos, ni se añadieron migraciones.

## Métricas

| Indicador | Estado |
| --- | --- |
| Última matriz documental del Núcleo | 32 entregables |
| Implementación registrada en esa matriz | 30/32 completos, 93,75 % |
| Aceptación suficiente registrada | 9/32, 28,13 % |
| Entregables parciales de esa matriz | 09 y 32 |
| Línea base Frontend ejecutada en esta jornada | 110 pruebas / 15 archivos |
| Cierre Frontend | 156 pruebas / 18 archivos |
| Pruebas Frontend añadidas | 46 |

No se recalculó la matriz ni se elevaron los RF a verificados por pruebas simuladas o conexiones de interfaz. Los porcentajes son la última referencia documental y no una nueva medida de terminación del producto. Tampoco representan horas, costo o esfuerzo restante.

## Pendientes y motivos

| Pendiente | Motivo y trabajo restante |
| --- | --- |
| Aceptación integrada de los bloques intervenidos | Probar navegador/API, Cosmos, PostgreSQL y Storage reales; validar ámbitos, permisos, archivos, respuesta perdida y disponibilidad concurrente de evidencias. |
| Evidencias específicas de verificación física | El formulario básico registra valores observados con evidenciaIds vacío. Falta conectar selección de soportes libres, diferenciándola de la asociación a mantenimiento. |
| Procedencia de datos técnicos históricos en el expediente | El backend publica la consulta por campo; falta mostrarla en la interfaz. La procedencia de mantenimiento implementada hoy es un recorrido distinto. |
| Selección navegable de grupos/fotografías | La interfaz existente usa IDs reales. Falta una consulta autorizada de catálogo para ofrecer un selector completo sin inventar grupos. |
| Dashboard y alertas de demostración | No fueron incluidos en el bloque de inventario general/ubicaciones. Deben conectarse a sus contratos disponibles sin fabricar indicadores ni acciones de resolución. |
| Entregable 09: decisiones de autorización y ubicación | Definir estado activo/revocación Cosmos, lectura de fuentes oficiales por aula, cambio de tipo de ubicación con historia y acceso a elementos en tránsito o sin ubicación. No se adoptan respuestas por suposición. |
| Entregable 32: migración histórica | Aceptar el recorrido actual y resolver equivalencias fiables de códigos, columnas y fechas antes de ampliar orígenes o consolidar datos institucionales. |
| Formatos y criterios institucionales | Validar contenido/diseño/impresión y resolver formalmente la salida de hoja de vida frente a RF-083. La implementación PDF no equivale a aprobación. |
| Políticas de negocio abiertas | Mantener la resolución manual para fuente oficial posterior a traspaso y no introducir estados de ubicación pendiente, reversión de bajas u otras transiciones no aprobadas. |
| Evidencia persistente y arquitectura global | Ejecutar verificaciones protegidas en una base exclusiva confirmada y cerrar los criterios con evidencia, sin atribuir a esta jornada pruebas de otras rondas. |

Cosmos, Jobs, Storage y staging existen; no se reportan como infraestructura ausente. Las dependencias pendientes son aceptación, políticas específicas o consumos concretos aún no conectados.

## Próximos pasos

1. Aceptar alta/listado/detalle/edición y ubicaciones con permisos reales, comprobando que filtros por IDs, placas duplicadas y restauración de navegación correspondan a la base.
2. Aceptar mantenimiento con evidencias libres y ocupadas, corrección auditada y procedencia importada/nula; comprobar el resultado en una nueva captura documental sin modificar documentos emitidos.
3. Conectar procedencia de datos técnicos históricos y selección específica de soportes para verificación mediante los contratos existentes.
4. Continuar la retirada acotada de demostraciones del Dashboard y alertas, y acordar el catálogo autorizado necesario para seleccionar grupos/fotografías.
5. Mantener separados los cierres técnicos, la aceptación persistente y la aprobación institucional de formatos y políticas.

## Referencias

Rutas relativas al repositorio:

- backend/Informes/Nucleo/Informe 10 - Núcleo de activos y documentos.md.
- Docs/Planes/02-plan-nucleo-activos-documentos.md y 01-plan-frontend-integracion-visual.md.
- Docs/Nucleo/continuidad-implementacion.md, trazabilidad-rf.md, decisiones-abiertas.md, estados-y-transiciones.md y precedencia-y-depuracion.md.
- Docs/Contratos/CHANGELOG.md, 15-hoja-vida-pdf.md, 16-lote-hojas-vida-aula.md y 17-importacion-tecnicos-historicos.md.
- frontend/src/features/inventarios/api/hojasVidaApi.ts, archivosTecnicosApi.ts, laiApi.ts y activosRealesApi.ts.
- frontend/src/features/inventarios/components/MantenimientoAcciones.tsx, GeneracionHojaVidaPanel.tsx, HistorialTecnicoReal.tsx, GeneracionLaiPanel.tsx, InventarioReal.tsx, UbicacionesReales.tsx e InventariosApp.tsx.
- frontend/src/features/inventarios/utils/mantenimientos.ts y app/inventarios/ubicaciones/page.tsx.
- frontend/src/features/inventarios/api/mantenimientosApi.test.ts, laiPrevisualizacion.test.ts y activosRealesApi.test.ts.
- frontend/package.json.
- backend/src/modules/activos/mantenimientos/mantenimientos.controller.ts, mantenimientos.service.ts y mantenimientos.dto.ts.
- backend/src/modules/activos/lai/lai.controller.ts y domain/previsualizar-lai.ts.
- backend/src/modules/activos/elementos/elementos.controller.ts, elementos.service.ts, dto/create-elemento.dto.ts, dto/update-elemento.dto.ts y dto/consultar-elementos.dto.ts.
- backend/src/modules/activos/ubicaciones/ubicaciones.controller.ts, ubicaciones.service.ts y dto/ubicacion.dto.ts.

Este informe registra la jornada declarada y los avances comprobados en esta sesión. No acredita despliegue, aceptación institucional ni pruebas persistentes que no se ejecutaron.
