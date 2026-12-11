# Informe 1 — Frontend Gestión de Inventarios

**Responsable:** Felipe Prado  
**Jornada:** 06:00 a. m. – 10:00 a. m.  27/10/2026

## Objetivo de la jornada

Construir e integrar la interfaz inicial del aplicativo de Gestión de Inventarios, siguiendo la referencia visual de COSMOS y el plan de implementación de frontend. No se realizaron cambios al backend.

## Actividades realizadas

### Estructura e integración visual

- Se creó la aplicación frontend con Next.js, React y TypeScript dentro de `frontend/`.
- Se adoptó el lenguaje visual de COSMOS: barra lateral, encabezado, tarjetas, tablas, formularios, estados y acciones.
- Se incorporaron los logos institucionales utilizados en la plantilla de referencia.
- Se agregó modo oscuro opcional y persistente para el usuario.
- Se dejó disponible una navegación lateral común para todos los módulos de Inventarios.

### Inventario general y activos

- Se implementaron el resumen de inventarios, indicadores operativos y pendientes prioritarios.
- Se creó el listado de activos con búsqueda y filtros por aula y estado.
- Se desarrolló el detalle de elemento con identidad, estados, ubicación, responsable, observaciones, evidencias e historial.
- Se agregó el formulario de registro de elementos con validación de nombre y ubicación obligatorios; la placa se mantiene como campo opcional.

### Operaciones y bodega

- Se implementaron las pantallas de movimientos internos, recepción por elemento y registro de novedades.
- Se agregaron los flujos visuales para traspasos de responsabilidad y bajas, preservando la regla de no aplicar cambios parciales.
- Se implementó la bodega de insumos con saldos normalizados, alertas, reabastecimiento, apertura, ajuste, entrega y kardex.

### Importaciones, alertas y seguimiento

- Se creó el asistente de importación con selección de fuente, validación de archivo, extracción, previsualización y clasificación de filas.
- Se agregó la bandeja de depuración para datos incompletos, duplicados o en conflicto.
- Se implementaron alertas por ámbito, centro de notificaciones y marcado de lectura sin eliminar eventos.
- Se creó la vista de trabajos y descargas, con estados pendiente, procesando, completado y fallido.

### Módulos complementarios y calidad

- Se completaron los módulos de ubicaciones, responsables oficiales, LAI y hojas de vida, auditoría, integración/calidad y piloto.
- Se agregó el panel de integración para diferenciar contratos API disponibles de módulos que continúan con datos simulados.
- Se añadieron mejoras de accesibilidad: foco visible, etiquetas, estados de carga/error/vacío y compatibilidad con reducción de movimiento.
- Se añadió el módulo de piloto y estabilización para registrar hallazgos de usabilidad, defectos funcionales, representación documental y accesibilidad.

## Rutas disponibles

- `/inventarios`
- `/inventarios/activos`
- `/inventarios/ubicaciones`
- `/inventarios/responsables`
- `/inventarios/movimientos`
- `/inventarios/traspasos-bajas`
- `/inventarios/bodega`
- `/inventarios/documentos`
- `/inventarios/importaciones`
- `/inventarios/alertas`
- `/inventarios/auditoria`
- `/inventarios/trabajos`
- `/inventarios/integracion`
- `/inventarios/piloto`

## Estado de integración

Los módulos de activos cuentan con un cliente HTTP tipado y configurado para usar API real o mocks mediante variables de entorno. Los demás módulos conservan datos simulados de frontend mientras se publican sus contratos backend, sin realizar accesos directos a base de datos ni cambios en el backend.

## Verificación realizada

- ESLint ejecutado correctamente.
- Compilación de producción de Next.js completada correctamente.
- Se verificaron 18 rutas generadas para el aplicativo.

## Pendientes

- Conectar los módulos simulados con los contratos API que publique Plataforma.
- Ejecutar pruebas de integración con sesión, permisos y ámbitos reales de Cosmos.
- Realizar piloto con usuarios y aulas seleccionadas, registrando los hallazgos en el módulo de estabilización.
