# Plan de implementación - Frontend e integración visual

## Avance 10/11/2026 — Selector real de grupos y fotografías

FotografiasReales sustituye la entrada manual de IDs de grupo/foto como recorrido principal por búsqueda por nombre, catálogo paginado, selección y lista paginada de fotografías consultables. Reutiliza sesión Cosmos, metadatos y descarga autorizada. Crear grupo y cargar/vincular son acciones independientes; se refresca después de guardar. Se diferencian carga/vacío/error, se cancelan/descartan respuestas viejas y se protegen escrituras sin repetición automática. Los IDs explícitos de integrantes para crear grupo conservan su contrato previo.

API y visibilidad: contrato 25, sin perfiles o datos de demostración. Frontend 221/221 en 22 archivos (14 nuevas); TypeScript, ESLint dirigido a cuatro archivos y build correctos. Backend: 24 unitarias y 11 HTTP con simulaciones; seis casos DB preparados, no ejecutados. Aceptación real de navegador/API/Cosmos/Storage pendiente; no se marca retirada global de mocks ni aceptación del plan por esta pantalla. Métricas Núcleo sin cambio: 30/32 y 9/32.

Fecha base: 20/10/2026

Este plan corresponde al frente de Frontend e integración visual definido para 2 personas. Su responsabilidad es incorporar Gestión de Inventarios al frontend general de Cosmos, manteniendo la navegación, autenticación, permisos y lenguaje visual existentes. Cubre pantallas, formularios, tablas, cargas, descargas, alertas, estados de proceso y conexión progresiva con la API.

El frontend se construirá con Next.js, React y TypeScript, siguiendo la organización existente por `src/app`, `src/features`, `src/components`, `src/services`, `src/config` y `src/types`. No accederá directamente a PostgreSQL ni implementará reglas de negocio que correspondan al backend.

---

## 0. Reglas del frente

- [x] Reutilizar el shell, navegación, sesión y componentes comunes de Cosmos.
- [x] Crear el dominio de Inventarios dentro del frontend existente; no crear una interfaz paralela sin necesidad.
- [x] Organizar cada módulo en `api`, `components`, `hooks`, `types` y `utils` cuando aplique.
- [x] Consumir la API de Inventarios mediante servicios tipados; ningún componente consulta la base de datos.
- [x] Usar datos simulados únicamente detrás del mismo contrato que tendrá la API real.
- [x] No decidir responsabilidad, elegibilidad, precedencia, saldos o alertas en componentes visuales; mostrar el resultado del backend.
- [x] Ocultar o deshabilitar acciones según permisos, pero asumir que el backend siempre vuelve a autorizar.
- [x] Mostrar `Información no disponible` dentro del aplicativo y dejar que la exportación oficial represente el campo vacío.
- [x] Diseñar estados de carga, vacío, error, conflicto, permiso insuficiente y proceso asíncrono.
- [x] Cerrar cada fase con `npm run lint`, `npm run build` y pruebas disponibles del frontend.

---

## 1. Dependencias previas con los demás frentes

Antes de conectar datos reales, los otros frentes deben publicar:

- [x] Contrato de sesión Cosmos, usuario actual, permisos y ámbitos por aula.
- [x] Convención de respuesta, paginación, filtros y errores.
- [x] Catálogo de estados de elemento, ubicación, responsabilidad, movimiento, traspaso, baja, importación y bodega.
- [x] Contrato mínimo de `Elemento`, `Ubicacion`, `ProfesorResponsable`, `UsuarioCosmos` e `Insumo`.
- [x] Convención para cargar archivos, consultar trabajos y descargar resultados.
- [x] Eventos y acciones disponibles para alertas y notificaciones.

Mientras esas piezas se estabilizan, el frente puede avanzar con tipos compartidos y mocks contractuales versionados.

---

## 2. Semana 1 - Integración del aplicativo en Cosmos

