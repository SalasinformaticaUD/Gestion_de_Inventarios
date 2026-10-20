# Plan de implementación - Frontend e integración visual

Fecha base: 20/10/2026

Este plan corresponde al frente de Frontend e integración visual definido para 2 personas. Su responsabilidad es incorporar Gestión de Inventarios al frontend general de Cosmos, manteniendo la navegación, autenticación, permisos y lenguaje visual existentes. Cubre pantallas, formularios, tablas, cargas, descargas, alertas, estados de proceso y conexión progresiva con la API.

El frontend se construirá con Next.js, React y TypeScript, siguiendo la organización existente por `src/app`, `src/features`, `src/components`, `src/services`, `src/config` y `src/types`. No accederá directamente a PostgreSQL ni implementará reglas de negocio que correspondan al backend.

---

## 0. Reglas del frente

- [ ] Reutilizar el shell, navegación, sesión y componentes comunes de Cosmos.
- [ ] Crear el dominio de Inventarios dentro del frontend existente; no crear una interfaz paralela sin necesidad.
- [ ] Organizar cada módulo en `api`, `components`, `hooks`, `types` y `utils` cuando aplique.
- [ ] Consumir la API de Inventarios mediante servicios tipados; ningún componente consulta la base de datos.
- [ ] Usar datos simulados únicamente detrás del mismo contrato que tendrá la API real.
- [ ] No decidir responsabilidad, elegibilidad, precedencia, saldos o alertas en componentes visuales; mostrar el resultado del backend.
- [ ] Ocultar o deshabilitar acciones según permisos, pero asumir que el backend siempre vuelve a autorizar.
- [ ] Mostrar `Información no disponible` dentro del aplicativo y dejar que la exportación oficial represente el campo vacío.
- [ ] Diseñar estados de carga, vacío, error, conflicto, permiso insuficiente y proceso asíncrono.
- [ ] Cerrar cada fase con `npm run lint`, `npm run build` y pruebas disponibles del frontend.

---

## 1. Dependencias previas con los demás frentes

Antes de conectar datos reales, los otros frentes deben publicar:

- [ ] Contrato de sesión Cosmos, usuario actual, permisos y ámbitos por aula.
- [ ] Convención de respuesta, paginación, filtros y errores.
- [ ] Catálogo de estados de elemento, ubicación, responsabilidad, movimiento, traspaso, baja, importación y bodega.
- [ ] Contrato mínimo de `Elemento`, `Ubicacion`, `ProfesorResponsable`, `UsuarioCosmos` e `Insumo`.
- [ ] Convención para cargar archivos, consultar trabajos y descargar resultados.
- [ ] Eventos y acciones disponibles para alertas y notificaciones.

Mientras esas piezas se estabilizan, el frente puede avanzar con tipos compartidos y mocks contractuales versionados.

---

## 2. Semana 1 - Integración del aplicativo en Cosmos

Objetivo: incorporar Inventarios al frontend común sin alterar los módulos existentes.

### 2.1 Navegación y estructura

- [ ] Agregar Gestión de Inventarios al selector de aplicativos según permiso.
- [ ] Crear el grupo de rutas de Inventarios dentro de `src/app`.
- [ ] Crear `src/features/inventarios` y separar submódulos funcionales.
- [ ] Agregar opciones de navegación para inicio, activos, inventarios de profesores, documentos, movimientos, bodega, importaciones y alertas.
- [ ] Mantener encabezado, barra lateral, sesión y cierre de sesión comunes.

### 2.2 Cliente de API

- [ ] Configurar la URL de la API de Inventarios por entorno.
- [ ] Reutilizar el token y contexto de sesión Cosmos.
- [ ] Crear cliente HTTP común con correlación, manejo de 401, 403, 409 y errores de validación.
- [ ] Definir paginación, filtros serializados, carga multipart y descarga de archivos.
- [ ] Crear adaptadores de mock y API real con las mismas interfaces.

