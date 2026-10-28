# Plan de implementación backend - Núcleo de activos y documentos

Fecha base: 20/10/2026

Este plan corresponde al frente de Núcleo de activos y documentos definido para 3 personas. Cubre el inventario general, ubicaciones, estados, observaciones, evidencias, verificaciones, profesores responsables, inventarios oficiales, conciliación por placa, LAI, hojas de vida y mantenimiento.

Este frente es dueño del contrato común de `Elemento`. Movimientos, traspasos, bajas, importaciones, documentos y frontend dependen de que dicho contrato sea estable, pero no deben acceder directamente a sus tablas.

---

## 0. Reglas del frente

- [ ] Implementar flujos funcionales completos, no capas o archivos aislados.
- [ ] Mantener separados propietario institucional, profesor responsable, encargado Cosmos y ubicación física.
- [x] Exigir nombre y ubicación en alta manual; permitir placa ausente.
- [x] Asignar identificador interno único y no enviarlo a formatos oficiales.
- [x] Impedir placa repetida entre elementos vigentes sin borrar contradicciones históricas.
- [x] No bloquear operaciones por atributos opcionales faltantes.
- [x] No editar filas de inventarios oficiales importados.
- [x] No copiar la descripción operativa al LAI si existe una descripción oficial aplicable.
- [x] Mantener historia de ubicación, responsabilidad, estados, observaciones y mantenimiento; `GET /elementos/:id/historial` expone esos eventos sin alterar los registros previos.
- [ ] Exponer servicios internos para otros módulos; no permitir acceso directo a tablas del núcleo.
- [ ] Cerrar cada fase con pruebas unitarias, e2e, compilación TypeScript y actualización de contratos.

---

## 1. Dependencias previas con Plataforma e integración

Plataforma debe entregar o acordar:

- [x] `PrismaModule` y `PrismaService` compartidos.
- [ ] Autenticación Cosmos, usuario actual y guards de permisos/ámbito.
- [ ] Formato común de errores, paginación y filtros.
- [x] Servicio de almacenamiento para evidencias y fotografías.
- [x] Servicio de auditoría y correlación.
- [ ] Interfaz de trabajos de exportación y repositorio de documentos generados.

Mientras no estén listos, el frente puede desarrollar dominio, DTOs, servicios y pruebas con adaptadores mockeados.

Revisión del 27/10/2026: Plataforma ya expone almacenamiento y auditoría con correlación. Núcleo usa `AuditService` en observaciones, evidencias, verificaciones y comandos internos, dentro de la misma transacción. La carga y lectura segura de binarios sigue pendiente de autenticación Cosmos y de conectar `StorageService`; las evidencias aún reciben una referencia del cliente. `ActivosApi` está exportado por `ActivosModule`; Movimientos, Traspasos y Bajas consultan y ejecutan cambios de activos dentro de sus transacciones. El flujo de observación, evidencia, verificación, tránsito, traslado, traspaso firmado y baja se verificó en un esquema temporal de PostgreSQL. Ya no hay consultas o escrituras directas sobre `Elemento` y sus asignaciones en esos servicios; quedan lecturas de relaciones de activos en las vistas de detalle/documento de módulos paralelos.

---

## 2. Semana 1 - Modelo, estados y contratos compartidos

Objetivo: estabilizar la base que utilizarán todos los frentes.

### 2.1 Modelo mínimo

- [x] Definir `Elemento`, `Ubicacion`, `AsignacionUbicacion`, `Observacion`, `Evidencia` y `Verificacion`.
- [x] Definir `ProfesorResponsable`, `AsignacionResponsable`, `InventarioProfesor` y `FilaInventarioProfesor`.
- [x] Definir `HojaVida`, `GrupoElementosSimilares` o mecanismo equivalente, `Fotografia` y `Mantenimiento`.
- [x] Definir claves, índices, vigencia temporal y restricciones de integridad.
- [x] Definir borrado lógico o vigencia donde la historia no pueda desaparecer.

### 2.2 Estados normalizados

- [x] Administrativo: Vigente, Dado de baja.
- [x] Operativo: Funcionando, Funcionando con novedad, Dañado, En mantenimiento, No verificado, No reparable.
- [x] Obsolescencia: No determinada, No obsoleto, Obsoleto funcional, Obsoleto tecnológico, Obsoleto funcional y tecnológico.
- [x] Ubicación: En ubicación, En tránsito, Con novedad de traslado.
- [x] Responsabilidad: Confirmado, Pendiente, Inconsistencia, Sin funcionario.
- [x] Documentar transiciones permitidas y qué módulo puede producir cada una.

