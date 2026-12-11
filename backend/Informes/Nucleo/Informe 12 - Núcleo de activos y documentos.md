# Informe 12 — Núcleo de activos y documentos

| Campo | Información |
| --- | --- |
| Fecha del consolidado | 10 de noviembre de 2026 |
| Responsable | Esteban Bautista |
| Rol | Monitor |
| Jornada | 10 de noviembre de 2026, 12:00 p. m. a 2:00 p. m. |
| Duración total declarada | 2 horas |
| Frente | Núcleo de activos y documentos |
| Alcance | Procedencia técnica histórica, alertas y notificaciones reales, evidencias de verificación y nuevas generaciones individuales de hoja de vida |

La jornada y su duración corresponden a lo indicado por el responsable para este informe. Se consolidan los avances posteriores al Informe 11 registrados en la continuidad del Núcleo y en esta conversación, sin atribuir una distribución exacta de minutos a cada actividad. Se distinguen implementación, comprobaciones con HTTP o persistencia simulados y aceptación integrada pendiente. La elaboración del informe no implica una nueva ejecución de las pruebas citadas.

## Propósito de la jornada

Continuar el cierre de conexiones del Núcleo mediante los contratos existentes: consultar la procedencia de datos técnicos históricos en el expediente, consumir alertas y notificaciones de Plataforma, seleccionar evidencias para verificaciones físicas y solicitar nuevas hojas de vida después de guardar cambios, conservando los documentos anteriores. Contrastar los recursos publicados por Plataforma para identificar trabajo disponible sin inventar infraestructura, permisos, reglas de negocio ni endpoints.

## Actividades realizadas

1. **Procedencia de datos técnicos históricos.** Se conectó GET /hojas-vida/elementos/:elementoId/procedencia mediante hojasVidaApi y ProcedenciaTecnicaPanel. La consulta es explícita e independiente de la edición y generación documental; un error de acceso o de red no se convierte en una lista vacía ni bloquea las demás operaciones del expediente. Se reutilizan autenticación, correlación, permiso DOCUMENTO_HOJA_VIDA_GENERAR y ámbito actual del contrato existente.

2. **Presentación del origen por campo.** Se muestran el valor histórico, el valor vigente guardado, archivo derivado, importación, registro, hoja, fila, versión de adaptador, fecha de consolidación y metadatos del origen. Se distingue el XLSX derivado del XLSM original. El valor vigente no se toma del borrador sin guardar. Una respuesta vacía indica que no hay campos consolidados por HOJA_VIDA_HISTORICA; no demuestra ausencia de otros datos u orígenes. La pantalla no restaura valores, decide precedencia ni concede acceso al archivo original.

3. **Revisión de Plataforma, Datos e Integración.** Se contrastaron los documentos y contratos disponibles con controladores y servicios. Existen catálogo de plantillas, generación genérica por lote y paquetes documentales, además de Jobs, Storage, staging, alertas y notificaciones. Se identificó que los paquetes documentales admiten LAI_GENERAR y DOCUMENTO_GENERAR, pero no los trabajos PDF específicos HOJA_VIDA_GENERAR ni el padre HOJAS_VIDA_AULA_GENERAR. Por ello no se presentó como disponible un ZIP de las hojas de vida actuales ni se modificó Plataforma para incorporarlo. La revisión fue estática, sin despliegues ni verificaciones operativas de ese frente.

4. **Alertas con backend real.** La ruta /inventarios/alertas pasó a consumir seguimientoRealApi y AlertasNotificacionesReales. Se utilizan los filtros publicados de estado, tipo, severidad y ámbito; no se fabrican indicadores globales, títulos ni mensajes. Solo una alerta ABIERTA de tipo TRABAJO_FALLIDO permite reconocimiento mediante POST /alertas/:id/resolver. Reconocerla no reintenta el trabajo. Los conflictos funcionales mantienen su resolución desde el módulo correspondiente.

5. **Notificaciones individuales.** Se conectaron GET /notificaciones, PATCH /notificaciones/:id/leida y PATCH /notificaciones/leer-todas. No se envían usuario ni audiencia desde el cliente. Tras marcar una notificación se reconsulta la bandeja, porque la respuesta de lectura no tiene la misma forma que el evento completo. La acción colectiva afecta todas las pendientes del destinatario, incluso las ocultas por filtros, y la pantalla lo explica. Un rechazo de acceso a alertas administrativas no impide consultar notificaciones propias.