### 2.3 Criterio de cierre

Un usuario habilitado puede entrar al aplicativo desde Cosmos, conservar su sesión y navegar por rutas protegidas aunque las vistas funcionales todavía usen datos simulados.

---

## 3. Semana 2 - Inicio, inventario general y detalle del elemento

Objetivo: ofrecer la consulta operativa principal del inventario.

### 3.1 Pantallas

- [ ] Construir tablero con indicadores accionables: datos pendientes, conflictos de placa, traspasos pendientes, movimientos en tránsito, novedades, fotografías faltantes y stock bajo.
- [ ] Construir inventario global paginado con búsqueda y filtros combinables.
- [ ] Ofrecer vistas por aula, ubicación y profesor sin duplicar registros visualmente.
- [ ] Construir detalle del elemento con identidad, ubicación, responsable, estados, atributos, observaciones, evidencias e historial.
- [ ] Construir alta y edición con nombre y ubicación obligatorios, placa opcional y secciones no bloqueantes para datos incompletos.
- [ ] Mostrar el identificador interno solo dentro del aplicativo.

### 3.2 Interacciones

- [ ] Avisar placa duplicada o conflicto sin reemplazar silenciosamente información.
- [ ] Representar por separado estado administrativo, operativo, obsolescencia, ubicación y responsabilidad.
- [ ] Permitir agregar observaciones y adjuntar evidencias según permiso.
- [ ] Mostrar línea de tiempo de ubicación, responsabilidad, verificaciones y documentos.
- [ ] Mostrar qué campos necesitan depuración y su fuente.

### 3.3 Pruebas

- [ ] Probar inventario vacío, paginado y con filtros combinados.
- [ ] Probar elemento sin placa, sin profesor y con datos incompletos.
- [ ] Probar restricciones visuales por ámbito de aula.
- [ ] Probar representación de conflictos e historial.

Criterio de cierre: el usuario puede localizar un elemento, comprender su estado actual y saber qué información falta sin que ello impida operar.

---

## 4. Semana 3 - Inventarios de profesores, LAI y hojas de vida

Objetivo: mostrar la relación entre fuentes oficiales, inventario físico y documentos.

### 4.1 Inventarios oficiales

- [ ] Crear listado de profesores responsables, independientes de usuarios Cosmos.
- [ ] Mostrar inventarios agrupados por profesor y sus versiones cargadas.
- [ ] Permitir cargar una nueva instantánea, sin editar filas oficiales desde la interfaz.
- [ ] Mostrar placa, descripción literal, fuente, versión y resultado de conciliación.
- [ ] Crear vistas de responsabilidad confirmada, pendiente, inconsistente y sin funcionario.
- [ ] Mostrar conflictos de una placa encontrada en múltiples inventarios sin seleccionar una fuente automáticamente.

### 4.2 LAI

- [ ] Crear selector de aula y fecha de corte.
- [ ] Mostrar previsualización de todos los elementos físicamente ubicados en el aula.
- [ ] Diferenciar la descripción operativa de la descripción oficial que irá al LAI.
- [ ] Mostrar datos pendientes sin bloquear la exportación.
- [ ] Permitir generación individual o masiva y seguimiento del trabajo.

### 4.3 Hojas de vida y mantenimiento

- [ ] Mostrar elegibilidad calculada y razones de no elegibilidad.
- [ ] Permitir seleccionar uno, varios o todos los elegibles de un aula.
- [ ] Gestionar fotografía del grupo de elementos similares y señalar su ausencia.
- [ ] Mostrar datos técnicos, mantenimientos, evidencias e historial del elemento.
- [ ] Permitir generar y descargar hojas de vida sin alterar su historia.

Criterio de cierre: el usuario puede comprender de dónde sale la descripción del LAI, identificar elementos elegibles y solicitar documentos con una previsualización coherente.

---

