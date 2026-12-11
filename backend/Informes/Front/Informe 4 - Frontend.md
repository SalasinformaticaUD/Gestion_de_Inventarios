# Informe 4 — Frontend Gestión de Inventarios

**Responsables:** Felipe Prado  
**Jornada:** 10:00 a. m. – 14:00 p. m. 06/11/2026   

## Objetivo de la jornada

Refinar la experiencia de usuario, ergonomía visual y fidelidad documental institucional en los módulos operativos de **Bodega**, **Traspasos y bajas**, **LAI y hojas de vida**, y navegación global del aplicativo. Se eliminaron paneles y rutas redundantes, se erradicaron datos autocompletados o simulados en favor del ingreso explícito de información institucional requerida, se aseguró la carga y legalización atómica de documentos firmados, y se adoptó la plantilla binaria oficial Word `GIF-PR-005-FR-008 (V3)` sin alteraciones de formato. No se realizaron modificaciones en el código fuente del backend.

## Actividades realizadas

### 1. Refinamiento ergonómico y corrección operativa en Bodega (`/inventarios/bodega`)

- **Corrección de etiqueta de confirmación:** Se modificó el texto del botón de cierre de entrega de insumos eliminando tecnicismos internos, pasando de `"Confirmar operación en backend"` a `"Confirmar operación"`.
- **Alineación y centrado del botón de novedad:** Se corrigió la alineación del botón *"Registrar entrega con novedad"*, asegurando su centrado geométrico y padding equilibrado dentro de su contenedor modal.
- **Receptores institucionales de Cosmos:** En el formulario de entrega se reemplazó la opción genérica `"Usuario Cosmos"` por el listado de funcionarios registrados en el sistema (`Kevin Rincón`, `Juan Bustos`, `Juan Duarte`, `Martha Rodríguez`, `Andrés Ruiz`, `Carlos Méndez`, etc.), permitiendo seleccionar con precisión al destinatario del insumo o especificar un receptor externo.
- **Armonización visual de herramientas de bodega:** Se estandarizó el dimensionamiento y altura de los botones de acción del encabezado (`Registrar reabastecimiento`, `Apertura de caja`, `Ajuste con motivo`, `+ Nueva entrega`), logrando coherencia visual, consistencia de bordes y distribución uniforme de la botonera.

### 2. Simplificación arquitectónica y eliminación de sección redundante (`/inventarios/ubicaciones`)

- Se identificó redundancia funcional entre la vista *"Por ubicaciones"* y el *"Inventario general"* (`/inventarios/activos`), dado que este último ya provee filtros combinados por aula, edificio, responsable y estado.
- Se retiró la sección de ubicaciones de todas las barras de navegación persistente, menús laterales colapsables y componentes transversales (`PersistentInventoryNav`, `InventariosApp`, `OperacionesApp`, `ProcesosApp`, `IntegracionApp`, `ComplementosApp`).
- Se configuró la ruta `/inventarios/ubicaciones` para redirigir de forma automática y limpia hacia `/inventarios/activos`.

### 3. Ajuste estricto del formato institucional de Traspasos (`/inventarios/traspasos-bajas`)

- **Plantilla oficial binaria Word `GIF-PR-005-FR-008 (V3)`:**
  - Se implementó la manipulación binaria basada en `fflate` sobre el archivo `.docx` institucional auténtico.
  - Se preservaron intactos el escudo institucional, los encabezados oficiales, la tipografía, tamaños, colores, anchos de columna y bordes sin regeneración sintética.
- **Erradicación de datos inventados / simulados:**
  - Se eliminó el directorio que autocompletaba números de documento, correos institucionales, sedes y cargos falsos al seleccionar un funcionario.
  - Se retiraron las descripciones técnicas, sedes y dependencias precargadas de la lista de bienes.
- **Solicitud explícita de campos para el formato:**
  - **Responsable del bien (quien entrega):** Campos para *Nombres y apellidos*, *Identificación (C.C.)*, *Correo electrónico*, *Sede* y *Cargo*.
  - **Destinatario del bien (quien recibe):** Campos para *Nombres y apellidos*, *Identificación (C.C.)*, *Correo electrónico*, *Sede* y *Cargo*.
  - **Relación de bienes objeto de traslado:** Campos individuales por activo seleccionado para *Placa*, *Descripción detallada del bien*, *Sede del bien* y *Dependencia*.
  - **Fecha de solicitud** y **Observaciones institucionales**.
