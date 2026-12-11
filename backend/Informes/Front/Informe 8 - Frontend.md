# Informe 8 — Frontend Gestión de Inventarios

**Responsable:** Felipe Prado  
**Jornada:** 10:00 a. m. – 02:00 p. m. 13/11/2026  

## Objetivo de la jornada

Resolver el arranque del entorno de desarrollo del frontend en su subdirectorio correcto y realizar una revisión integral de proporciones, márgenes, distribución de controles y comportamiento responsivo en vista móvil y tablet en todas las secciones operativas de **Gestión de Inventarios**, manteniendo intactos el shell de Cosmos, el modo oscuro, los permisos y las reglas de negocio definidas por el backend.

## Actividades realizadas

### 1. Verificación de arranque del entorno frontend

- Se identificó que los comandos `npm` deben ejecutarse dentro de `Gestion_de_Inventarios/frontend` (donde reside el `package.json` de Next.js 16) y no en la raíz del espacio de trabajo, resolviendo el error `ENOENT` al iniciar el aplicativo.
- Se verificó el funcionamiento del servidor local de desarrollo en el puerto `3001` para realizar inspecciones directas en navegador antes y después de cada bloque de ajustes.

### 2. Navegación lateral móvil, sesión y barra superior (`topbar`)

- Se ajustó `src/components/MobileSidebarClose.tsx` para que el menú lateral móvil inicie **cerrado** por defecto (`isMobilePanelOpen = false`) al cargar en pantallas pequeñas, evitando que cubra la vista principal al entrar al módulo.
- Se añadió fondo atenuado interactivo (`.mobile-nav-backdrop`), cierre automático al navegar entre rutas (`pathname`), cierre al pulsar enlaces dentro de la navegación o del selector de aplicativo y soporte para la tecla `Escape`.
- En `src/app/globals.css` (`@media (max-width: 900px)`), se restableció la visibilidad de las acciones **Cambiar aplicativo** (`.application-selector`) y **Salir** (`.cosmos-sign-out`) dentro del panel lateral abierto, con altura `100dvh`, desplazamiento interno vertical y espacio libre para `.brand:before`.
- Se eliminó el subrayado azul en el ícono de notificaciones (`.bell`) y se unificaron dimensiones y alineación de los botones de la barra superior (`.menu`, `.theme-switch`, `.bell`, `.profile`) en pantallas estrechas (`<= 560px`).

### 3. Contención de grillas y eliminación de desbordamiento horizontal

- Durante la inspección inicial a `375×812` se detectó desbordamiento horizontal (`scrollWidth > innerWidth`) en secciones con tablas amplias debido a contenedores `display: grid` sin restricción mínima (`minmax(0, 1fr)` / `min-width: 0`).
- Se aplicaron restricciones transversales en `src/app/globals.css` y en `src/features/inventarios/components/ImportacionBodega.module.css`:
  - `overflow-x: clip` en `html, body` (conservando el comportamiento `position: sticky` de `.topbar`).
  - `grid-template-columns: minmax(0, 1fr)` en `.shell` (`<= 900px`) y en los contenedores de página (`.bodega-page`, `.responsables-page`, `.locations-page`, `.imports-page`, `.inventory-page`, `.audit-page`, `.documents-page`, `.alerts-page` y `.root` en `ImportacionBodega.module.css`), junto con `min-width: 0` en los hijos directos de grilla.
  - Con ello, las tablas amplias en **Ubicaciones**, **Responsables oficiales**, **Bodega**, **Importaciones**, **Inventario general**, **Auditoría** y **LAI y hojas de vida** desplazan horizontalmente de manera interna dentro de `.table-wrap` sin ensanchar tarjetas ni página.

### 4. Distribución de formularios, modales, pestañas y acciones en móvil

- **`OperacionesApp.tsx` (Movimientos internos y Traspasos y bajas):**
  - Se reemplazaron estilos inline de dos columnas y contenedores flex rígidos en las subsecciones de **Entrega**, **Recibe**, **Bienes**, filtros de resolución, filas de novedad, adjuntos de soporte, encabezados divididos y modales (`.modal-card`) por clases responsivas reutilizables (`.compact-form-grid`, `.action-row`, `.resolution-filters`, `.section-split-header`, `.attached-file-row`).
  - En resolución móvil los formularios pasan de forma uniforme a una sola columna sin comprimir campos de entrada, los modales se ajustan al ancho útil con desplazamiento vertical propio y se acotó el ancho del resumen colapsado (`min(340px, 100%)`).
