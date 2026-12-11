# Informe 2 — Frontend Gestión de Inventarios

**Responsable:** Felipe Prado  
**Jornada:** 06:00 a. m. – 10:00 a. m.  03/11/2026   

## Objetivo de la jornada

Consolidar, verificar y completar al 100 % los requerimientos de las secciones **0 a 4.3** del Plan de implementación `01-plan-frontend-integracion-visual.md` (Reglas del frente, Dependencias previas, Semana 1, Semana 2 y Semana 3 completa: Inventarios oficiales, LAI y Hojas de vida y mantenimiento). No se realizaron cambios al código del backend.

## Actividades realizadas

### 0. Reglas del frente y 1. Dependencias contractuales

- Se verificó y consolidó la organización modular en `src/features/inventarios` separada en `api`, `components`, `hooks`, `types` y `utils`.
- Se formalizaron los contratos tipados de sesión Cosmos, usuario actual, permisos y ámbitos por aula (`cosmosSession.ts`), así como la convención de respuesta, paginación, filtros serializados y manejo de errores (`protocolo.ts`, `inventariosApi.ts`).
- Se definieron los catálogos de estados (`estados.ts`), entidades mínimas (`Elemento`, `Ubicacion`, `ProfesorResponsable`, `UsuarioCosmos`, `Insumo` en `contratos.ts`), cargas y trabajos asíncronos (`trabajos.ts`) y eventos/acciones de alertas y notificaciones (`alertas.ts`).
- Se garantizó la regla de mostrar `Información no disponible` dentro del aplicativo cuando faltan datos y representarlos vacíos en las exportaciones oficiales sin bloquear la operación.

### 2. Semana 1 — Integración del aplicativo en Cosmos y cliente de API

- Se integró el selector de aplicativos según permisos (`InventoryApplicationSelector.tsx`), la navegación lateral persistente (`PersistentInventoryNav.tsx`), el perfil y cierre de sesión comunes (`CosmosProfile.tsx`, `CosmosSignOut.tsx`, `CosmosSessionBridge.tsx`).
- Se configuró el cliente HTTP común con propagación de `x-correlation-id`, cabeceras de sesión y ámbitos de Cosmos (`Authorization`, `x-cosmos-user-id`, `x-cosmos-aulas`), manejo de errores `401`, `403`, `409` y validación, carga multipart (`FormData`), descarga de archivos binarios (`Blob`) y adaptadores equivalentes para API real y mocks (`InventariosGateway`).

### 3. Semana 2 — Inicio, inventario general y detalle del elemento

- **3.1 Pantallas:**
  - Tablero principal con indicadores accionables: elementos activos, datos pendientes, conflictos de placa, traspasos pendientes, movimientos en tránsito, novedades, fotografías faltantes y stock bajo.
  - Inventario global paginado con búsqueda combinable (por placa, nombre, aula, ubicación física y responsable) y vistas por aula, ubicación y profesor sin duplicar registros visualmente.
  - Detalle dinámico por ruta (`/inventarios/activos/[id]`) mostrando el identificador interno solo dentro del aplicativo, junto con el formulario de alta y edición donde únicamente nombre y ubicación son obligatorios y la placa es opcional.
- **3.2 Interacciones:**
  - Detección y aviso explícito de placa duplicada o en conflicto tanto en el detalle como al registrar o editar un elemento, marcando el pendiente de validación sin reemplazar silenciosamente la información previa.
  - Representación por separado de los estados administrativo, operativo, obsolescencia, ubicación y responsabilidad.
  - Registro de observaciones y carga de evidencias condicionados por el permiso `documentar` de Cosmos, sección de campos pendientes de depuración con su fuente y línea de tiempo del historial del activo.
- **3.3 Pruebas:**
  - Pruebas automatizadas en Vitest para inventario vacío, paginado, filtros combinados, búsqueda por ubicación física, elementos sin placa/profesor con datos incompletos, preservación de conflictos de placa sin sobrescritura, restricciones por ámbito de aula e historial (`mockInventariosApi.test.ts`, `representacion.test.ts`, `cosmosSession.test.ts`).

### 4. Semana 3 — Inventarios de profesores, LAI y hojas de vida (4.1, 4.2 y 4.3)

- **4.1 Inventarios oficiales:**
  - Listado de profesores responsables independientes de usuarios Cosmos y consulta agrupada por versión cargada.
  - Carga de nuevas instantáneas como borrador sin permitir la edición directa de filas oficiales desde la interfaz.
  - Tabla de conciliación con placa, descripción literal, fuente, versión y resultado, junto con selector interactivo de vistas por estado de responsabilidad (`Confirmada`, `Pendiente`, `Inconsistente` y `Sin funcionario`).
  - Visualización y comparación de conflictos de una misma placa presente en múltiples inventarios sin elegir una fuente automáticamente.
- **4.2 Lista de Activos por Aula (LAI):**
  - Selector de aula y fecha de corte con previsualización detallada de todos los elementos físicamente ubicados en el aula.
  - Diferenciación explícita en la tabla de previsualización entre la **descripción operativa (uso interno)** y la **descripción oficial que irá al LAI (exportación)**.
  - Señalización de datos pendientes sin bloquear la exportación (dejando vacíos los campos faltantes en el archivo oficial).
  - Generación individual por aula y generación masiva de aulas autorizadas con panel de seguimiento del trabajo asíncrono y enlace a la cola de trabajos.
- **4.3 Hojas de vida y mantenimiento:**
  - Visualización de elegibilidad calculada y causas explícitas de no elegibilidad, permitiendo seleccionar uno, varios o todos los elementos elegibles de un aula.
  - Gestión de fotografías por **grupo de elementos similares** (`FotografiaGrupo`), compartiendo una única referencia sin duplicar binarios, permitiendo crear grupos y cargar/reemplazar su fotografía según permiso, y señalando su ausencia como pendiente no bloqueante (espacio vacío al exportar).
  - Expediente técnico completo por elemento (`ExpedienteHojaVida`) con datos técnicos, soportes/evidencias vinculadas, tabla e inserción de mantenimientos con transición explícita de estado operativo e historial integral del activo.
  - Generación y descarga de hojas de vida (individual y por selección) conectada al servicio de descarga sin alterar la historia del elemento.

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

Todos los puntos comprendidos entre la sección **0** y la sección **4.3** del plan `01-plan-frontend-integracion-visual.md` se encuentran implementados y marcados como completados (`[x]`). El frontend consume los servicios tipados mediante `inventariosApi` / `mockInventariosApi` respetando permisos y ámbitos de Cosmos, sin acceder a la base de datos ni modificar el backend.

## Verificación realizada

- Suite de pruebas unitarias (`npm test -- --run`) ejecutada con éxito: **3 archivos de prueba, 9 tests aprobados**.
- Linter (`npm run lint`) ejecutado sin errores ni advertencias.
- Compilación de producción (`npm run build`) completada exitosamente con **18 rutas generadas**.

## Pendientes

- Continuar con los ítems restantes a partir de la **Sección 5 (Semana 4 — Movimientos internos, traspasos y bajas)** del plan de implementación de frontend.
- Conectar los endpoints pendientes de generación documental real cuando Plataforma publique las plantillas institucionales.