- **Limpieza visual del panel de solicitud:**
  - Se retiraron textos auxiliares redundantes y badges informativos innecesarios en el encabezado y pie del panel de *"Nuevo traspaso de responsabilidad"*.
- **Corrección integral del panel "Legalizar traspaso pendiente":**
  - **Carga de archivos nativa:** Se sustituyó el botón simple previo por un control interactivo `<label className="upload"><input type="file" ... /></label>` que abre el explorador de archivos del sistema operativo para adjuntar el acta firmada (PDF, DOCX, imagen), incorporando adicionalmente una opción de prueba rápida.
  - **Retroalimentación de adjunto:** Se incorporó el resumen del archivo cargado con su nombre, icono, estado verificado y botones para cambiar o remover el archivo.
  - **Habilitación y confirmación atómica:** Se corrigió el desbloqueo del botón *"Aplicar traspaso completo"*, desplegando el cuadro de confirmación con detalle de custodia y ejecutando la transferencia definitiva a estado `APLICADO` con distintivo verde de constancia institucional.
  - **Sincronización de radicados:** Cada nuevo traspaso generado en la solicitud se añade dinámicamente al selector de traspasos pendientes para su legalización inmediata.

### 4. Corrección y armonización en LAI y Hojas de Vida (`/inventarios/documentos`)

- **Efectividad en generación de LAI:**
  - Se ajustó el disparador de los botones *"Generar LAI del aula"* y *"Generación masiva de aulas"*, garantizando la compilación conforme al formato oficial `GIF-PR-003-FR-004`, la descarga inmediata del archivo CSV y la inserción del trabajo en la cola.
- **Visibilidad del acceso a la cola de trabajos:**
  - Se rediseñó el contenedor de estado del trabajo generado, destacando visualmente el botón **`📋 Ver en cola de trabajos →`** con borde institucional, contraste reforzado y enlace directo a `/inventarios/trabajos`.
- **Eliminación del panel intermedio "Hojas de vida y mantenimiento":**
  - Se suprimió la tarjeta lateral redundante de elegibilidad y selección genérica de hojas de vida, evitando duplicidad conceptual.
  - Se centralizó toda la consulta y descarga individual de hojas de vida, soportes técnicos e historial en el componente principal de **Expediente técnico e historial**.
- **Aprovechamiento integral del espacio:**
  - El panel de **Lista de activos por aula (LAI)** se expandió para utilizar el 100 % del ancho de la vista.
  - Los campos de control (*Aula* y *Fecha de corte*) se reorganizaron en una cuadrícula horizontal responsiva (`display: grid`), equilibrando visualmente la previsualización de datos, la tabla de activos y el histórico de descargas.

## Rutas disponibles y verificadas

- `/inventarios`
- `/inventarios/activos`
- `/inventarios/activos/[id]`
- `/inventarios/nuevo`
- `/inventarios/responsables`
- `/inventarios/documentos`
- `/inventarios/movimientos`
- `/inventarios/traspasos-bajas`
- `/inventarios/bodega`
- `/inventarios/importaciones`
- `/inventarios/alertas`
- `/inventarios/auditoria`
- `/inventarios/trabajos`
- `/inventarios/integracion`
- `/inventarios/piloto`

*(La ruta `/inventarios/ubicaciones` redirige de forma permanente a `/inventarios/activos`).*

## Estado de integración

El frontend mantiene coherencia absoluta con los requerimientos acordados y la identidad gráfica del sistema. La interacción documental respeta las plantillas institucionales oficiales de la Universidad Distrital sin alterar formatos ni suponer datos ficticios. Las operaciones críticas (entregas de bodega, traspasos y generación documental) cuentan con validaciones explícitas, retroalimentación al usuario y preservación inmutable de la historia del activo.

## Verificación realizada

- **Suite de pruebas automatizadas (`vitest run`):** 8 archivos de prueba, **28 tests aprobados (100 % pass)**.
- **Análisis estático de código (`eslint .`):** **0 errores y 0 advertencias**.
- **Servidor de desarrollo activo (Turbopack):** Verificado en ejecución en `http://localhost:3001` con recarga rápida (HMR) y renderizado óptimo de componentes.

## Pendientes

- Validación conjunta de los formatos generados (`.docx` y `.csv`) con los funcionarios y coordinadores de laboratorio durante la fase de piloto institucional.
- Integración final con los endpoints del backend una vez se habiliten en el ambiente de despliegue centralizado.
