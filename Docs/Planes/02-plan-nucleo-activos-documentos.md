# Plan de implementación backend - Núcleo de activos y documentos

Fecha base: 20/10/2026

Este plan corresponde al frente de Núcleo de activos y documentos definido para 3 personas. Cubre el inventario general, ubicaciones, estados, observaciones, evidencias, verificaciones, profesores responsables, inventarios oficiales, conciliación por placa, LAI, hojas de vida y mantenimiento.

Este frente es dueño del contrato común de `Elemento`. Movimientos, traspasos, bajas, importaciones, documentos y frontend dependen de que dicho contrato sea estable, pero no deben acceder directamente a sus tablas.

---

## 0. Reglas del frente

- [ ] Implementar flujos funcionales completos, no capas o archivos aislados.
- [ ] Mantener separados propietario institucional, profesor responsable, encargado Cosmos y ubicación física.
- [ ] Exigir nombre y ubicación en alta manual; permitir placa ausente.
- [ ] Asignar identificador interno único y no enviarlo a formatos oficiales.
- [ ] Impedir placa repetida entre elementos vigentes sin borrar contradicciones históricas.
- [ ] No bloquear operaciones por atributos opcionales faltantes.
- [ ] No editar filas de inventarios oficiales importados.
- [ ] No copiar la descripción operativa al LAI si existe una descripción oficial aplicable.
- [ ] Mantener historia de ubicación, responsabilidad, estados, observaciones y mantenimiento.
- [ ] Exponer servicios internos para otros módulos; no permitir acceso directo a tablas del núcleo.
- [ ] Cerrar cada fase con pruebas unitarias, e2e, compilación TypeScript y actualización de contratos.

---

## 1. Dependencias previas con Plataforma e integración

Plataforma debe entregar o acordar:

- [ ] `PrismaModule` y `PrismaService` compartidos.
- [ ] Autenticación Cosmos, usuario actual y guards de permisos/ámbito.
- [ ] Formato común de errores, paginación y filtros.
- [ ] Servicio de almacenamiento para evidencias y fotografías.
- [ ] Servicio de auditoría y correlación.
- [ ] Interfaz de trabajos de exportación y repositorio de documentos generados.

Mientras no estén listos, el frente puede desarrollar dominio, DTOs, servicios y pruebas con adaptadores mockeados.

---

## 2. Semana 1 - Modelo, estados y contratos compartidos

Objetivo: estabilizar la base que utilizarán todos los frentes.

### 2.1 Modelo mínimo

- [ ] Definir `Elemento`, `Ubicacion`, `AsignacionUbicacion`, `Observacion`, `Evidencia` y `Verificacion`.
- [ ] Definir `ProfesorResponsable`, `AsignacionResponsable`, `InventarioProfesor` y `FilaInventarioProfesor`.
- [ ] Definir `HojaVida`, `GrupoElementosSimilares` o mecanismo equivalente, `Fotografia` y `Mantenimiento`.
- [ ] Definir claves, índices, vigencia temporal y restricciones de integridad.
- [ ] Definir borrado lógico o vigencia donde la historia no pueda desaparecer.

### 2.2 Estados normalizados

- [ ] Administrativo: Vigente, Dado de baja.
- [ ] Operativo: Funcionando, Funcionando con novedad, Dañado, En mantenimiento, No verificado, No reparable.
- [ ] Obsolescencia: No determinada, No obsoleto, Obsoleto funcional, Obsoleto tecnológico, Obsoleto funcional y tecnológico.
- [ ] Ubicación: En ubicación, En tránsito, Con novedad de traslado.
- [ ] Responsabilidad: Confirmado, Pendiente, Inconsistencia, Sin funcionario.
- [ ] Documentar transiciones permitidas y qué módulo puede producir cada una.

### 2.3 Contrato de lectura compartido

- [ ] Publicar resumen de elemento para selección en otros módulos.
- [ ] Publicar detalle con estado actual e identificadores relacionados.
- [ ] Publicar búsqueda por placa normalizada sin alterar el valor original.
- [ ] Publicar consulta por lista de identificadores para operaciones masivas.
- [ ] Publicar comandos internos para cambiar ubicación o responsabilidad con fuente, actor y transacción.

Criterio de cierre: movimientos, documentos, importaciones y frontend pueden desarrollar contra contratos estables sin conocer las tablas del núcleo.

---

## 3. Semana 2 - Inventario general, ubicaciones y verificaciones