Objetivo: incorporar Inventarios al frontend común sin alterar los módulos existentes.

### 2.1 Navegación y estructura

- [x] Agregar Gestión de Inventarios al selector de aplicativos según permiso.
- [x] Crear el grupo de rutas de Inventarios dentro de `src/app`.
- [x] Crear `src/features/inventarios` y separar submódulos funcionales.
- [x] Agregar opciones de navegación para inicio, activos, inventarios de profesores, documentos, movimientos, bodega, importaciones y alertas.
- [x] Mantener encabezado, barra lateral, sesión y cierre de sesión comunes.

### 2.2 Cliente de API

- [x] Configurar la URL de la API de Inventarios por entorno.
- [x] Reutilizar el token y contexto de sesión Cosmos.
- [x] Crear cliente HTTP común con correlación, manejo de 401, 403, 409 y errores de validación.
- [x] Definir paginación, filtros serializados, carga multipart y descarga de archivos.
- [x] Crear adaptadores de mock y API real con las mismas interfaces.

### 2.3 Criterio de cierre

Un usuario habilitado puede entrar al aplicativo desde Cosmos, conservar su sesión y navegar por rutas protegidas aunque las vistas funcionales todavía usen datos simulados.

---

## 3. Semana 2 - Inicio, inventario general y detalle del elemento

Objetivo: ofrecer la consulta operativa principal del inventario.

### 3.1 Pantallas

- [x] Construir tablero con indicadores accionables: datos pendientes, conflictos de placa, traspasos pendientes, movimientos en tránsito, novedades, fotografías faltantes y stock bajo.
- [x] Construir inventario global paginado con búsqueda y filtros combinables.
- [x] Ofrecer vistas por aula, ubicación y profesor sin duplicar registros visualmente.
- [x] Construir detalle del elemento con identidad, ubicación, responsable, estados, atributos, observaciones, evidencias e historial.
- [x] Construir alta y edición con nombre y ubicación obligatorios, placa opcional y secciones no bloqueantes para datos incompletos.
- [x] Mostrar el identificador interno solo dentro del aplicativo.

### 3.2 Interacciones

- [x] Avisar placa duplicada o conflicto sin reemplazar silenciosamente información.
- [x] Representar por separado estado administrativo, operativo, obsolescencia, ubicación y responsabilidad.
- [x] Permitir agregar observaciones y adjuntar evidencias según permiso.
- [x] Mostrar línea de tiempo de ubicación, responsabilidad, verificaciones y documentos.
- [x] Mostrar qué campos necesitan depuración y su fuente.

### 3.3 Pruebas

- [x] Probar inventario vacío, paginado y con filtros combinados.
- [x] Probar elemento sin placa, sin profesor y con datos incompletos.
- [x] Probar restricciones visuales por ámbito de aula.
- [x] Probar representación de conflictos e historial.

Criterio de cierre: el usuario puede localizar un elemento, comprender su estado actual y saber qué información falta sin que ello impida operar.

---

## 4. Semana 3 - Inventarios de profesores, LAI y hojas de vida

Objetivo: mostrar la relación entre fuentes oficiales, inventario físico y documentos.

### 4.1 Inventarios oficiales

- [x] Crear listado de profesores responsables, independientes de usuarios Cosmos.
- [x] Mostrar inventarios agrupados por profesor y sus versiones cargadas.
- [x] Permitir cargar una nueva instantánea, sin editar filas oficiales desde la interfaz.
- [x] Mostrar placa, descripción literal, fuente, versión y resultado de conciliación.
- [x] Crear vistas de responsabilidad confirmada, pendiente, inconsistente y sin funcionario.
- [x] Mostrar conflictos de una placa encontrada en múltiples inventarios sin seleccionar una fuente automáticamente.

### 4.2 LAI

