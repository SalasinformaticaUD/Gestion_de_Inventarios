# Informe 6 — Frontend Gestión de Inventarios

**Responsable:** Pablo Garzón  
**Jornada:** 06:00 a. m. – 08:00 a. m.  09/11/2026  

## Objetivo de la jornada

Auditar el avance del frontend a partir de la semana 8 del plan de implementación y corregir los desajustes visuales identificados en los módulos de Responsables oficiales, Importaciones, LAI y hojas de vida. El trabajo se concentró en mantener una interfaz coherente con el shell de Cosmos, sin modificar reglas de negocio ni código del backend.

## Actividades realizadas

### 1. Auditoría del plan de frontend

- Se revisó sección por sección el archivo `01-plan-frontend-integracion-visual.md`, contrastando los requerimientos con las pantallas y contratos actualmente disponibles en el frontend.
- Se mantuvieron sin cambios los puntos ya realizados y se actualizaron los ítems verificables que se completaron durante la jornada.
- Se completó la selección de tipo de fuente en el asistente de Importaciones y se registró como realizada en el plan.
- Se completó la consulta de metadatos y la descarga autorizada de resultados en Trabajos y descargas, actualizando el estado correspondiente en el plan.
- Se identificaron como dependientes de backend o validación externa la selección parcial para lotes documentales, la generación masiva de LAI, las alertas consolidadas de bodega, los reintentos autorizados por servidor, las pruebas integradas con Cosmos y las pruebas de navegadores institucionales. Estos puntos se conservaron sin marcar para no simular comportamientos no soportados por contrato.

### 2. Responsables oficiales y conciliación

- Se incorporó el encabezado operativo, etiqueta de módulo y mensajes de estado consistentes con las demás secciones del aplicativo.
- Se normalizaron las tarjetas de profesores, trabajos de conciliación, carga de inventario oficial y bandeja de conciliación.
- Se corrigieron los `fieldset`, formularios de mapeo de hojas, selector de archivo y grupos de acciones para evitar bordes nativos y controles desalineados.
- Se ajustó la bandeja de conciliación para que los filtros, la actualización de resultados, la tabla de pendientes y el detalle del conflicto mantengan el mismo lenguaje visual de las vistas operativas.
- Se conservaron las operaciones reales de profesores, versiones, conciliación, staging y publicación, sin sustituir resultados del backend por decisiones visuales.

### 3. Importaciones y trabajos

- Se reemplazaron dos enlaces técnicos aislados por accesos secundarios claros hacia la importación inicial de bodega y la carga de inventario oficial de profesores.
- Se eliminó la duplicación del acceso de profesores que aparecía dentro de la tarjeta de selección de archivo.
- Se corrigió el texto visible de la fuente para mostrar **Inventario físico por aula**, sin exponer el identificador técnico `INVENTARIO_FISICO` a usuarios finales.
- Se separó la acción **Revisar filas y candidatos** del resumen de extracción, eliminando la línea visual innecesaria sobre el botón.
- Se añadieron metadatos recuperables para trabajos reales: tipo, identificador, estado, progreso, fecha de creación, archivo de resultado y código de error cuando el servidor lo entrega.
- Se mantuvo la descarga autenticada de resultados terminados y no se implementaron reintentos ficticios cuando el contrato del backend no los autoriza.

### 4. LAI, hojas de vida y fotografías

- Se revisó de manera integral la composición de la sección documental: generación de LAI, fotografías por grupo, expediente técnico, hoja de vida individual y hojas de vida por aula.
- Se alinearon las acciones **Solicitar LAI XLSX**, **Consultar estado**, **Previsualizar elegibles**, **Solicitar lote de PDF** y **Actualizar o retomar lote** dentro de bloques de acciones coherentes.
- Las consultas y recuperaciones se presentan ahora como acciones secundarias, diferenciadas de las solicitudes de generación principales.
- Se ajustó el selector de archivo para fotografías y el estilo de sus botones, manteniendo el mismo tratamiento visual de los formularios de Responsables e Importaciones.
- Se eliminó el mensaje técnico residual al pie de Hojas de vida por aula y se retiraron márgenes duplicados entre tarjetas documentales.
- Se corrigió la generación individual de hoja de vida para que, después de enviar una solicitud, se muestre como enviada y no sugiera un reintento manual que pueda interpretarse como una nueva operación.
- Se preservaron las consultas, cargas, descargas y mensajes reales de estado del backend para LAI, fotografías, expedientes y PDFs.

### 5. Responsive y modo oscuro

- Se añadieron ajustes para que los grupos de acciones, formularios de consulta y selectores de archivo se adapten a pantallas móviles sin perder jerarquía visual.
- Se incorporaron estilos equivalentes para modo oscuro en formularios de documentos, selectores de archivo, paneles de metadatos y tarjetas de conciliación.
- Se mantuvo la distribución de tarjetas, espaciados y botones comunes usada en Bodega, Importaciones, Auditoría y Responsables oficiales.

## Estado de integración

El frontend continúa utilizando los contratos tipados de Inventarios y el contexto de sesión de Cosmos. Los cambios de la jornada se limitaron a organización visual, accesibilidad de controles y exposición de estados provenientes de las APIs. No se modificaron servicios, reglas de elegibilidad, saldos, precedencias, autorizaciones ni ninguna capa del backend.

## Verificación realizada

- **Análisis estático (`npm run lint`):** completado sin errores.
- **Compilación de producción (`npm run build`):** completada satisfactoriamente con Next.js y Turbopack.
- Se verificó la generación de las rutas operativas de Inventarios, incluyendo Responsables oficiales, Documentos, Importaciones y Trabajos y descargas.
- Se revisaron los estados pendientes del plan para evitar marcarlos como finalizados cuando requieren servicios o validación externa.

## Pendientes

- Validar con Cosmos y los servicios desplegados la generación masiva de documentos, las descargas y los estados de trabajos con datos institucionales reales.
- Implementar selección parcial de elementos para hojas de vida y generación masiva de LAI cuando el backend publique el contrato correspondiente.
- Incorporar alertas consolidadas de bodega y reintentos de trabajos únicamente cuando el backend exponga los resultados y permisos necesarios.
- Ejecutar pruebas integradas de flujos completos, accesibilidad, navegadores institucionales y piloto con usuarios autorizados.