Objetivo: reemplazar el manejo disperso por un inventario único y consultable.

### 3.1 Contratos propuestos

- [ ] `POST /elementos`
- [ ] `GET /elementos?buscar=&placa=&ubicacionId=&aulaId=&profesorId=&estado=`
- [ ] `GET /elementos/:id`
- [ ] `PATCH /elementos/:id`
- [ ] `GET /elementos/:id/historial`
- [ ] `POST /elementos/:id/observaciones`
- [ ] `POST /elementos/:id/evidencias`
- [ ] `POST /elementos/:id/verificaciones`
- [ ] `GET /ubicaciones`
- [ ] `POST /ubicaciones`
- [ ] `PATCH /ubicaciones/:id`

### 3.2 DTOs y validaciones

- [ ] `CreateElementoDto`: nombre y ubicacionId requeridos; placa y atributos técnicos opcionales.
- [ ] `UpdateElementoDto`: solo campos operativos editables.
- [ ] `CreateObservacionDto`: texto y vínculo opcional con proceso.
- [ ] `CreateVerificacionDto`: ubicación observada, estados, observación y evidencias.
- [ ] Normalizar placa para comparación y conservar valor original.
- [ ] Bloquear duplicado vigente con respuesta de conflicto legible.
- [ ] Rechazar `Pendiente de ubicación` en alta manual.

### 3.3 Servicio

- [ ] Crear elemento con identificador interno seguro.
- [ ] Implementar filtros paginados e índices necesarios.
- [ ] Obtener vistas por aula, ubicación y profesor desde el mismo registro.
- [ ] Registrar cambios históricos en vez de sobrescribir la única evidencia del pasado.
- [ ] Integrar observaciones, evidencias y auditoría.
- [ ] Permitir verificación física y actualizar datos actuales mediante una regla explícita de precedencia.

### 3.4 Pruebas

- [ ] Alta con placa y sin placa.
- [ ] Rechazo de placa duplicada vigente.
- [ ] Alta manual sin ubicación rechazada.
- [ ] Consulta con filtros combinados.
- [ ] Historial antes y después de verificación.
- [ ] Elemento incompleto continúa disponible para operaciones.

Criterio de cierre: el frontend puede administrar y consultar el inventario único, y otros módulos pueden seleccionar elementos de forma segura.

---

## 4. Semana 3 - Profesores e inventarios oficiales

Objetivo: representar las fuentes oficiales sin confundirlas con usuarios Cosmos ni permitir su alteración.

### 4.1 Contratos propuestos

- [ ] `GET /profesores-responsables`
- [ ] `POST /profesores-responsables`
- [ ] `PATCH /profesores-responsables/:id`
- [ ] `GET /profesores-responsables/:id/inventarios`
- [ ] `POST /inventarios-profesores` para registrar metadatos de una nueva instantánea.
- [ ] `GET /inventarios-profesores/:id`
- [ ] `GET /inventarios-profesores/:id/filas`
- [ ] `GET /inventarios-profesores/buscar-placa/:placa`

La extracción física del archivo la implementa Plataforma; este frente valida y consolida el contenido de negocio mediante un adaptador acordado.

### 4.2 Reglas

- [ ] El profesor puede existir sin cuenta Cosmos.
- [ ] Cada carga crea una instantánea inmutable y versionada.
- [ ] Se conserva archivo original, profesor, fecha de fuente, fecha de carga y autor.
- [ ] Las filas oficiales no tienen endpoint de edición.
- [ ] Solo las instantáneas vigentes participan en conciliación actual, sin eliminar versiones anteriores.
- [ ] La descripción literal conserva espacios, caracteres y texto de la fuente.

### 4.3 Pruebas

- [ ] Crear profesor sin usuario.
- [ ] Registrar dos versiones y consultar ambas.
- [ ] Verificar que no exista mutación de filas oficiales.
- [ ] Buscar placa con cero, una y múltiples coincidencias.

Criterio de cierre: el sistema puede responder en qué inventario oficial aparece una placa, a nombre de quién y con qué descripción literal.

---

## 5. Semana 4 - Conciliación de responsabilidad y depuración

Objetivo: determinar el estado de responsabilidad sin inventar decisiones.

### 5.1 Resultado de conciliación

- [ ] Una coincidencia vigente: responsabilidad Confirmada.
- [ ] Cero coincidencias: Pendiente y alerta.
- [ ] Varias coincidencias: Inconsistencia y alerta, sin escoger profesor.
- [ ] Elemento sin placa: Sin funcionario o asignación explícita justificada según su historia.
- [ ] Traspaso firmado posterior: prevalece sobre una instantánea oficial anterior y conserva explicación.

