# Informe 5 — Frontend Gestión de Inventarios

**Responsable:** Pablo Garzón  
**Jornada:** 16:00 p. m. – 22:00 p. m.  06/11/2026  

## Objetivo de la jornada

Fortalecer la operación del frontend de **Gestión de Inventarios** a partir de los recorridos y correcciones visuales realizados sobre la interfaz, garantizando navegación estable en escritorio y móvil, flujos operativos con validaciones explícitas, acciones útiles en importaciones y trazabilidad legible. También se consolidó la separación entre módulos operativos y fases internas del plan de implementación. No se realizaron modificaciones en el código fuente del backend.

## Actividades realizadas

### 1. Navegación, panel lateral y experiencia móvil

- Se corrigió el comportamiento del botón de menú de hamburguesa en vista móvil, incluyendo la apertura, cierre y reapertura consecutiva del panel lateral.
- Se recuperó y estabilizó el control de cierre del panel, evitando que la acción desapareciera después de varios usos.
- Se fijó el ancho del panel móvil para que mantenga una dimensión uniforme entre aperturas y no alterne visualmente.
- Se garantizó que las secciones operativas permanezcan disponibles de forma constante en la navegación, sin aparecer ni desaparecer según la sección que el usuario visite.
- Se eliminó la duplicación de la opción **Trabajos y descargas** dentro del menú lateral.
- Se ajustó la disposición responsive del panel de **Bodega** para centrar el contenido útil, mejorar la lectura de formularios y reducir desplazamientos verticales innecesarios.

### 2. Ajustes visuales transversales

- Se corrigió la superposición entre los controles de notificaciones, modo oscuro y perfil en el encabezado.
- Se centró el icono de notificaciones y se mantuvo el modo oscuro como una preferencia opcional del usuario, tomando como referencia el comportamiento del software de monitorías.
- Se revisaron los elementos de selección, etiquetas y espaciados que podían generar ambigüedad durante los flujos de traspaso y bodega.
- Se eliminaron mensajes auxiliares innecesarios que aparecían al pie de páginas como el registro de elementos y auditoría.

### 3. Inventario, registro y validaciones de formularios

- Se corrigió la acción **Cancelar** de registrar elemento para que regrese a la vista anterior desde la cual se abrió el formulario, con una salida segura hacia el resumen cuando no existe historial de navegación.
- Se ajustaron los formularios de **Traspasos y bajas** para que los campos marcados con asterisco se validen al intentar ejecutar la acción, sin deshabilitar preventivamente el botón principal.
- Se incorporaron avisos claros de datos obligatorios faltantes al presionar las acciones de registro, generación o confirmación.
- Se mantuvo la visualización de información incompleta como estado operativo no bloqueante cuando el requerimiento permite continuar, sin decidir responsabilidades, saldos, precedencias o alertas desde componentes visuales.

### 4. Movimientos internos, traspasos y bajas

- Se consolidó el flujo de recepción de movimientos permitiendo confirmar cada elemento o marcarlo con novedad; la observación es obligatoria cuando se registra una novedad.
- Se construyó la bandeja de resolución dirigida al encargado de origen y al administrador, con trazabilidad de la novedad y resultado visible para el usuario.
- Se eliminó la presentación de vencimientos automáticos en los movimientos, conforme a la regla funcional definida.
- Se verificó el traspaso entre profesor que entrega y profesor que recibe, incluyendo la selección de elementos de diferentes ubicaciones sin modificar su ubicación física.
- Se mantuvo la generación y descarga del Word institucional para firma y el flujo de legalización posterior del documento firmado.
- Se reforzó la validación de la solicitud de baja técnica, su motivo y las evidencias requeridas antes de registrar la acción.

### 5. Importaciones, auditoría y documentos

- Se habilitaron las acciones de la etapa **Previsualización y clasificación de filas** en importaciones: **Enviar pendientes a depuración** traslada los registros pendientes a la bandeja correspondiente y **Consolidar selección** procesa las filas seleccionadas mostrando el avance del flujo.
- Se revisó la visualización de la columna **Correlación** en auditoría para presentar identificadores de trazabilidad completos y legibles.
- Se mantuvo la carga de archivos, la consulta de trabajos y la descarga de resultados bajo los contratos tipados de API, utilizando respuestas reales cuando estén disponibles y adaptadores de simulación solo para desarrollo local.

### 6. Organización e integración del frontend

- Se consolidó la organización funcional de los módulos en `api`, `components`, `hooks`, `types` y `utils` cuando aplica.
- Se mantuvo el uso del shell, sesión, navegación y componentes compartidos de Cosmos; el frontend reutiliza token, usuario actual, permisos y ámbitos autorizados por aula.
- Se revisaron las restricciones visuales por permisos: las acciones se ocultan o deshabilitan según el permiso disponible, conservando la premisa de que el backend vuelve a autorizar cada operación.
- Se verificó la convención común para paginación, filtros serializados, carga multipart, descarga de archivos, errores y estados de las entidades de inventario.

### 7. Depuración de secciones no operativas

- Se revisó el plan `01-plan-frontend-integracion-visual.md` para diferenciar los módulos destinados al usuario final de las fases internas de desarrollo.
- Se retiraron de la navegación y de las rutas visibles las secciones **Integración y calidad** y **Piloto y estabilización**, pues corresponden a fases de implementación, validación y despliegue, no a módulos operativos de Gestión de Inventarios.
- Se documentó que la integración real se controla mediante los contratos y adaptadores del frontend, sin presentar las simulaciones locales como integración productiva.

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

## Estado de integración

El frontend conserva una navegación común con Cosmos y mantiene los módulos operativos disponibles para los usuarios autorizados. Los contratos tipados, la sesión, los permisos, los ámbitos por aula y los adaptadores de API permiten que la interfaz muestre resultados provenientes del backend sin trasladar reglas de negocio a los componentes visuales.

## Verificación realizada

- **Suite de pruebas automatizadas (`vitest run`):** 8 archivos de prueba y **28 pruebas aprobadas**.
- **Análisis estático (`eslint .`):** sin errores ni advertencias.
- **Compilación de producción (`next build` con Turbopack):** completada satisfactoriamente, con las rutas operativas generadas sin fallos de TypeScript ni de empaquetado.
- Se verificó que las rutas de Integración y Piloto ya no se encuentren expuestas en la navegación del usuario final.

## Pendientes

- Conectar los adaptadores del frontend a los servicios definitivos cuando estén disponibles en el entorno institucional.
- Validar en piloto con los responsables de aula los formatos institucionales generados, la legalización de traspasos y las acciones de bodega.