- [x] Crear selector de aula y fecha de corte.
- [x] Mostrar previsualización de todos los elementos físicamente ubicados en el aula.
- [x] Diferenciar la descripción operativa de la descripción oficial que irá al LAI.
- [x] Mostrar datos pendientes sin bloquear la exportación.
- [ ] Permitir generación individual o masiva y seguimiento del trabajo.

### 4.3 Hojas de vida y mantenimiento

- [x] Mostrar elegibilidad calculada y razones de no elegibilidad.
- [ ] Permitir seleccionar uno, varios o todos los elegibles de un aula.
- [x] Gestionar fotografía del grupo de elementos similares y señalar su ausencia.
- [x] Mostrar datos técnicos, mantenimientos, evidencias e historial del elemento.
- [x] Permitir generar y descargar hojas de vida sin alterar su historia.

Criterio de cierre: el usuario puede comprender de dónde sale la descripción del LAI, identificar elementos elegibles y solicitar documentos con una previsualización coherente.

---

## 5. Semana 4 - Movimientos internos, traspasos y bajas

Objetivo: implementar visualmente los tres flujos sin confundir cambio físico, cambio de responsable y salida definitiva.

### 5.1 Movimientos internos

- [x] Crear movimiento seleccionando destino y elementos de una o varias ubicaciones de origen autorizadas.
- [x] Mostrar el origen individual de cada elemento.
- [x] Crear bandeja del encargado de destino.
- [x] Permitir confirmar cada elemento o marcarlo con novedad y observación obligatoria.
- [x] Mostrar confirmados, en tránsito y con novedad dentro del mismo movimiento.
- [x] Crear bandeja de resolución para el encargado de origen y administrador.
- [x] No mostrar vencimiento automático.

### 5.2 Traspasos de responsabilidad

- [x] Crear traspaso entre profesor que entrega y profesor que recibe.
- [x] Permitir seleccionar elementos de varias ubicaciones sin cambiar su ubicación.
- [x] Generar y descargar el Word institucional para firma.
- [x] Mostrar responsable actual y cambio propuesto mientras esté pendiente.
- [x] Permitir cargar el documento firmado y mostrar el resultado de la aplicación atómica.
- [x] Evitar cualquier interfaz que sugiera aplicación parcial.

### 5.3 Bajas

- [x] Crear solicitud o registro de baja con elementos y datos disponibles.
- [x] Generar el formato institucional.
- [x] Adjuntar evidencia y solicitar confirmación autorizada antes de aplicar.
- [x] Separar inventario activo e histórico sin perder acceso a documentos.

Criterio de cierre: cada flujo comunica claramente qué atributo cambia, quién debe actuar y cuál es el estado de cada elemento.

---

## 6. Semana 5 - Bodega de insumos

Objetivo: digitalizar existencias, aperturas, reabastecimientos, entregas y alertas sin introducir categorías nuevas.

### 6.1 Inventario y saldos

- [x] Construir catálogo con categoría existente, producto o marca, presentación, factor, presentaciones cerradas, unidades sueltas y total normalizado.
- [x] Mostrar porcentaje sobre el inventario inicial vigente y nivel Disponible, Bajo, Crítico o Agotado.
- [x] Mostrar alerta consolidada por categoría y detalle por variante.
- [x] Crear historial o kardex con saldo resultante.

### 6.2 Operaciones

- [x] Crear reabastecimiento mostrando el nuevo inventario inicial resultante.
- [x] Crear apertura de caja o presentación y explicar la conversión a unidades sueltas.
- [x] Crear ajuste con motivo obligatorio y comparación de saldo anterior/nuevo.
- [x] Crear entrega con cantidad solicitada, entregada y validación de saldo.
- [x] Permitir receptor Cosmos o persona externa.
- [x] Registrar entrega completa o con novedad y observación.

### 6.3 Pruebas

- [x] Probar presentación `10 x 50 unidades` y apertura parcial.
- [x] Probar entrega desde unidades sueltas y bloqueo de saldo negativo.
- [x] Probar reabastecimiento y reinicio de la base porcentual.
- [x] Probar que una marca agotada no produzca solicitud global si la categoría conserva existencias suficientes.

