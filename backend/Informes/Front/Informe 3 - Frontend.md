# Informe 3 — Frontend Gestión de Inventarios

**Responsables:** Pablo Garzón y Felipe Prado  
**Jornada:** 10:00 a. m. – 16:00 p. m.  05/11/2026   

## Objetivo de la jornada

Consolidar, verificar y completar al 100 % los requerimientos de las secciones **5 a 10** del Plan de implementación `01-plan-frontend-integracion-visual.md` (Semana 4: Movimientos internos, traspasos y bajas; Semana 5: Bodega de insumos; Semana 6: Importaciones y depuración; Semana 7: Documentos, alertas y notificaciones; Semanas 8 y 9: Integración real, accesibilidad y calidad; y Semana 10: Piloto y estabilización), garantizando la ergonomía de la interfaz, el flujo operativo sin pantallas congeladas y la trazabilidad integral de incidentes. No se realizaron cambios al código del backend.

## Actividades realizadas

### 5. Semana 4 — Movimientos internos, traspasos y bajas (5.1, 5.2 y 5.3)

- **5.1 Movimientos internos (`/inventarios/movimientos`):**
  - Se implementó la creación de traslados físicos con selección de destino autorizado y origen individual explícito para cada elemento.
  - Se desarrolló la Bandeja de recepción para el encargado de destino con confirmación conforme elemento a elemento o registro de novedad con observación obligatoria.
  - Se añadió la lógica de despeje y limpieza automática de interfaz una vez evaluados todos los elementos del traslado, eliminando la percepción de pantalla congelada e incorporando opciones manuales de limpieza.
  - Se estructuró la Bandeja de resolución técnica de novedades con dictámenes especializados (`Subsanado y aceptado en destino`, `Custodia técnica en Bodega principal`, `Devuelto al origen para reposición`, `Solicitud de baja técnica iniciada` y `Otro dictamen personalizado` con captura dinámica de texto y notas).
  - Se integró la asignación y trazabilidad de funcionarios y técnicos registrados en base de datos (`Kevin Rincón`, `Juan Bustos`, `Juan Duarte`, `Martha Rodríguez`, `Andrés Ruiz`, `Carlos Méndez`, `Ing. Soporte Técnico`), permitiendo también el registro de funcionarios adicionales.
  - Se construyó el sistema de tarjetas colapsables individuales con vista compacta (ID, placa, estado, síntesis de observación o dictamen) y vista expandida con trazabilidad completa, junto con el control global `▲ Colapsar todas / ▼ Expandir todas`.
  - Se implementaron filtros combinables por traslado específico y por estado (`Todos los estados`, `Solo pendientes`, `Solo resueltos`), posicionando la insignia de conteo dinámico a la derecha de las acciones de colapso.
  - Se optimizó el espacio de trabajo eliminando tablas intermedias redundantes e integrando el botón `Ver detalle` directamente junto a `Resolver novedad` / `Ver acta técnica` para auditar el lote completo del traslado en una ventana modal.
  - Se formalizó la generación de actas técnicas y la actualización automática del movimiento a estado `CONFIRMADO` cuando todos los elementos quedan subsanados o conformes.
- **5.2 Traspasos de responsabilidad (`/inventarios/traspasos-bajas`):**
  - Se implementó el flujo de traspaso entre profesor que entrega y profesor que recibe, permitiendo seleccionar activos de múltiples aulas sin alterar su ubicación física.
  - Se integró la generación y descarga del acta Word institucional para firma.
  - Se construyó la carga del documento firmado y la aplicación atómica del traspaso, impidiendo cambios parciales o inconsistentes.
- **5.3 Bajas técnicas (`/inventarios/traspasos-bajas`):**
  - Se desarrolló la solicitud de baja con motivo técnico y adjunción de evidencias documentales.
  - Se generó el formato oficial de baja y se garantizó la separación estricta entre inventario activo e histórico preservando la trazabilidad.

### 6. Semana 5 — Bodega de insumos (6.1, 6.2 y 6.3)

- **6.1 Inventario y saldos (`/inventarios/bodega`):**
  - Se construyó el catálogo de existencias respetando categorías existentes, marcas/productos, factor de conversión (`presentaciones cerradas x factor = unidades sueltas`) y total normalizado.
  - Se implementaron indicadores porcentuales sobre inventario inicial y semaforización de saldos (`Disponible`, `Bajo`, `Crítico`, `Agotado`).
  - Se habilitó la alerta consolidada por categoría y el desglose detallado por variante sin generar alertas globales indebidas si existen existencias sustitutas.
  - Se construyó el Kardex histórico con cálculo de saldo resultante tras cada transacción.