### 2.3 Contrato de lectura compartido

- [x] Publicar resumen de elemento para selección en otros módulos.
- [x] Publicar detalle con estado actual e identificadores relacionados.
- [x] Publicar búsqueda por placa normalizada sin alterar el valor original.
- [x] Publicar consultas de resumen y detalle por lista de identificadores para operaciones masivas mediante `ActivosApiService`, registrado y exportado por `ActivosModule`.
- [x] Publicar comandos internos para cambiar ubicación o responsabilidad con fuente, actor y transacción; Movimientos conserva tránsito y novedad, y Traspasos conserva la fecha efectiva firmada.

Criterio de cierre: movimientos, documentos, importaciones y frontend pueden desarrollar contra contratos estables sin conocer las tablas del núcleo.

---

## 3. Semana 2 - Inventario general, ubicaciones y verificaciones

Objetivo: reemplazar el manejo disperso por un inventario único y consultable.

### 3.1 Contratos propuestos

- [x] `POST /elementos`
- [x] `GET /elementos?buscar=&placa=&ubicacionId=&aulaId=&profesorId=&estado=`
- [x] `GET /elementos/:id`
- [x] `PATCH /elementos/:id`
- [x] `GET /elementos/:id/historial`
- [x] `POST /elementos/:id/observaciones`
- [x] `POST /elementos/:id/evidencias`
- [x] `POST /elementos/:id/verificaciones`
- [x] `GET /ubicaciones`
- [x] `POST /ubicaciones`
- [x] `PATCH /ubicaciones/:id`

### 3.2 DTOs y validaciones

- [x] `CreateElementoDto`: nombre y ubicacionId requeridos; placa y atributos técnicos opcionales.
- [x] `UpdateElementoDto`: solo campos operativos editables.
- [x] `CreateObservacionDto`: texto y vínculo opcional con proceso.
- [x] `CreateVerificacionDto`: ubicación observada, estados, observación y evidencias.
- [x] Normalizar placa para comparación y conservar valor original.
- [x] Bloquear duplicado vigente con respuesta de conflicto legible.
- [x] Rechazar `Pendiente de ubicación` en alta manual.

### 3.3 Servicio

- [x] Crear elemento con identificador interno seguro.
- [x] Implementar filtros paginados e índices necesarios.
- [x] Obtener vistas por aula, ubicación y profesor desde el mismo registro.
- [x] Registrar cambios históricos en vez de sobrescribir la única evidencia del pasado.
- [x] Integrar observaciones, evidencias y auditoría en la misma transacción; la conservación segura del archivo binario continúa pendiente en la integración de almacenamiento.
- [x] Permitir verificación física y actualizar datos actuales mediante una regla explícita de precedencia.

### 3.4 Pruebas

- [x] Alta con placa y sin placa.
- [x] Rechazo de placa duplicada vigente.
- [x] Alta manual sin ubicación rechazada.
- [x] Consulta con filtros combinados.
- [x] Historial antes y después de verificación; la secuencia por elemento y el relleno de registros anteriores se prueban en PostgreSQL y con `npm run verify:migracion-historial`.
- [x] Elemento incompleto continúa disponible para operaciones.

Criterio de cierre: el frontend puede administrar y consultar el inventario único, y otros módulos pueden seleccionar elementos de forma segura.

---

## 4. Semana 3 - Profesores e inventarios oficiales

Objetivo: representar las fuentes oficiales sin confundirlas con usuarios Cosmos ni permitir su alteración.

### 4.1 Contratos propuestos

- [x] `GET /profesores-responsables`
- [x] `POST /profesores-responsables`
- [x] `PATCH /profesores-responsables/:id`
- [x] `GET /profesores-responsables/:id/inventarios`
- [x] `POST /inventarios-profesores` para registrar metadatos de una nueva instantánea.
- [x] `GET /inventarios-profesores/:id`
- [x] `GET /inventarios-profesores/:id/filas`
- [x] `GET /inventarios-profesores/buscar-placa/:placa`

La extracción física del archivo la implementa Plataforma; este frente valida y consolida el contenido de negocio mediante un adaptador acordado.

### 4.2 Reglas

- [x] El profesor puede existir sin cuenta Cosmos.
- [x] Cada carga crea una instantánea inmutable y versionada.
- [x] Se conserva archivo original, profesor, fecha de fuente, fecha de carga y autor.

