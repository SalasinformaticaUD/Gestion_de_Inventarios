# Informe 7 — Frontend Gestión de Inventarios

**Responsable:** Pablo Garzón  
**Jornada:** 10:00 a. m. – 14:00 p. m. 12/11/2026  

## Objetivo de la jornada

Revisar el encabezado común y la consistencia visual de los módulos de Gestión de Inventarios, corrigiendo controles, mensajes, formularios, catálogos y estados de error que no mantenían el estándar visual del aplicativo. Los cambios se limitaron al frontend y conservaron los resultados, permisos y autorizaciones definidos por el backend.

## Actividades realizadas

### 1. Encabezado común y navegación visual

- Se revisó el encabezado compartido para recuperar una disposición uniforme de menú, periodo, fecha y hora actual, modo oscuro, notificaciones y perfil.
- Se corrigieron desajustes de alineación y espaciado que hacían que algunas vistas no conservaran la apariencia del módulo Resumen.
- Se mantuvo el encabezado como componente común para evitar que cada sección aplique variaciones independientes de los mismos controles.

### 2. Normalización de módulos operativos

- Se unificaron encabezados de sección, tarjetas, grupos de acciones, formularios, tablas, paginación y estados vacíos en Inventario general, Ubicaciones, Responsables oficiales, Bodega, Importaciones, LAI y hojas de vida, Alertas y Auditoría.
- Se ajustaron los textos de catálogos vacíos para que respeten los márgenes, la jerarquía y la paginación de cada listado.
- Se corrigieron botones de actualización, consulta y descarga que aparecían separados, con líneas no deseadas o con estilos nativos inconsistentes.
- Se revisó la disposición responsive para conservar la lectura y los controles principales tanto en escritorio como en pantallas pequeñas.

### 3. Inventario, ubicaciones y bodega

- Se mejoró la presentación del formulario Registrar elemento, incluyendo etiquetas técnicas legibles, una acción de retorno separada del guardado y un regreso al origen desde el cual se abrió el formulario.
- Se normalizaron los controles de paginación de Inventario general y Ubicaciones, junto con el estado sin resultados y las acciones de catálogo.
- Se corrigieron los controles de Bodega, incluyendo el texto y el estilo de la acción Consultar y analizar.
- Se ajustó el formulario de importación inicial de bodega: selector de archivo, aviso de categorías, columnas configurables, acciones principales y retorno a Importaciones.

### 4. Responsables, documentos e importaciones

- Se revisaron los formularios y la bandeja de Conciliación y depuración de responsabilidad para usar etiquetas de negocio legibles, filtros uniformes, tabla de resultados, actualización y paginación coherentes.
- Se eliminaron presentaciones técnicas innecesarias en opciones de filtros y se conservaron las decisiones de conciliación como resultados provenientes del servidor.
- Se ajustó Importaciones para mostrar una fuente entendible para el usuario, separar la acción Revisar filas y candidatos del resumen de extracción y retirar enlaces técnicos o duplicados.
- Se reorganizaron las acciones de LAI y hojas de vida, incluidas la solicitud, consulta de estado, actualización o recuperación de lotes y carga de fotografías.
- Se mantuvieron las indicaciones sobre conservación de fotografías, permisos y ámbitos como avisos informativos alineados al resto de la interfaz.

### 5. Movimientos, traspasos y bajas

- Se normalizaron los botones de bandeja de recepción, detalle, acta técnica y confirmación de novedades para que no se presenten como enlaces subrayados o controles desalineados.
- Se reemplazaron textos técnicos como confirmación o aplicación atómica por mensajes claros sobre la confirmación definitiva del traspaso y la conservación del historial.
- Se revisaron los avisos de bajas para explicar la generación del formato, la autorización y el traslado al inventario histórico sin exponer terminología técnica innecesaria.

### 6. Mensajes de estado, errores y modo oscuro

- Se revisaron los mensajes visibles de los módulos para retirar referencias técnicas, códigos internos y avisos redundantes cuando no aportan información útil al usuario.
- Se corrigió la presentación de indisponibilidad del servicio documental para que se muestre como alerta roja, con la misma estructura visual de los avisos informativos amarillos.
- Se diferenciaron en los componentes documentales los mensajes de éxito de los mensajes de error, evitando que una falla aparezca con el color reservado para confirmaciones correctas.
- Se reforzaron los estilos de modo oscuro en tarjetas, tablas, formularios, avisos y acciones para evitar superficies blancas o textos con contraste insuficiente.

## Estado de integración

El frontend conserva el shell, el contexto de sesión, los permisos y los ámbitos de Cosmos. Las correcciones visuales no modifican reglas de responsabilidad, elegibilidad, precedencia, saldos, alertas ni autorizaciones: la interfaz continúa mostrando la respuesta y los errores suministrados por los contratos del backend.

## Verificación realizada

- **Compilación de producción (`npm run build`):** completada satisfactoriamente con Next.js y Turbopack.
- Se verificó la generación de las rutas de Inventarios, incluyendo Inventario general, Ubicaciones, Responsables oficiales, Bodega, Importaciones, Documentos, Movimientos, Traspasos y bajas, Alertas y Auditoría.
- Se comprobó que las alertas de indisponibilidad documental se distingan visualmente de los mensajes de éxito y de las advertencias informativas.
- Se revisaron las reglas de estilo compartidas para mantener la misma jerarquía visual entre los módulos intervenidos.

## Pendientes

- Validar los recorridos completos con los servicios institucionales configurados para confirmar los estados, descargas y mensajes emitidos por cada integración.
- Realizar pruebas manuales de los formularios y catálogos con datos reales, permisos restringidos y ámbitos de aula distintos.
- Validar en dispositivos móviles y navegadores institucionales los últimos ajustes de encabezado, modo oscuro, formularios y bandejas operativas.