6. **Seguimiento y navegación de contexto.** Las bandejas distinguen carga, consulta vacía, error y resultado. Las consultas se cancelan al cambiar criterios o desmontar y descartan respuestas anteriores. Las escrituras se protegen contra envíos simultáneos y no se repiten automáticamente. Los enlaces se comprueban como rutas relativas de Inventarios; destinos inseguros no se ofrecen como navegables. Cuando una notificación apunta a un detalle de Movimientos o Entregas todavía no publicado en Frontend, se conserva la referencia y se permite abrir el módulo existente, sin simular ese detalle.

7. **Evidencias en verificaciones físicas.** El formulario dejó de enviar siempre evidenciaIds vacío y ahora ofrece soportes del historial real del elemento, sin IDs duplicados y con verificacionId explícitamente nulo. Envía la selección al POST /elementos/:id/verificaciones existente. Después de guardar limpia la selección y recarga detalle e historial. La disponibilidad definitiva se revalida en la transacción backend. No se añade la exclusión por mantenimiento, porque el contrato de verificación no la establece; el selector de mantenimiento conserva su regla específica.

8. **Nueva generación individual de hoja de vida.** Se incorporó GeneracionesIndividualesPanel. Después de un trabajo terminal, el usuario puede preparar una nueva solicitud con otra clave de idempotencia y generar una instantánea de los datos ya guardados. Editar datos o registrar mantenimiento no produce documentos automáticamente. Una petición sin respuesta conserva su clave al reintentar, incluso al cambiar de elemento dentro de la misma pantalla, evitando convertir el reintento en otra solicitud.

9. **Conservación y consulta de resultados.** Se mantiene una lista por elemento de las generaciones conocidas durante la permanencia en la pantalla, con estado, identificador, consulta y descarga cuando el trabajo está COMPLETADO y tiene resultadoArchivoId. Solicitar otro PDF no reemplaza el anterior. La lista en memoria no es un historial persistente completo: abandonar o recargar la pantalla la pierde; los trabajos y documentos permanecen en backend y se conservan los accesos existentes a Trabajos.

10. **Seguimiento individual sin intervalos asíncronos solapados.** Se reemplazó el setInterval del panel por un temporizador por consulta, cancelación al desmontar o cambiar de elemento y pausa durante acciones manuales. Un error permite retomar el GET del trabajo conocido sin volver a crearlo. Se comprueba metadatos.elementoId antes de aceptar el resultado y no se habilita otra solicitud mientras el trabajo seguido no sea terminal.

11. **Pruebas y documentación.** Se añadieron pruebas focales de cliente y reglas de selección, identidad documental, estados, conservación de resultados, claves y señal de cancelación. Se actualizaron continuidad, trazabilidad, decisiones abiertas y CHANGELOG de contratos. No se modificaron reglas de estados o precedencia, servicios backend ni migraciones en estos bloques de interfaz.

## Validaciones ejecutadas

Resultados históricos registrados durante la implementación, no ejecutados nuevamente para redactar este informe:

| Bloque | Línea base Frontend | Cierre Frontend | Pruebas nuevas | Regresión backend ejecutada |
| --- | --- | --- | --- | --- |
| Procedencia técnica histórica | 156 pruebas / 18 archivos | 167 pruebas / 19 archivos | 11 | verify:tecnicos-historicos: build y verificación existentes correctos con persistencia simulada |
| Alertas y notificaciones | 167 pruebas / 19 archivos | 193 pruebas / 20 archivos | 26 | Build y verify-alertas-recuperacion-focused.cjs correctos con persistencia simulada |
| Evidencias de verificación y nuevas generaciones individuales | 193 pruebas / 20 archivos | 207 pruebas / 21 archivos | 14 | 25/25 unitarias del servicio de elementos y verify:hoja-vida-pdf correctos |

Los totales Frontend son acumulados: no se suman entre filas. Desde la referencia de cierre del Informe 11 se incorporaron 51 pruebas, hasta 207 aprobadas en 21 archivos. En el último bloque, el comando focal verify:verificaciones-generaciones ejecutó 33 pruebas en dos archivos, incluidas pruebas existentes de activosRealesApi; no son 33 pruebas nuevas ni se suman otra vez al total.

En los tres bloques aprobaron TypeScript sin emisión, ESLint dirigido a los archivos intervenidos y build de producción Frontend. El lint dirigido no equivale a una revisión global del repositorio. En el último bloque se ejecutó ESLint sobre siete archivos de código y pruebas.

Las pruebas Frontend simulan HTTP. Las 25 pruebas del servicio de elementos usan persistencia simulada. El verificador de hoja de vida produce PDF reales y comprueba tres casos de renderizado, elegibilidad, ámbito, permiso, instantánea, nueva captura tras edición, conservación del documento anterior, reintento, compensación y propiedad con persistencia simulada. El verificador de alertas comprueba reintento, fallo terminal, alerta y lease ajeno; no acredita por sí solo el recorrido de notificaciones. No se atribuye un conteo de unitarias a estos scripts.