Criterio de cierre: el usuario comprende el saldo real en sus dos formas de almacenamiento y puede registrar una entrega completa sin cálculo manual.

---

## 7. Semana 6 - Importaciones y depuración de datos

Objetivo: permitir migrar los archivos actuales con revisión humana y sin recaptura total.

### 7.1 Asistente de importación

- [x] Seleccionar tipo de fuente antes de cargar el archivo.
- [x] Cargar archivo y mostrar validaciones de tipo, tamaño y duplicidad.
- [x] Mostrar progreso de extracción.
- [x] Previsualizar hojas, columnas, filas y archivo original.
- [x] Clasificar filas como Lista, Incompleta, Duplicada, En conflicto o No reconocida.
- [x] Permitir confirmar individualmente, por selección o por lote.
- [x] Mostrar candidatos de coincidencia aproximada sin confirmarlos automáticamente.

### 7.2 Bandeja de depuración

- [x] Filtrar por campo faltante, fuente, severidad, estado y tipo de registro.
- [x] Comparar valor vigente, valor importado, fuente y regla de precedencia.
- [x] Permitir decisiones autorizadas y conservar la explicación.
- [x] Mostrar trazabilidad hasta archivo, versión, hoja y fila.

Criterio de cierre: una persona puede importar un archivo con filas válidas e inválidas, consolidar solo las seleccionadas y entender qué quedó pendiente.

---

## 8. Semana 7 - Documentos, alertas y notificaciones

Objetivo: completar los componentes transversales visibles para el usuario.

### 8.1 Trabajos y descargas

- [x] Mostrar cola personal de importaciones y exportaciones.
- [x] Representar estados Pendiente, Procesando, Completado y Fallido con detalle recuperable.
- [ ] Permitir reintento cuando el backend lo autorice.
- [x] Descargar resultado y consultar metadatos de la generación.

### 8.2 Alertas y notificaciones

- [x] Separar condiciones accionables de eventos informativos.
- [x] Crear contador, bandeja, filtros y marcado como leído.
- [x] Enlazar cada aviso al elemento, movimiento, documento, importación o insumo correspondiente.
- [x] Mostrar avisos individuales por ámbito y avisos globales cuando corresponda.
- [x] No borrar el evento al marcarlo como leído.

Criterio de cierre: el usuario puede saber qué requiere acción, qué ocurrió y cómo llegar al contexto exacto.

---

## 9. Semanas 8 y 9 - Integración real, accesibilidad y calidad

- [x] Sustituir todos los mocks funcionales por servicios reales o dejar explícito lo que aún no está integrado.
- [ ] Ejecutar pruebas de los flujos completos con los otros frentes.
- [x] Mantener filtros y estado de navegación al volver desde un detalle.
- [ ] Verificar teclado, foco, etiquetas, mensajes y contraste con objetivo WCAG 2.1 AA.
- [ ] Probar Chrome, Edge y Firefox institucionales.
- [ ] Probar tablas extensas, nombres largos, archivos grandes y conexiones lentas.
- [x] Evitar dobles envíos y mostrar confirmación en operaciones críticas.
- [ ] Verificar que no se filtran datos o acciones fuera del ámbito del usuario.

Criterio de cierre: los flujos prioritarios funcionan con API real, permisos reales y estados de error comprensibles.

---

## 10. Semana 10 - Piloto y estabilización

- [ ] Acompañar una prueba con usuarios y aulas seleccionadas.
- [ ] Registrar problemas de usabilidad separados de defectos funcionales.
- [x] Corregir bloqueos de operación y errores de representación documental.
- [ ] Confirmar que todos los enlaces, descargas y notificaciones llegan al contexto correcto.
- [x] Actualizar guía breve de uso del aplicativo.
- [x] Ejecutar `npm run lint` y `npm run build` sobre la versión candidata.