El registro de una nueva instantánea exige que `referenciaArchivo` sea el UUID de un `ArchivoAlmacenado` de tipo `IMPORTACION`; la versión nueva conserva una clave foránea al archivo y audita su creación. En PostgreSQL se verificó que el binario original puede leerse y conserva su huella. Sigue pendiente el endpoint de carga y lectura autorizada de Plataforma para usuarios finales.
- [x] Las filas oficiales no tienen endpoint de edición.
- [x] Solo las instantáneas vigentes participan en conciliación actual, sin eliminar versiones anteriores.
- [x] La descripción literal conserva espacios, caracteres y texto de la fuente.

### 4.3 Pruebas

- [x] Crear profesor sin usuario.
- [x] Registrar dos versiones y consultar ambas.
- [x] Verificar que no exista mutación de filas oficiales.
- [x] Buscar placa con cero, una y múltiples coincidencias.

Criterio de cierre: el sistema puede responder en qué inventario oficial aparece una placa, a nombre de quién y con qué descripción literal.

---

## 5. Semana 4 - Conciliación de responsabilidad y depuración

Objetivo: determinar el estado de responsabilidad sin inventar decisiones.

### 5.1 Resultado de conciliación

- [x] Una coincidencia vigente: responsabilidad Confirmada.
- [x] Cero coincidencias: Pendiente y alerta.
- [x] Varias coincidencias: Inconsistencia y alerta, sin escoger profesor.
- [x] Elemento sin placa: Sin funcionario o asignación explícita justificada según su historia.
- [x] Traspaso firmado posterior: prevalece sobre una instantánea oficial anterior y conserva explicación en auditoría.

### 5.2 Contratos propuestos

- [x] `POST /conciliacion/elementos/:id`
- [x] `POST /conciliacion/inventarios/:inventarioId`
- [x] `GET /conciliacion/pendientes`
- [x] `GET /conciliacion/conflictos/:id`
- [x] `POST /conciliacion/conflictos/:id/resolver` con profesor, justificación, historial y auditoría transaccional.
- [x] `GET /profesores-responsables/:id/elementos`

### 5.3 Implementación

- [x] Crear servicio idempotente de conciliación.
- [x] Registrar regla aplicada, fuentes candidatas, resultado, fechas y actor/proceso en auditoría inmutable.
- [x] Integrar precedencia temporal sin borrar contradicciones históricas: prevalece el traspaso firmado posterior; una fuente oficial posterior conserva ambas evidencias, abre conflicto temporal y admite resolución manual auditada.
- [x] Exponer información suficiente para la bandeja de depuración.
- [x] Emitir condiciones de alerta mediante la interfaz interna de Plataforma.

### 5.4 Pruebas

- [x] Coincidencia única automática.
- [x] Ausencia genera pendiente.
- [x] Duplicidad genera inconsistencia.
- [x] Traspaso firmado posterior prevalece; probado también en PostgreSQL con un inventario oficial anterior.
- [x] Reejecución no duplica asignaciones ni alertas.

Criterio de cierre: cada elemento consultado explica quién figura a cargo, con qué nivel de certeza y a partir de qué fuente.

Estado al 27/10/2026: la comparación temporal preserva un traspaso firmado posterior y deja una fuente oficial posterior como conflicto pendiente, con ambas fechas y candidatos en auditoría. Las condiciones sin coincidencias, múltiples y temporales generan una alerta persistente e idempotente; la resolución manual la cierra. El conflicto temporal puede resolverse manualmente aun cuando el traspaso mantenga el estado `CONFIRMADO`. Falta definir una política automática para fuentes oficiales posteriores y exponer la bandeja autorizada de alertas de Plataforma.

---

## 6. Semana 5 - LAI por aula

Objetivo: construir el conjunto de datos exacto del LAI y entregarlo al motor documental.

### 6.1 Contratos propuestos

- [x] `GET /lai/previsualizacion?aulaId=&fechaCorte=`
- [ ] `POST /lai/generaciones`
- [ ] `GET /lai/generaciones/:id`
- [ ] `GET /lai/generaciones/:id/descarga`

### 6.2 Reglas

- [x] Incluir todos los elementos activos físicamente ubicados en el aula a la fecha de corte.
- [x] Usar descripción literal del inventario oficial aplicable cuando la placa tenga fuente confirmada.
- [x] Incluir elementos sin placa, pendientes o inconsistentes.
- [x] Dejar vacío en la salida cualquier dato no disponible.
- [x] No imprimir identificador interno.
- [x] Detectar placas repetidas antes de producir el lote.
- [ ] Mostrar advertencias sin bloquear la generación salvo que el archivo resultante sea técnicamente inválido.