### 5.2 Contratos propuestos

- [ ] `POST /conciliacion/elementos/:id`
- [ ] `POST /conciliacion/inventarios/:inventarioId`
- [ ] `GET /conciliacion/pendientes`
- [ ] `GET /conciliacion/conflictos/:id`
- [ ] `POST /conciliacion/conflictos/:id/resolver`
- [ ] `GET /profesores-responsables/:id/elementos`

### 5.3 Implementación

- [ ] Crear servicio idempotente de conciliación.
- [ ] Registrar regla aplicada, fuentes candidatas, resultado, fecha y actor/proceso.
- [ ] Integrar precedencia temporal sin borrar contradicciones históricas.
- [ ] Exponer información suficiente para la bandeja de depuración.
- [ ] Emitir condiciones de alerta mediante la interfaz de Plataforma.

### 5.4 Pruebas

- [ ] Coincidencia única automática.
- [ ] Ausencia genera pendiente.
- [ ] Duplicidad genera inconsistencia.
- [ ] Traspaso firmado posterior prevalece.
- [ ] Reejecución no duplica asignaciones ni alertas.

Criterio de cierre: cada elemento consultado explica quién figura a cargo, con qué nivel de certeza y a partir de qué fuente.

---

## 6. Semana 5 - LAI por aula

Objetivo: construir el conjunto de datos exacto del LAI y entregarlo al motor documental.

### 6.1 Contratos propuestos

- [ ] `GET /lai/previsualizacion?aulaId=&fechaCorte=`
- [ ] `POST /lai/generaciones`
- [ ] `GET /lai/generaciones/:id`
- [ ] `GET /lai/generaciones/:id/descarga`

### 6.2 Reglas

- [ ] Incluir todos los elementos activos físicamente ubicados en el aula a la fecha de corte.
- [ ] Usar descripción literal del inventario oficial aplicable cuando la placa tenga fuente confirmada.
- [ ] Incluir elementos sin placa, pendientes o inconsistentes.
- [ ] Dejar vacío en la salida cualquier dato no disponible.
- [ ] No imprimir identificador interno.
- [ ] Detectar placas repetidas antes de producir el lote.
- [ ] Mostrar advertencias sin bloquear la generación salvo que el archivo resultante sea técnicamente inválido.

### 6.3 Implementación

- [ ] Crear un DTO documental independiente de entidades Prisma.
- [ ] Construir previsualización con fuente de cada campo y advertencias.
- [ ] Entregar el DTO al servicio de documentos de Plataforma.
- [ ] Registrar versión de plantilla, usuario, fecha de corte y elementos incluidos.
- [ ] Validar contenido del archivo generado y comparar con la plantilla real.

### 6.4 Pruebas

- [ ] Aula con elementos de distintos profesores.
- [ ] Elemento sin placa y elemento sin responsable.
- [ ] Descripción oficial distinta del nombre operativo.
- [ ] Elemento trasladado físicamente antes de la fecha de corte.
- [ ] Lote sin placas repetidas y campos faltantes vacíos.

Criterio de cierre: el LAI contiene exactamente el inventario físico del aula y queda listo para presentar sin edición manual.

---

## 7. Semana 6 - Hojas de vida, fotografías y mantenimiento

Objetivo: generar y mantener el expediente técnico de cada elemento elegible.

### 7.1 Elegibilidad

- [ ] Exigir placa.
- [ ] Exigir profesor responsable confirmado.
- [ ] Exigir que el elemento sea reparable.
- [ ] Devolver razones explícitas cuando no sea elegible.
- [ ] Tratar fotografía faltante como pendiente no bloqueante.

### 7.2 Contratos propuestos

- [ ] `GET /hojas-vida/elegibles?aulaId=`
- [ ] `GET /hojas-vida/elementos/:elementoId`
- [ ] `POST /hojas-vida/generaciones`
- [ ] `POST /grupos-similares`
- [ ] `POST /grupos-similares/:id/fotografia`
- [ ] `GET /elementos/:id/mantenimientos`
- [ ] `POST /elementos/:id/mantenimientos`
- [ ] `PATCH /mantenimientos/:id`

### 7.3 Reglas e implementación