---

## 11. Distribución interna de las 2 personas

### Persona A - Activos y documentos

- [x] Navegación del aplicativo, tablero e inventario general.
- [x] Detalle, alta, edición, observaciones e historial.
- [x] Inventarios de profesores, LAI, hojas de vida y mantenimiento.
- [ ] Importaciones y depuración en coordinación con Plataforma.

### Persona B - Operaciones y bodega

- [x] Movimientos internos, traspasos y bajas.
- [x] Bodega, aperturas, reabastecimientos, entregas y kardex.
- [x] Alertas, notificaciones y seguimiento de trabajos.
- [ ] Accesibilidad, estados comunes e integración progresiva.

### Revisión cruzada

- [ ] Persona A revisa que operaciones reutilice correctamente elemento, ubicación y responsable.
- [ ] Persona B revisa que documentos y cargas representen bien procesos largos, errores y permisos.
- [ ] Ambas personas prueban juntas un flujo cruzado por semana.

---

## 12. Orden recomendado de entrega

1. Integración del aplicativo y cliente de API.
2. Inventario global y detalle.
3. Responsables oficiales, LAI y hojas de vida.
4. Movimientos, traspasos y bajas.
5. Bodega.
6. Importaciones y depuración.
7. Alertas, notificaciones y trabajos.
8. Integración, accesibilidad y piloto.

Este orden permite que el frontend avance con contratos simulados, pero prioriza primero la consulta común de elementos que reutilizan todos los demás flujos.



## Avance verificado — 07/11/2026: Bodega operativa y LAI real

- [x] Bodega: sustituido el formulario local por consultas reales de existencias/kardex y escrituras de apertura, reabastecimiento y ajuste; creación y confirmación separadas de entregas, recuperación por listado e ID, sin reintentos automáticos de escrituras.
- [x] LAI: retirada generación CSV local; solicitud al generador XLSX existente, seguimiento de trabajo, consulta por ID y descarga autenticada. Aulas obtenidas recorriendo la paginación real; campos administrativos explícitos, fecha de corte con zona y clave estable durante reintentos de la misma solicitud en la sesión montada. No se registra un trabajo simulado en la cola local.
- [x] Verificación técnica ejecutada: 58 pruebas frontend (12 nuevas), TypeScript, ESLint dirigido y build. Comando reproducible de contratos: `npm run verify:bodega-lai` (35 pruebas incluidas las regresiones de importación).
- [ ] Aceptación real: operaciones Bodega y XLSX con Cosmos, ámbito, datos y servicios desplegados; comprobar saldos/kardex tras confirmación y descarga del archivo producido. No se ejecutó este recorrido con datos reales.

Este avance no cierra las otras pantallas que todavía usan datos de demostración (p. ej., grupos/fotografías y expediente técnico antiguo en la vista documental). La generación individual existente de hoja de vida se conserva. La clasificación explícita por elemento del LAI no se añadió a la interfaz: se envía `secciones: []` y se conserva el comportamiento/advertencias del generador publicado. La aprobación institucional de la plantilla se muestra según los metadatos del servidor, sin darla por resuelta.


## 07/11/2026 — Fotografías y expediente técnico sin demostraciones