Comandos focales disponibles desde frontend:

```text
npm run verify:procedencia-tecnica
npm run verify:alertas-notificaciones
npm run verify:verificaciones-generaciones
npm test
npx tsc --noEmit
npm run build
```

Comprobaciones backend registradas, desde backend:

```text
npm run verify:tecnicos-historicos
npm run build
node scripts/verify-alertas-recuperacion-focused.cjs
npm test -- --runInBand src/modules/activos/elementos/elementos.service.spec.ts
npm run verify:hoja-vida-pdf
```

No se ejecutaron en estos bloques baterías completas backend, migraciones, pilotos de volumen ni aceptación con PostgreSQL, Cosmos/JWKS, API, worker y Storage reales. Tampoco se declara un recorrido de navegador validado por las pruebas de cliente. La elaboración del informe se limitó a revisar antecedentes y crear este documento.

## Estado acumulado del módulo al cierre

Quedan conectadas la procedencia técnica histórica y las bandejas de alertas/notificaciones, además de la selección de evidencias en verificaciones y la nueva generación individual de hojas de vida. Estos avances complementan los recorridos de mantenimiento, previsualización LAI, inventario general y ubicaciones del Informe 11.

Las menciones del Informe 11 a procedencia técnica sin interfaz, alertas de demostración y evidenciaIds siempre vacío en verificaciones quedan superadas para los consumidores intervenidos. No se extiende ese cierre al Dashboard, a todos los consumidores del gateway de demostración ni a las pantallas profundas de otros módulos.

Jobs, Storage, staging y los servicios documentales existen. Lo pendiente no se describe como ausencia general de infraestructura: corresponde a integración específica, compatibilidad entre tipos documentales, aceptación operativa o decisiones de negocio e institucionales. No se importaron datos institucionales a la base operativa ni se amplió el alcance de migración histórica.

## Métricas

| Indicador | Estado |
| --- | --- |
| Última matriz documental del Núcleo | 32 entregables |
| Implementación registrada en esa matriz | 30/32 completos, 93,75 % |
| Aceptación suficiente registrada | 9/32, 28,13 % |
| Entregables parciales de esa matriz | 09 y 32 |
| Referencia Frontend al cierre del Informe 11 | 156 pruebas / 18 archivos |
| Cierre Frontend registrado | 207 pruebas / 21 archivos |
| Pruebas Frontend añadidas desde esa referencia | 51: 11 de procedencia, 26 de alertas/notificaciones y 14 del último bloque |
| Pruebas backend focales del último bloque | 25/25 en una suite, más verificador PDF sin conteo unitario atribuido |

La matriz no se recalculó y los RF no se elevaron a verificados por estas conexiones o pruebas simuladas. Los porcentajes son una referencia documental previa, no una nueva medición de terminación del producto, horas, costo o esfuerzo restante.

## Pendientes y motivos