## 5. Semana 4 - Movimientos internos, traspasos y bajas

Objetivo: implementar visualmente los tres flujos sin confundir cambio físico, cambio de responsable y salida definitiva.

### 5.1 Movimientos internos

- [ ] Crear movimiento seleccionando destino y elementos de una o varias ubicaciones de origen autorizadas.
- [ ] Mostrar el origen individual de cada elemento.
- [ ] Crear bandeja del encargado de destino.
- [ ] Permitir confirmar cada elemento o marcarlo con novedad y observación obligatoria.
- [ ] Mostrar confirmados, en tránsito y con novedad dentro del mismo movimiento.
- [ ] Crear bandeja de resolución para el encargado de origen y administrador.
- [ ] No mostrar vencimiento automático.

### 5.2 Traspasos de responsabilidad

- [ ] Crear traspaso entre profesor que entrega y profesor que recibe.
- [ ] Permitir seleccionar elementos de varias ubicaciones sin cambiar su ubicación.
- [ ] Generar y descargar el Word institucional para firma.
- [ ] Mostrar responsable actual y cambio propuesto mientras esté pendiente.
- [ ] Permitir cargar el documento firmado y mostrar el resultado de la aplicación atómica.
- [ ] Evitar cualquier interfaz que sugiera aplicación parcial.

### 5.3 Bajas

- [ ] Crear solicitud o registro de baja con elementos y datos disponibles.
- [ ] Generar el formato institucional.
- [ ] Adjuntar evidencia y solicitar confirmación autorizada antes de aplicar.
- [ ] Separar inventario activo e histórico sin perder acceso a documentos.

Criterio de cierre: cada flujo comunica claramente qué atributo cambia, quién debe actuar y cuál es el estado de cada elemento.

---

## 6. Semana 5 - Bodega de insumos

Objetivo: digitalizar existencias, aperturas, reabastecimientos, entregas y alertas sin introducir categorías nuevas.

### 6.1 Inventario y saldos

- [ ] Construir catálogo con categoría existente, producto o marca, presentación, factor, presentaciones cerradas, unidades sueltas y total normalizado.
- [ ] Mostrar porcentaje sobre el inventario inicial vigente y nivel Disponible, Bajo, Crítico o Agotado.
- [ ] Mostrar alerta consolidada por categoría y detalle por variante.
- [ ] Crear historial o kardex con saldo resultante.

### 6.2 Operaciones

- [ ] Crear reabastecimiento mostrando el nuevo inventario inicial resultante.
- [ ] Crear apertura de caja o presentación y explicar la conversión a unidades sueltas.
- [ ] Crear ajuste con motivo obligatorio y comparación de saldo anterior/nuevo.
- [ ] Crear entrega con cantidad solicitada, entregada y validación de saldo.
- [ ] Permitir receptor Cosmos o persona externa.
- [ ] Registrar entrega completa o con novedad y observación.

### 6.3 Pruebas

- [ ] Probar presentación `10 x 50 unidades` y apertura parcial.
- [ ] Probar entrega desde unidades sueltas y bloqueo de saldo negativo.
- [ ] Probar reabastecimiento y reinicio de la base porcentual.
- [ ] Probar que una marca agotada no produzca solicitud global si la categoría conserva existencias suficientes.

Criterio de cierre: el usuario comprende el saldo real en sus dos formas de almacenamiento y puede registrar una entrega completa sin cálculo manual.

---

## 7. Semana 6 - Importaciones y depuración de datos

Objetivo: permitir migrar los archivos actuales con revisión humana y sin recaptura total.

### 7.1 Asistente de importación

- [ ] Seleccionar o detectar tipo de fuente.
- [ ] Cargar archivo y mostrar validaciones de tipo, tamaño y duplicidad.
- [ ] Mostrar progreso de extracción.
- [ ] Previsualizar hojas, columnas, filas y archivo original.
- [ ] Clasificar filas como Lista, Incompleta, Duplicada, En conflicto o No reconocida.
- [ ] Permitir confirmar individualmente, por selección o por lote.
- [ ] Mostrar candidatos de coincidencia aproximada sin confirmarlos automáticamente.