- [ ] Vincular la hoja de vida al elemento, no al aula o profesor actuales.
- [ ] Usar ubicación y responsabilidad vigentes en cada nueva exportación.
- [ ] Compartir una fotografía mediante grupo de similares sin duplicar binarios.
- [ ] Registrar fecha, tipo, descripción, responsable, resultado y evidencia de mantenimiento.
- [ ] Actualizar estado operativo mediante transición explícita cuando un mantenimiento lo requiera.
- [ ] Generar archivos individuales o lote por aula mediante trabajos asíncronos.

### 7.4 Pruebas

- [ ] Elegible y cada causal de no elegibilidad.
- [ ] Fotografía compartida entre elementos similares.
- [ ] Generación permitida sin fotografía con espacio vacío.
- [ ] Historia permanece después de movimiento y traspaso.
- [ ] Exportación masiva contiene un archivo por elemento elegible.

Criterio de cierre: las hojas de vida pueden generarse por aula a partir del mismo inventario del LAI y mantienen el historial técnico por elemento.

---

## 8. Semanas 7 y 8 - Integración con movimientos, importaciones y documentos

- [ ] Permitir que Movimientos consulte y cambie ubicación mediante el servicio publicado.
- [ ] Permitir que Traspasos cambie responsabilidad de forma transaccional y registre su fuente.
- [ ] Permitir que Bajas cambie vigencia sin borrar historia.
- [ ] Validar registros consolidados por Importaciones antes de entrar al núcleo.
- [ ] Reconciliar nuevamente solo los elementos afectados por una nueva fuente.
- [ ] Probar LAI y hojas de vida con el motor documental y archivos reales.
- [ ] Integrar auditoría, alertas, permisos y almacenamiento definitivos.
- [ ] Publicar contratos listos para frontend y retirar mocks correspondientes.

Criterio de cierre: los demás frentes modifican el inventario únicamente mediante contratos del núcleo y la historia permanece coherente.

---

## 9. Semanas 9 y 10 - Migración piloto y estabilización

- [ ] Cargar muestras de LAI, inventarios de profesores, hojas de vida y mantenimientos.
- [ ] Medir consultas paginadas con volumen representativo.
- [ ] Revisar índices de placa, ubicación, responsable y estados.
- [ ] Comparar LAI y hojas de vida contra los modelos institucionales.
- [ ] Ejecutar pruebas de concurrencia sobre placa, verificación y conciliación.
- [ ] Documentar reglas de precedencia y procedimientos de depuración.
- [ ] Demostrar los criterios de aceptación asociados a RF-001 a RF-032.

---

## 10. Distribución interna de las 3 personas

### Persona A - Activos y ubicaciones

- [ ] Modelo común, CRUD, búsquedas, estados e historial.
- [ ] Observaciones, evidencias y verificaciones.
- [ ] Servicios internos de cambio de ubicación y vigencia.

### Persona B - Responsables oficiales y conciliación

- [ ] Profesores responsables e inventarios versionados.
- [ ] Búsqueda por placa, conciliación y precedencia.
- [ ] Vistas por profesor y bandeja de inconsistencias.

### Persona C - Documentos técnicos

- [ ] LAI y su previsualización.
- [ ] Hojas de vida, grupos similares y fotografías.
- [ ] Mantenimientos y adaptación al motor documental.

### Revisión cruzada

- [ ] Persona A revisa que los documentos usen ubicación histórica/vigente correctamente.
- [ ] Persona B revisa que LAI y hojas de vida usen responsabilidad y fuente oficial correctas.
- [ ] Persona C revisa que los contratos comunes contengan toda la información documental sin acoplarse a Prisma.

---

## 11. Integración semanal

- [ ] Actualizar contratos y catálogo de estados.
- [ ] Ejecutar migraciones desde una base limpia.
- [ ] Ejecutar pruebas unitarias, e2e y verificación de tipos.
- [ ] Probar al menos un flujo con Frontend y otro con Módulos paralelos.
- [ ] Revisar eventos críticos en auditoría.
- [ ] Confirmar que ningún módulo externo accede directamente a tablas del núcleo.

---

## 12. Orden recomendado de entrega

1. Modelo y contratos compartidos.
2. Inventario general y ubicaciones.
3. Profesores e inventarios oficiales.
4. Conciliación de responsabilidad.
5. LAI.
6. Hojas de vida y mantenimiento.
7. Integración con movimientos, importaciones y documentos.
8. Migración piloto y estabilización.

Este orden protege la fuente oficial y permite que cada documento se construya sobre el mismo elemento, su ubicación física y su responsabilidad comprobada.