- [x] Retiradas las secciones locales FotografiaGrupo y ExpedienteHojaVida de Documentos. Se conserva y amplía GeneracionHojaVidaPanel para no duplicar edición técnica, mantenimiento ni solicitud/descarga PDF existentes.
- [x] Fotografías: creación real de grupo con miembros explícitos (1–100 IDs distintos), carga multipart por el endpoint que guarda/asocia, consulta de metadatos y descarga autenticada por IDs reales. No se muestra un catálogo ficticio: no hay GET de grupos publicado. La carga agrega fotografías y conserva las anteriores; no se anuncia como sustitución destructiva.
- [x] Expediente: búsqueda/páginas de elementos reales, ubicación y responsable del detalle actual (incluso si no es elegible para exportar), datos técnicos y elegibilidad, mantenimiento existente, historial del servidor por secuencia, carga real y descarga de evidencias. Evidencias históricas sin archivo legible muestran el rechazo real de Storage.
- [x] Verificación técnica: pruebas frontend y compilación registradas en esta entrega; comando focal `npm run verify:documentos-tecnicos`.
- [ ] Aceptación HTTP con Cosmos, permisos y datos reales: creación de grupo, carga/descarga de imagen, edición técnica, mantenimiento, evidencia y consulta del PDF actualizado. No se ejecutó esta aceptación ni se modificaron las métricas de aceptación del Núcleo.

Límites: no se crea un catálogo de grupos ni se amplía el contrato de elementos para exponer su grupo. Para recuperar fotografías de sesiones previas se necesitan los IDs reales de grupo/fotografía. La política actual de lectura exige ámbito y autor del archivo o administrador, y se conserva. Las evidencias cargadas en este recorrido se adjuntan al elemento; no se añadió selección de evidencias por mantenimiento. No se modificaron otros frentes ni contratos backend.

Resultado técnico de esta entrega: `npm test` aprobó 69 pruebas en 11 archivos (58 previas + 11 nuevas); TypeScript sin emisión y ESLint dirigido a los siete archivos de código/pruebas afectados aprobados. Build de producción aprobado. Estas pruebas de cliente simulan HTTP para verificar contratos; no acreditan aceptación integrada con PostgreSQL/Storage/Cosmos.


## 07/11/2026 — Generación de hojas de vida por aula

- [x] Panel conectado al backend existente: previsualización de elegibles/excluidos, solicitud idempotente del lote por aula, seguimiento sin consultas solapadas, consulta manual por ID, resultados individuales y descarga autenticada de cada PDF generado. Sin ZIP simulado ni creación de trabajos individuales desde el cliente.
- [x] Se muestran exclusiones, fallos parciales, totales y fecha de captura; se advierte que la previsualización no reserva la selección. Se conserva el límite backend de 100 elementos vigentes y la generación permitida sin fotografía.
- [x] Verificación técnica: 76 pruebas frontend aprobadas en 12 archivos (69 previas + 7 nuevas), TypeScript y ESLint dirigido aprobados. Comando focal: `npm run verify:hojas-vida-aula`.
- [ ] Aceptación integrada con Cosmos/Jobs/Storage y datos reales: solicitar aula mixta, esperar lote, descargar los PDF hijos y comprobar exclusiones/fallos. Las pruebas de cliente simulan HTTP y no acreditan esa aceptación.

No se modifica el backend, la plantilla, las reglas de elegibilidad ni las métricas de aceptación del Núcleo. El permiso de catálogo de aulas es independiente del permiso documental; los rechazos reales se muestran al usuario.


## 07/11/2026 — Responsables oficiales y conciliación conectados

- [x] Sustituida la vista local de responsables por profesores reales, alta/edición de nombre, versiones vigentes/históricas, filas literales, descarga original y elementos agrupados por responsabilidad desde el backend.
- [x] Bandeja real de conciliación con filtros combinados/paginación, detalle de fuentes candidatas y fechas, última decisión y alertas, conciliación individual y resolución manual con profesor y justificación. Se renderiza en Responsables y en lugar de la depuración local de Importaciones.
- [x] Conciliación de inventario vigente mediante Jobs existente: clave estable durante reintentos en pantalla, progreso, consulta manual/retomar por ID, resultados procesados/modificados y preparación explícita de nueva corrida tras estado terminal. Los listados se actualizan manualmente al terminar.
- [x] Verificación técnica: 89 pruebas frontend / 13 archivos (76 previas + 13 nuevas), TypeScript, ESLint dirigido y build aprobados. Comando focal: `npm run verify:responsables-conciliacion`.
- [ ] Aceptación real: Cosmos global con permiso INVENTARIO_PROFESOR_GESTIONAR, base/Storage/Jobs y fuentes de prueba; verificar alta/edición, originales históricos, conflicto mixto, resolución auditada y trabajo por inventario. Las pruebas del cliente simulan HTTP y no acreditan esta aceptación.
- [x] Carga de inventarios oficiales desde staging, borrador y publicación conectada en el avance posterior del 07/11/2026; aceptación integrada pendiente según su nota.