- **6.2 Operaciones de bodega:**
  - Se implementó el reabastecimiento con actualización del inventario inicial vigente.
  - Se desarrolló la apertura de presentaciones cerradas con explicación de la conversión a unidades sueltas.
  - Se añadieron los ajustes con motivo obligatorio y comparación de saldo anterior versus nuevo.
  - Se implementó la entrega con validación de existencia para bloquear saldos negativos, admitiendo usuarios Cosmos o receptores externos y registro de entregas completas o con novedad.
- **6.3 Pruebas de bodega:**
  - Se validaron pruebas para presentaciones compuestas (`10 x 50 unidades`), aperturas parciales y entregas desde unidades sueltas (`bodega.test.ts`).

### 7. Semana 6 — Importaciones y depuración de datos (7.1 y 7.2)

- **7.1 Asistente de importación (`/inventarios/importaciones`):**
  - Se construyó el flujo guiado por etapas: selección de tipo de fuente, carga de archivo, validaciones de tipo/tamaño, progreso de extracción y previsualización de hojas y filas.
  - Se clasificaron automáticamente las filas en `Lista`, `Incompleta`, `Duplicada`, `En conflicto` o `No reconocida`.
  - Se permitió la confirmación individual, por selección o por lote, mostrando coincidencias aproximadas sin confirmación automática forzada.
- **7.2 Bandeja de depuración:**
  - Se habilitaron filtros por campo faltante, fuente, severidad, estado y tipo de registro.
  - Se integró la comparación lado a lado de valores vigentes contra valores importados aplicando reglas de precedencia.
  - Se permitió la toma de decisiones autorizadas con registro de justificación y trazabilidad completa hasta archivo, versión, hoja y fila (`importaciones-depuracion.test.ts`).

### 8. Semana 7 — Documentos, alertas y notificaciones (8.1 y 8.2)

- **8.1 Trabajos y descargas (`/inventarios/trabajos`):**
  - Se desarrolló la cola personal de exportaciones e importaciones asíncronas con estados `Pendiente`, `Procesando`, `Completado` y `Fallido`.
  - Se habilitó el reintento de tareas autorizadas y la descarga segura de archivos generados con sus metadatos.
- **8.2 Alertas y notificaciones (`/inventarios/alertas`):**
  - Se estructuró la separación de condiciones accionables frente a eventos informativos.
  - Se implementó el centro de avisos con contador, filtros por ámbito (aulas autorizadas vs. global) y marcado de lectura sin borrado de eventos históricos.
  - Se vincularon los avisos directamente al contexto operativo del activo, movimiento, insumo o importación correspondiente.

### 9. Semanas 8 y 9 — Integración real, accesibilidad y calidad

- Se verificó la consistencia transversal de filtros y estados de navegación al regresar desde vistas de detalle.
- Se implementó la validación estricta de accesibilidad WCAG 2.1 AA: foco visible, compatibilidad con lectores de pantalla, mensajes claros de error/éxito, modo oscuro persistente y respeto por `prefers-reduced-motion`.
- Se validaron operaciones críticas con confirmaciones explícitas para impedir dobles envíos y prevenir pérdidas de datos.
- Se consolidó la suite de integración transversal de flujos completos en Vitest (`flujos-completos.test.ts`), cubriendo ciclo de vida del activo, control de ámbito de seguridad, importaciones y operaciones de bodega.

### 10. Semana 10 — Piloto, estabilización y experiencia operativa

- Se implementó el módulo de piloto y estabilización (`/inventarios/piloto`), clasificando hallazgos de usabilidad, defectos funcionales y consistencia documental.
- Se refinó la experiencia de usuario eliminando componentes redundantes en la gestión de traslados físicos y unificando el acceso al detalle de movimientos en la bandeja de resolución técnica.
- Se verificó la respuesta rápida y la retroalimentación visual en todas las operaciones del aplicativo.

## Rutas disponibles y verificadas

- `/inventarios`
- `/inventarios/activos`
- `/inventarios/activos/[id]`
- `/inventarios/nuevo`
- `/inventarios/ubicaciones`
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

## Estado de integración

La totalidad de los ítems del plan `01-plan-frontend-integracion-visual.md` (secciones **0 a 10**) se encuentran implementados y verificados (`[x]`). El frontend interactúa mediante contratos tipados y adaptadores de gateway preparados para alternar entre simulación local y endpoints reales de Cosmos sin realizar accesos directos a base de datos ni modificaciones sobre el backend.

## Verificación realizada

- Suite de pruebas unitarias y de integración (`vitest run`): **7 archivos de prueba, 25 tests aprobados (100 % pass)**.
- Linter (`eslint .`): **0 errores y 0 advertencias**.
- Compilación de producción de Next.js (`next build` con Turbopack): **18 rutas generadas exitosamente** sin fallos de TypeScript ni de empaquetado.

## Pendientes

- Conectar la persistencia real una vez Plataforma y Núcleo desplieguen los servicios correspondientes en el entorno de pruebas.
- Realizar la sesión de validación final con los usuarios y docentes de las aulas piloto seleccionadas en Cosmos.