- **`ProcesosApp.tsx`:**
  - Se ajustó `.detail-grid` en el modal de candidatos y la grilla de **Depuración** para apilarse en una columna en móvil mediante `.compact-form-grid`, `.section-split-header` y `.action-row`, normalizando además la acción de advertencia con `.mini.warning`.
- **Envoltura y proporción de botones, listas y paginación:**
  - Se incorporaron clases de ajuste responsivo (`.action-row`, `.table-actions`, `.inline-pagination`, `.delivery-item`, `.expediente-pagination-bar`, `.maintenance-actions-cell`) en `InventarioReal.tsx`, `BodegaReal.tsx`, `FotografiasReales.tsx`, `GeneracionHojaVidaPanel.tsx`, `ImportacionProfesores.tsx`, `ConciliacionReal.tsx`, `GeneracionesIndividualesPanel.tsx`, `MantenimientoAcciones.tsx`, `AlertasNotificacionesReales.tsx` y `ResponsablesReales.tsx`.

### 5. Ajustes transversales de estilo, tarjetas y tema claro/oscuro

- Se incorporaron en `:root` las variables de tema claro faltantes (`--surface-sunken`, `--surface-subtle`, `--accent-blue-subtle`, `--accent-green-subtle`, `--accent-amber`) equivalentes a las existentes en `html[data-theme="dark"]`.
- Se corrigió `.alerts-card .alert-item` en `src/app/globals.css` para que el contenido de alertas que no incluyen `.alert-mark` ocupe el ancho completo de tarjeta en lugar de quedar restringido a la primera columna de `27px`.
- Se restableció el tamaño natural de controles `checkbox` y `radio` fuera de tablas, se habilitó desplazamiento horizontal limpio en `.tabs` y `.scope-tabs`, se corrigió el salto de línea en bloques `<dl>` de detalle de elemento y se calibraron márgenes y rellenos para `<= 900px`, `<= 560px` y `<= 380px`.

## Estado de integración

Todos los cambios aplicados corresponden exclusivamente a estilos y estructura visual del frontend en `Gestion_de_Inventarios/frontend`. El aplicativo conserva intactos el shell de Cosmos, el puente de sesión, los permisos por rol/ámbito, las validaciones de negocio y los contratos de consumo hacia el backend.

## Verificación realizada

- **Verificación de tipos (`npx tsc --noEmit`):** completada sin errores (código de salida `0`).
- **Análisis estático (`npm run lint` / `eslint .`):** completado sin errores (código de salida `0`).
- **Pruebas automatizadas (`npm test` / `vitest run`):** `22` archivos de prueba y `221` pruebas aprobadas (`22 passed`, `221 passed`).
- **Auditoría en navegador sobre `http://localhost:3001`:**
  - Recorrido completo en viewport **`375×812`** sobre las 14 rutas canónicas: `/inventarios`, `/inventarios/activos` (y detalle `/inventarios/activos/ACT-001`), `/inventarios/nuevo`, `/inventarios/ubicaciones`, `/inventarios/responsables`, `/inventarios/movimientos` (acordeón de detalle y modal *Resolver novedad*), `/inventarios/traspasos-bajas`, `/inventarios/bodega`, `/inventarios/bodega/importacion`, `/inventarios/documentos`, `/inventarios/importaciones`, `/inventarios/alertas`, `/inventarios/auditoria` y `/inventarios/trabajos`.
  - Pruebas puntuales adicionales en móvil estrecho (**`360×780`**) y tablet (**`768×1024`**), así como alternancia entre modo claro y modo oscuro en **Traspasos y bajas**, confirmando ausencia de desbordamiento horizontal, formularios sin campos comprimidos, barra superior alineada y apertura/cierre correcto del cajón de navegación móvil.
  - *Nota:* No se ejecutó `npm run build` sobre `.next` durante la sesión para evitar interferir con el servidor `next dev` que permanecía activo en el puerto `3001`.

## Pendientes

- Ejecutar `npm run build` en `Gestion_de_Inventarios/frontend` con el servidor de desarrollo detenido para dejar registrada la compilación de producción final con estos ajustes.
- Validar manualmente los últimos ajustes en dispositivos móviles físicos (Android/iOS) y navegadores institucionales conectados a los servicios desplegados de backend y Cosmos.