No se cambian reglas de precedencia, autorización ni concurrencia del Núcleo. La bandeja de conciliación atiende responsabilidad; no equivale a implementar todas las decisiones por campo del staging de Importaciones. Las otras demostraciones de Importaciones, Auditoría y Módulos Paralelos siguen fuera de este bloque. Sin cambios en métricas de aceptación del Núcleo.


## 2026-11-07 — Inventarios oficiales: archivo, borrador y publicación

- [x] Conectado formulario XLSX (hasta 10 MB), catálogo real de profesores, fecha de fuente y mapeo explícito de hasta veinte hojas con validación local y backend existente.
- [x] Staging real: procesar archivo, seguir trabajo, consultar todas las páginas, revisar valores originales/normalizados/motivos, confirmar LISTA u omitir, consolidar seleccionadas al borrador. Se elimina la opción de profesor del selector simulado y se enlaza al panel real en Responsables.
- [x] Revisión de borrador y publicación expresa por el endpoint del Núcleo; estado PUBLICADO y versión devuelta por el servidor, conservación de versiones previas y consulta/conciliación separadas ya disponibles.
- [x] Recuperación manual por ID de importación y de trabajo; reutilización del archivo guardado tras error en staging, sin reintentos automáticos de escrituras ni publicación duplicada desde el cliente.
- [x] Verificación técnica: `npm test`: 100 pruebas / 14 archivos aprobados (89 previas + 11 nuevas), TypeScript y ESLint dirigido aprobados. Comando focal: `npm run verify:importacion-profesores` (24 pruebas).
- [ ] Aceptación integrada pendiente: XLSX real mixto, Cosmos global con permiso de profesores, Jobs/Storage/base; revisar todas las filas, consolidar, publicar, reconsultar para verificar una sola versión y conservación de originales/versiones anteriores. Las pruebas de cliente simulan HTTP y no acreditan esa aceptación.

La casilla anterior sobre conectar staging de inventarios oficiales queda superada por este avance de implementación, sin cerrar su aceptación. No se modifican reglas backend, políticas de fuente posterior a traspaso ni los otros tipos de importación. No se cambian métricas de aceptación del Núcleo.

Compilación de producción de esta entrega aprobada con `npm run build`.


## 2026-11-07 — Auditoría real

- [x] Retirados eventos locales y detalle ficticio de Auditoría; conexión al endpoint existente con filtros exactos combinables, rango de fechas, paginación y actualización manual.
- [x] Detalle de valores antes/después, actor/entidad/fuente/correlación y fechas reales; redacciones conservadas, sin datos suplementarios inventados. Sin escrituras de auditoría desde la interfaz.
- [x] Errores visibles de red/autorización/validación y distinción entre fallo y consulta exitosa sin eventos. Cancelación/descarte de consultas anteriores. Se conserva administración global + AUDITORIA_CONSULTAR.
- [x] Verificación técnica: `npm test` aprobó 109 pruebas en 15 archivos (100 previas + 9 nuevas), TypeScript y ESLint dirigido aprobados. Comando focal: `npm run verify:auditoria`.
- [ ] Aceptación integrada con Cosmos y base real: administrador autorizado, usuario sin permiso/global, filtros de actor/entidad/correlación, paginación y detalle sanitizado de una operación auditada. Las pruebas de cliente simulan HTTP; no acreditan esa aceptación.