### 6.3 Implementación

- [x] Crear un DTO documental independiente de entidades Prisma.
- [x] Construir previsualización con fuente de cada campo y advertencias.
- [ ] Entregar el DTO al servicio de documentos de Plataforma.
- [ ] Registrar versión de plantilla, usuario, fecha de corte y elementos incluidos.
- [ ] Validar contenido del archivo generado y comparar con la plantilla real.

### 6.4 Pruebas

- [x] Aula con elementos de distintos profesores.
- [x] Elemento sin placa y elemento sin responsable.
- [x] Descripción oficial distinta del nombre operativo.
- [x] Elemento trasladado físicamente antes de la fecha de corte.
- [x] Lote sin placas repetidas y campos faltantes vacíos.

La previsualización deja vacía la descripción de un elemento con placa y responsable confirmado si no existe una única fila oficial aplicable. Señala `DESCRIPCION_OFICIAL_NO_DISPONIBLE` o `DESCRIPCION_OFICIAL_AMBIGUA` para revisión, sin sustituir el dato por el nombre operativo ni ocultar el elemento. Falta el motor documental y la plantilla institucional para verificar la exportación y cerrar los contratos de generación.

La consulta del LAI usa una transacción de lectura `RepeatableRead` y busca las filas oficiales del aula en una sola consulta. Esto evita mezclar cambios concurrentes de ubicación, responsabilidad e inventarios y mantiene la asociación de cada descripción con su profesor y placa.

Criterio de cierre: el LAI contiene exactamente el inventario físico del aula y queda listo para presentar sin edición manual.

---

## 7. Semana 6 - Hojas de vida, fotografías y mantenimiento

Objetivo: generar y mantener el expediente técnico de cada elemento elegible.

### 7.1 Elegibilidad

- [x] Exigir placa.
- [x] Exigir profesor responsable confirmado.
- [x] Exigir que el elemento sea reparable.
- [x] Devolver razones explícitas cuando no sea elegible.
- [x] Tratar fotografía faltante como pendiente no bloqueante.

### 7.2 Contratos propuestos

- [x] `GET /hojas-vida/elegibles?aulaId=`
- [x] `GET /hojas-vida/elementos/:elementoId`
- [x] `GET /hojas-vida/previsualizacion-lote?aulaId=` prepara un documento por elemento elegible y lista los excluidos con causas.
- [ ] `POST /hojas-vida/generaciones`
- [x] `POST /grupos-similares`
- [x] `POST /grupos-similares/:id/fotografia`
- [x] `GET /elementos/:id/mantenimientos`
- [x] `POST /elementos/:id/mantenimientos`
- [x] `PATCH /mantenimientos/:id`

`POST /hojas-vida/generaciones` sigue pendiente: la previsualización ya entrega los datos, pero Plataforma aún no tiene plantillas aprobadas, renderizado, almacenamiento de resultados ni trabajos persistentes. Se marcará cuando produzca y conserve un archivo real consultable, individual o por lote.

Los formatos originales de LAI y hoja de vida no están en este repositorio. El PDF de requisitos exige producir Excel o Word según el modelo original y conservar su diseño institucional; la descripción textual del formato no sustituye la plantilla aprobada. Por eso las rutas de generación y descarga de las semanas 5 y 6 siguen pendientes.

### 7.3 Reglas e implementación

- [x] Vincular la hoja de vida al elemento, no al aula o profesor actuales.
- [ ] Usar ubicación y responsabilidad vigentes en cada nueva exportación.
- [x] Compartir una fotografía mediante grupo de similares sin duplicar binarios: cada foto nueva referencia por clave foránea un `ArchivoAlmacenado` de tipo `FOTOGRAFIA`; la misma foto en el grupo es idempotente.
- [x] Registrar fecha, tipo, descripción, responsable, resultado y evidencia de mantenimiento.
- [x] Actualizar estado operativo mediante transición explícita cuando un mantenimiento lo requiera.
- [ ] Generar archivos individuales o lote por aula mediante trabajos asíncronos.

### 7.4 Pruebas

- [x] Elegible y cada causal de no elegibilidad.
- [x] Fotografía compartida entre elementos similares: dos hojas de vida consultan el mismo registro y archivo de grupo en PostgreSQL; se verificó la lectura y la huella del binario almacenado.
- [ ] Generación permitida sin fotografía con espacio vacío.
- [x] Historia permanece después de movimiento y traspaso; verificado en PostgreSQL junto con la ubicación y el responsable actuales de la previsualización.
- [ ] Exportación masiva contiene un archivo por elemento elegible.