### 7.2 Bandeja de depuración

- [ ] Filtrar por campo faltante, fuente, severidad, estado y tipo de registro.
- [ ] Comparar valor vigente, valor importado, fuente y regla de precedencia.
- [ ] Permitir decisiones autorizadas y conservar la explicación.
- [ ] Mostrar trazabilidad hasta archivo, versión, hoja y fila.

Criterio de cierre: una persona puede importar un archivo con filas válidas e inválidas, consolidar solo las seleccionadas y entender qué quedó pendiente.

---

## 8. Semana 7 - Documentos, alertas y notificaciones

Objetivo: completar los componentes transversales visibles para el usuario.

### 8.1 Trabajos y descargas

- [ ] Mostrar cola personal de importaciones y exportaciones.
- [ ] Representar estados Pendiente, Procesando, Completado y Fallido con detalle recuperable.
- [ ] Permitir reintento cuando el backend lo autorice.
- [ ] Descargar resultado y consultar metadatos de la generación.

### 8.2 Alertas y notificaciones

- [ ] Separar condiciones accionables de eventos informativos.
- [ ] Crear contador, bandeja, filtros y marcado como leído.
- [ ] Enlazar cada aviso al elemento, movimiento, documento, importación o insumo correspondiente.
- [ ] Mostrar avisos individuales por ámbito y avisos globales cuando corresponda.
- [ ] No borrar el evento al marcarlo como leído.

Criterio de cierre: el usuario puede saber qué requiere acción, qué ocurrió y cómo llegar al contexto exacto.

---

## 9. Semanas 8 y 9 - Integración real, accesibilidad y calidad

- [ ] Sustituir todos los mocks funcionales por servicios reales o dejar explícito lo que aún no está integrado.
- [ ] Ejecutar pruebas de los flujos completos con los otros frentes.
- [ ] Mantener filtros y estado de navegación al volver desde un detalle.
- [ ] Verificar teclado, foco, etiquetas, mensajes y contraste con objetivo WCAG 2.1 AA.
- [ ] Probar Chrome, Edge y Firefox institucionales.
- [ ] Probar tablas extensas, nombres largos, archivos grandes y conexiones lentas.
- [ ] Evitar dobles envíos y mostrar confirmación en operaciones críticas.
- [ ] Verificar que no se filtran datos o acciones fuera del ámbito del usuario.

Criterio de cierre: los flujos prioritarios funcionan con API real, permisos reales y estados de error comprensibles.

---

## 10. Semana 10 - Piloto y estabilización

- [ ] Acompañar una prueba con usuarios y aulas seleccionadas.
- [ ] Registrar problemas de usabilidad separados de defectos funcionales.
- [ ] Corregir bloqueos de operación y errores de representación documental.
- [ ] Confirmar que todos los enlaces, descargas y notificaciones llegan al contexto correcto.
- [ ] Actualizar guía breve de uso del aplicativo.
- [ ] Ejecutar `npm run lint` y `npm run build` sobre la versión candidata.

---

## 11. Distribución interna de las 2 personas

### Persona A - Activos y documentos

- [ ] Navegación del aplicativo, tablero e inventario general.
- [ ] Detalle, alta, edición, observaciones e historial.
- [ ] Inventarios de profesores, LAI, hojas de vida y mantenimiento.
- [ ] Importaciones y depuración en coordinación con Plataforma.

### Persona B - Operaciones y bodega

- [ ] Movimientos internos, traspasos y bajas.
- [ ] Bodega, aperturas, reabastecimientos, entregas y kardex.
- [ ] Alertas, notificaciones y seguimiento de trabajos.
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