| Pendiente | Motivo y trabajo restante |
| --- | --- |
| Aceptación integrada de procedencia técnica | Validar origen por campo, valores históricos/vigentes, consulta vacía, errores y permisos con servicios y datos autorizados reales. La implementación cliente existe. |
| Aceptación de alertas y notificaciones | Probar administrador/no administrador, destinatario propio/ajeno, filtros, lectura individual/colectiva, reconocimiento sin reintento y contexto de navegación con las instancias reales. |
| Aceptación de evidencias en verificaciones | Cargar soporte real, seleccionarlo, verificar asociación e historial y comprobar rechazo cuando otra operación ocupa la evidencia, permisos y respuesta perdida. La selección ya está implementada. |
| Aceptación de nuevas hojas de vida | Guardar datos o mantenimiento, solicitar otra generación y descargar ambos PDF; comprobar contenido, ámbito, seguimiento lento, cambio de elemento y pérdida de respuesta. Las instantáneas y pruebas simuladas no sustituyen esta aceptación. |
| Selección de versiones registradas y generación documental genérica | Los contratos de Plataforma existen y aún requieren su consumo específico en Frontend. Mantener separados catálogo técnico y aprobación institucional de plantillas. |
| Paquetes documentales | El servicio existe para LAI_GENERAR y DOCUMENTO_GENERAR. Un paquete de los PDF específicos de hoja de vida requiere acordar compatibilidad con Plataforma; no se considera habilitado por la existencia del ZIP genérico. |
| Catálogo navegable de grupos/fotografías | Completar la consulta autorizada y el consumidor necesarios para seleccionar grupos sin inventar IDs. La carga/descarga actual no demuestra por sí sola ese catálogo. |
| Dashboard y otros consumidores de demostración | No se migraron en estos bloques. Revisar cada indicador contra contratos existentes antes de sustituirlo, sin fabricar agregados. |
| Detalles de Movimientos y Entregas desde notificaciones | Las rutas profundas no están publicadas en la interfaz revisada. La pantalla conserva la referencia y abre el módulo raíz; el detalle exige coordinación con el frente consumidor. |
| Entregable 09: autorización y ubicación | Resolver usuario activo/revocación Cosmos, lectura de fuentes oficiales por aula, cambio de tipo de ubicación con historia y acceso a elementos en tránsito o sin ubicación. La infraestructura autenticada existente no decide estas políticas. |
| Entregable 32: migración histórica | Aceptar el recorrido y resolver correspondencias fiables de códigos, columnas y fechas antes de ampliar orígenes o consolidar datos institucionales. La consulta de procedencia no resuelve esas equivalencias. |
| Formatos y políticas institucionales | Aprobar contenido/diseño/impresión y salida de hoja de vida frente a RF-083; mantener abierta la política de fuente oficial posterior a traspaso y otras transiciones no autorizadas. |
| Aceptación persistente y cierre global | Ejecutar verificaciones protegidas en entorno exclusivo confirmado y asociar sus resultados a los criterios. No trasladar resultados simulados al cierre de aceptación. |

La lista de generaciones de esta pantalla se conserva en memoria; no se promete persistencia tras recargar. Los documentos anteriores permanecen en backend. No se presenta una mejora de persistencia local o una función nueva como requisito obligatorio del plan.

## Próximos pasos

1. Ejecutar por separado la aceptación integrada de los cuatro recorridos descritos, con usuarios y ámbitos reales, soportes autorizados y comprobación de resultados guardados.
2. Evaluar el consumo de catálogo de plantillas y generación genérica con los contratos ya publicados, sin sustituir ni rediseñar los recorridos documentales específicos existentes.
3. Ofrecer paquetes únicamente de los tipos actualmente admitidos; coordinar con Plataforma cualquier ampliación a las hojas de vida PDF antes de anunciar esa capacidad.
4. Revisar de forma acotada Dashboard, catálogo de grupos y navegación de contexto para elegir el siguiente consumo real disponible, sin extender este cierre a módulos no intervenidos.
5. Mantener separados implementación, aceptación persistente y aprobación institucional, conservando las decisiones de los entregables 09 y 32 hasta contar con definición y evidencia suficientes.

## Referencias

Rutas relativas al repositorio:

- backend/Informes/Nucleo/Informe 11 - Núcleo de activos y documentos.md.
- Docs/Planes/02-plan-nucleo-activos-documentos.md, 01-plan-frontend-integracion-visual.md y 04-plan-plataforma-datos-integracion.md.
- Docs/Nucleo/continuidad-implementacion.md, trazabilidad-rf.md y decisiones-abiertas.md, actualizaciones del 10/11/2026.
- Docs/Contratos/CHANGELOG.md, 15-hoja-vida-pdf.md, 16-lote-hojas-vida-aula.md y 17-importacion-tecnicos-historicos.md.
- frontend/src/features/inventarios/api/hojasVidaApi.ts, seguimientoRealApi.ts y activosRealesApi.ts.
- frontend/src/features/inventarios/components/ProcedenciaTecnicaPanel.tsx, AlertasNotificacionesReales.tsx, ProcesosApp.tsx, InventarioReal.tsx, GeneracionHojaVidaPanel.tsx, GeneracionesIndividualesPanel.tsx e HistorialTecnicoReal.tsx.
- frontend/src/features/inventarios/utils/verificaciones.ts y generacionesIndividuales.ts.
- frontend/src/features/inventarios/api/procedenciaTecnica.test.ts, seguimientoRealApi.test.ts, verificacionesGeneraciones.test.ts y activosRealesApi.test.ts.
- frontend/package.json.
- backend/src/modules/activos/elementos/elementos.service.ts y elementos.service.spec.ts.
- backend/src/modules/activos/hojas-vida/generaciones-hoja-vida.service.ts.
- backend/scripts/verify-tecnicos-historicos.cjs, verify-alertas-recuperacion-focused.cjs y verify-hoja-vida-pdf.cjs.

Este informe registra la jornada declarada y consolida los resultados disponibles. No acredita despliegue, aceptación institucional ni pruebas persistentes que no se ejecutaron.