La previsualización de lote permite comprobar los elementos elegibles, los excluidos y las fotografías faltantes sin generar archivos. La exportación individual y masiva sigue pendiente del motor documental, las plantillas institucionales y el acceso autorizado a los archivos.

Las consultas de elegibilidad, hoja individual y lote usan una instantánea de lectura `RepeatableRead` para que ubicación, responsable, fotografía y mantenimientos correspondan al mismo estado de la base de datos.

Criterio de cierre: las hojas de vida pueden generarse por aula a partir del mismo inventario del LAI y mantienen el historial técnico por elemento.

---

## 8. Semanas 7 y 8 - Integración con movimientos, importaciones y documentos

- [x] Permitir que Movimientos consulte y cambie ubicación mediante el servicio publicado.
- [x] Permitir que Traspasos cambie responsabilidad de forma transaccional y registre su fuente.
- [x] Permitir que Bajas cambie vigencia sin borrar historia.
- [ ] Validar registros consolidados por Importaciones antes de entrar al núcleo.
- [x] Reconciliar nuevamente solo las placas de la instantánea nueva y la inmediatamente anterior, incluidas las retiradas; no reconsiderar placas que solo figuran en versiones más antiguas.
- [ ] Probar LAI y hojas de vida con el motor documental y archivos reales.
- [ ] Integrar auditoría, alertas, permisos y almacenamiento definitivos.
- [ ] Publicar contratos listos para frontend y retirar mocks correspondientes.

Criterio de cierre: los demás frentes modifican el inventario únicamente mediante contratos del núcleo y la historia permanece coherente.

La conciliación selectiva se verificó en PostgreSQL con tres versiones consecutivas: la segunda reconsidera la placa retirada y la nueva; la tercera no vuelve a procesar la placa que solo existía en la primera. La integración automática desde Importaciones sigue pendiente porque ese módulo aún no publica un flujo de consolidación en el backend.

---

## 9. Semanas 9 y 10 - Migración piloto y estabilización

- [ ] Cargar muestras de LAI, inventarios de profesores, hojas de vida y mantenimientos.
- [ ] Medir consultas paginadas con volumen representativo.
- [x] Revisar índices de placa, ubicación, responsable y estados.
- [ ] Comparar LAI y hojas de vida contra los modelos institucionales.
- [x] Ejecutar pruebas de concurrencia sobre placa, verificación y conciliación. Las pruebas ejecutadas usan PostgreSQL en un esquema temporal; siguen pendientes otros cruces y la coordinación de bloqueos con consumidores externos.
- [x] Documentar reglas de precedencia y procedimientos de depuración en `Docs/Nucleo/precedencia-y-depuracion.md`.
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

- [x] Persona A revisa que los documentos usen ubicación histórica/vigente correctamente.
- [x] Persona B revisa que LAI y hojas de vida usen responsabilidad y fuente oficial correctas.
- [x] Persona C revisa que los contratos comunes contengan toda la información documental sin acoplarse a Prisma.

Revisión cruzada documentada en `Docs/Nucleo/trazabilidad-rf.md`: se revisó el uso de intervalos en LAI, valores vigentes en hojas de vida y DTO documentales independientes. La revisión no sustituye la comparación de los archivos con plantillas institucionales ni valida exportaciones aún inexistentes.

---

## 11. Integración semanal

- [x] Actualizar contratos y catálogo de estados; los cambios de contrato se registran en `Docs/Contratos/CHANGELOG.md`.
- [x] Ejecutar migraciones desde una base limpia mediante `npm run verify:migrations` en un esquema temporal.
- [x] Ejecutar pruebas unitarias, e2e y verificación de tipos; las pruebas e2e que requieren `TEST_DATABASE_URL` siguen omitidas si no se configura esa variable.
- [ ] Probar al menos un flujo con Frontend y otro con Módulos paralelos.
- [x] Revisar eventos críticos en auditoría.
- [ ] Confirmar que ningún módulo externo accede directamente a tablas del núcleo.

La revisión de índices confirmó los índices de `Elemento.placaNormalizada`, ubicación actual y estados, además de los índices de asignaciones por ubicación y profesor y de filas oficiales por placa. `verify:activos-api` comprueba eventos de auditoría de observación, evidencia, elemento, inventario oficial y conciliación. La revisión posterior identificó lecturas mediante relaciones Prisma de `elemento` en los detalles de Movimientos, Traspasos y Bajas; el lint de importaciones no detecta estos accesos. El criterio de ausencia total de acceso externo queda pendiente.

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