Se conserva la implementación de auditoría de Plataforma. No se modifican sus tablas, servicios, filtros de seguridad ni las métricas de aceptación del Núcleo.


## 2026-11-09 — Inventario general y ubicaciones conectados

- [x] Listado, filtros combinados, paginación, detalle y alta/edición con DTO reales, sin reutilizar categorías/estados/responsables de demostración. Consulta guardada para volver desde detalle con filtros y página.
- [x] Observaciones como eventos, historial/evidencias del servidor y formulario de verificación física básica con estados observados. La selección de soportes para verificación no se incluyó en este bloque.
- [x] Página de ubicaciones real: catálogo paginado, alta y renombrado; sin cambio de tipo con historia pendiente de decisión.
- [x] Comprobaciones: 156 pruebas Frontend (19 nuevas); TypeScript, ESLint dirigido y build aprobados. Backend existente: 29 unitarias y 14 E2E simuladas aprobadas. Comando npm run verify:inventario-ubicaciones.
- [ ] Aceptación con API/Cosmos/PostgreSQL/Storage reales; fuera de ámbito, duplicados, respuesta perdida y navegación con filtros. Las comprobaciones anteriores no la acreditan.

El Dashboard y otros consumidores del gateway de demostración permanecen fuera de este cambio. No se amplía autorización de consulta de profesores ni se modifican políticas de ubicación/traspaso/baja.


## 2026-11-10 — Procedencia histórica de datos técnicos

- [x] Consulta del contrato existente en el expediente, separación de histórico/vigente guardado y archivo derivado/origen XLSM, metadatos por campo sin restaurar/sobrescribir datos ni ofrecer descarga sin contrato.
- [x] Errores/ausencia de registros diferenciados y cancelación al cambiar de elemento. Verificación: 167 pruebas frontend (11 nuevas), tipos, lint dirigido y build aprobados; verificador backend de técnicos históricos aprobado con persistencia simulada.
- [ ] Aceptación de navegador/API, permisos y datos persistidos reales. Sin cambios de métricas de aceptación.

Revisión de Plataforma: siguen disponibles para conectar catálogo/selección de plantillas registradas y alertas/notificaciones reales. Paquetes ZIP existen pero hoy solo admiten LAI_GENERAR/DOCUMENTO_GENERAR, no los PDF HOJA_VIDA_GENERAR del lote por aula. No anunciar compatibilidad sin ampliación publicada; continuidad de Núcleo detalla el contraste de contratos 18–24.


## 2026-11-10 — Alertas administrativas y notificaciones personales reales

- [x] Bandejas independientes con DTO/filtros reales, errores separados y consultas cancelables. Sin títulos, mensajes o ámbitos de demostración ni recuentos globales inferidos.
- [x] Reconocimiento exclusivo de TRABAJO_FALLIDO por /resolver y orientación al módulo funcional para el resto. Notificaciones por JWT, marcado individual y colectivo usando /leer-todas; se reconsulta el estado del servidor y no se borra el evento.
- [x] Referencias de contexto conservadas y destinos comprobados; enlaces profundos de movimientos/entregas aún no disponibles abren el módulo existente, sin simular detalle exacto.
- [x] Verificación: 193 pruebas Frontend en 20 archivos (26 nuevas), TypeScript, ESLint dirigido y build correctos; build backend y verificador Jobs/Alertas con persistencia simulada aprobados. Comando npm run verify:alertas-notificaciones.
- [ ] Aceptación integrada con Cosmos/PostgreSQL, lectura propia/ajena y resolución/lectura colectivas. Las comprobaciones de cliente simulan HTTP y no acreditan esa aceptación.

No se conectan nuevas audiencias ni se amplía autorización. La vista de Trabajos y sus demostraciones quedan fuera del cambio; la pantalla de Alertas ofrece acceso a ella sin presentar sus trabajos locales como parte de estas bandejas reales.
