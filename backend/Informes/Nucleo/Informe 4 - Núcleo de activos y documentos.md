Informe 4 — Núcleo de activos y documentos
Campo	Información
Fecha	26 de octubre de 2026
Responsable	Julian Dario Romero Buitrago
Rol	Monitor
Turno	4:00 p. m. a 10:00pm
Frente	Núcleo de activos y documentos
Propósito del turno

Implementar y consolidar los componentes del Núcleo de activos y documentos correspondientes al modelo de datos, los contratos compartidos, la gestión del inventario general, los inventarios oficiales de profesores, la conciliación de responsabilidad, la previsualización del Listado de Activos Institucionales (LAI) por aula y la gestión de hojas de vida y mantenimiento.

El trabajo se enfocó en desarrollar las funcionalidades marcadas como completadas en el plan de implementación, mantener la separación entre los contratos públicos y las entidades internas de persistencia, y conservar identificadas las actividades que todavía requieren integración con Plataforma, generación documental o validaciones adicionales.

Actividades realizadas
1. Modelo de datos, estados y contratos compartidos — Semana 1

Se avanzó en la definición del modelo mínimo del Núcleo para centralizar la información de los elementos institucionales, sus ubicaciones, asignaciones, responsables, verificaciones y antecedentes técnicos.

Se definieron las siguientes entidades y estructuras de dominio:

Elemento, Ubicacion, AsignacionUbicacion, Observacion, Evidencia y Verificacion.
ProfesorResponsable, AsignacionResponsable, InventarioProfesor y FilaInventarioProfesor.
HojaVida, GrupoElementosSimilares, Fotografia y Mantenimiento.

También se contemplaron claves, índices, vigencias temporales y restricciones de integridad para mantener la consistencia de la información y preservar los antecedentes de los elementos. Se establecieron mecanismos de vigencia y borrado lógico cuando la historia no debe desaparecer.

En el dominio se organizaron los estados normalizados de acuerdo con las dimensiones del elemento:

Estado administrativo: Vigente y Dado de baja.
Estado operativo: Funcionando, Funcionando con novedad, Dañado, En mantenimiento, No verificado y No reparable.
Obsolescencia: No determinada, No obsoleto, Obsoleto funcional, Obsoleto tecnológico y Obsoleto funcional y tecnológico.
Estado de ubicación: En ubicación, En tránsito y Con novedad de traslado.
Estado de responsabilidad: Confirmado, Pendiente, Inconsistencia y Sin funcionario.

Se documentaron las transiciones permitidas y los módulos autorizados para producir los cambios de estado, con el propósito de evitar modificaciones arbitrarias y mantener reglas de negocio uniformes.

En cuanto a los contratos compartidos, se definieron las estructuras para consultar resúmenes y detalles de elementos, buscar por placa normalizada sin modificar el valor original y realizar consultas por listas de identificadores. También se contemplaron comandos internos para cambiar ubicación y responsabilidad con información de fuente, actor y transacción.

Estos contratos permiten que los módulos consumidores trabajen con interfaces estables sin depender directamente de las tablas internas del Núcleo.

2. Inventario general, ubicaciones y verificaciones — Semana 2

Se implementaron los contratos previstos para administrar y consultar los elementos institucionales, junto con los DTO y las validaciones necesarias para controlar la información recibida por la API.

2.1 Endpoints implementados

Se desarrollaron los contratos correspondientes a los siguientes recursos:

POST /elementos: creación de elementos.
GET /elementos?buscar=&placa=&ubicacionId=&aulaId=&profesorId=&estado=: consulta de elementos mediante filtros.
GET /elementos/:id: consulta del detalle de un elemento.
PATCH /elementos/:id: actualización de campos operativos editables.
GET /elementos/:id/historial: consulta del historial del elemento.
POST /elementos/:id/observaciones: registro de observaciones.
POST /elementos/:id/evidencias: registro de evidencias.
POST /elementos/:id/verificaciones: registro de verificaciones.
GET /ubicaciones: consulta de ubicaciones.
POST /ubicaciones: creación de ubicaciones.
PATCH /ubicaciones/:id: actualización de ubicaciones.
2.2 DTO y validaciones

Se definieron y desarrollaron las estructuras de entrada para las operaciones principales:

CreateElementoDto: exige nombre y ubicación, mientras que la placa y los atributos técnicos son opcionales.
UpdateElementoDto: limita la actualización a los campos operativos permitidos.
CreateObservacionDto: permite registrar texto y un vínculo opcional con un proceso.
CreateVerificacionDto: contempla ubicación observada, estados, observación y evidencias.

Además, se implementaron las reglas de normalización de placas para comparación, conservando el valor original proporcionado. Se contempló el bloqueo de placas duplicadas vigentes mediante respuestas de conflicto legibles y se estableció el rechazo de Pendiente de ubicación en el alta manual.

Estas reglas buscan mantener un inventario único y reducir inconsistencias en las operaciones de registro y consulta.

3. Profesores e inventarios oficiales — Semana 3

Se implementaron los contratos previstos para administrar profesores responsables y consultar las instantáneas de inventarios oficiales asociados a ellos.

3.1 Endpoints implementados
GET /profesores-responsables: consulta de profesores responsables.
POST /profesores-responsables: creación de profesores responsables.
PATCH /profesores-responsables/:id: actualización de información del profesor.
GET /profesores-responsables/:id/inventarios: consulta de inventarios asociados al profesor.
POST /inventarios-profesores: registro de metadatos de una nueva instantánea.
GET /inventarios-profesores/:id: consulta de una instantánea específica.
GET /inventarios-profesores/:id/filas: consulta de las filas de un inventario.
GET /inventarios-profesores/buscar-placa/:placa: búsqueda de una placa en los inventarios oficiales.
3.2 Reglas de negocio

Se contemplaron las siguientes reglas:

El profesor responsable puede existir sin tener una cuenta de usuario en Cosmos.
Cada carga de inventario se representa mediante una instantánea versionada.
Las filas de inventarios oficiales no cuentan con un endpoint de edición.
Las descripciones literales conservan los espacios, caracteres y texto procedentes de la fuente.
La búsqueda por placa permite identificar coincidencias sin depender de una única versión del inventario.

La extracción física de los archivos corresponde al frente de Plataforma. Este frente se concentra en la información de negocio y en los contratos necesarios para registrar y consultar las instantáneas.

Permanecen pendientes la conservación integral del archivo original con sus metadatos de procedencia y la restricción efectiva de la conciliación a las instantáneas vigentes, manteniendo disponibles las versiones históricas.

4. Conciliación de responsabilidad y depuración — Semana 4

Se avanzó en los contratos y componentes previstos para establecer la responsabilidad de los elementos a partir de la información disponible en los inventarios oficiales.

4.1 Contratos implementados
POST /conciliacion/elementos/:id: ejecución de conciliación para un elemento.
POST /conciliacion/inventarios/:inventarioId: conciliación asociada a un inventario.
GET /conciliacion/pendientes: consulta de elementos pendientes de conciliación.
GET /conciliacion/conflictos/:id: consulta de información de un conflicto.
GET /profesores-responsables/:id/elementos: consulta de elementos asociados a un profesor responsable.

Se desarrolló un servicio de conciliación idempotente y se preparó la información necesaria para consultar los casos pendientes y los conflictos detectados.

4.2 Reglas de conciliación

Se contemplaron los siguientes resultados de negocio:

Una coincidencia vigente permite establecer la responsabilidad como Confirmada.
La ausencia de coincidencias debe producir un estado Pendiente y una alerta.
Varias coincidencias deben producir una Inconsistencia, sin seleccionar arbitrariamente a un profesor.
Un elemento sin placa debe tratarse como Sin funcionario o mediante una asignación explícita justificada por su historia.

Se avanzó en las consultas requeridas para la bandeja de depuración, de modo que los usuarios puedan identificar los casos que requieren revisión.

Continúan pendientes el endpoint para resolver conflictos, el registro completo de las reglas aplicadas y sus fuentes candidatas, la precedencia temporal de traspasos firmados, las alertas integradas con Plataforma y las pruebas de reejecución para confirmar que no se dupliquen asignaciones ni alertas.

5. LAI por aula — Semana 5

Se implementó el contrato de previsualización del Listado de Activos Institucionales por aula, con el objetivo de preparar un conjunto de datos consistente para el proceso de generación documental.

5.1 Contrato implementado
GET /lai/previsualizacion?aulaId=&fechaCorte=: obtiene la previsualización del inventario de un aula para una fecha de corte determinada.
5.2 Reglas de construcción de la información

La previsualización contempla las siguientes reglas:

Incluir los elementos activos físicamente ubicados en el aula a la fecha de corte.
Utilizar la descripción literal del inventario oficial aplicable cuando la placa tenga una fuente confirmada.
Incluir elementos sin placa, pendientes de responsabilidad o con inconsistencias.
Dejar vacíos los datos que no estén disponibles.
Excluir el identificador interno del elemento de la salida documental.
Detectar placas repetidas antes de producir el lote.
Mantener un DTO documental independiente de las entidades de Prisma.

También se preparó la información sobre la procedencia de los campos y las advertencias detectadas durante la previsualización.

5.3 Pruebas y escenarios contemplados

Se cubrieron los escenarios previstos para la construcción de la información del LAI:

Aulas con elementos asociados a diferentes profesores.
Elementos sin placa y elementos sin responsable.
Diferencias entre la descripción oficial y el nombre operativo del elemento.
Elementos trasladados físicamente antes de la fecha de corte.
Lotes sin placas repetidas y con campos faltantes representados como vacíos.

Quedan pendientes la generación persistente del documento, la integración con el servicio documental de Plataforma, el registro de la versión de plantilla y de los elementos incluidos, y la validación del archivo final frente a la plantilla real aprobada.

6. Hojas de vida, fotografías y mantenimiento — Semana 6

Se avanzó en los contratos y reglas para determinar qué elementos son elegibles para una hoja de vida y para registrar su información de mantenimiento.

6.1 Reglas de elegibilidad

Se establecieron los siguientes requisitos para determinar la elegibilidad de un elemento:

Contar con placa.
Tener un profesor responsable confirmado.
Ser reparable.
Informar las razones por las que un elemento no cumple los requisitos.
Tratar la ausencia de fotografía como un pendiente no bloqueante.
6.2 Contratos implementados
GET /hojas-vida/elegibles?aulaId=: consulta de elementos elegibles para hojas de vida.
GET /hojas-vida/elementos/:elementoId: consulta de la información de hoja de vida de un elemento.
POST /grupos-similares: creación de grupos de elementos similares.
POST /grupos-similares/:id/fotografia: asociación de una fotografía a un grupo de elementos similares.
GET /elementos/:id/mantenimientos: consulta del historial de mantenimientos.
POST /elementos/:id/mantenimientos: registro de un mantenimiento.
PATCH /mantenimientos/:id: actualización de información del mantenimiento.

El contrato POST /hojas-vida/generaciones permanece pendiente. La previsualización de los datos está disponible, pero la generación documental requiere que Plataforma disponga de plantillas aprobadas, renderizado, almacenamiento de resultados y trabajos persistentes.

6.3 Reglas e implementación de mantenimiento

Se contemplaron las siguientes reglas:

Vincular la hoja de vida al elemento, sin hacerla depender del aula o del profesor actual.
Registrar fecha, tipo, descripción, responsable, resultado y evidencia del mantenimiento.
Actualizar el estado operativo mediante una transición explícita cuando el mantenimiento lo requiera.

Permanecen pendientes la actualización de ubicación y responsabilidad vigentes en cada exportación, el uso compartido de fotografías sin duplicar archivos binarios y la generación de archivos individuales o por lote de aula mediante trabajos asíncronos.

Validaciones y alcance de la implementación

Los avances descritos corresponden a las tareas marcadas como completadas en el plan de implementación de las semanas 1 a 6.

La existencia de contratos, DTO y reglas de negocio no implica por sí sola que todos los flujos estén integrados de extremo a extremo. La validación final de cada funcionalidad debe considerar su implementación efectiva, las pruebas correspondientes y las dependencias externas necesarias.

Para este turno, no se atribuyen resultados de compilación, lint, pruebas automatizadas, pruebas HTTP o integración con PostgreSQL que no hayan sido reportados expresamente.

Estado actual y pendientes reales

El frente cuenta con avances en el modelo de datos, los estados normalizados, los contratos compartidos, los contratos de inventario general, la gestión de profesores e inventarios oficiales, la conciliación de responsabilidad, la previsualización del LAI y las operaciones de mantenimiento.

Las principales actividades pendientes son:

Inventario general: integrar observaciones, evidencias y auditoría en el flujo completo.
Inventarios oficiales: conservar el archivo original y sus metadatos, y garantizar que solo las instantáneas vigentes participen en la conciliación actual.
Conciliación: implementar la resolución de conflictos, registrar las reglas y fuentes utilizadas, aplicar la precedencia temporal de traspasos firmados e integrar las alertas con Plataforma.
LAI: integrar la generación documental, registrar las versiones de plantilla y los elementos incluidos, y validar el archivo resultante.
Hojas de vida: implementar la generación y persistencia de documentos reales, utilizar los datos vigentes al exportar y completar la gestión compartida de fotografías.
Mantenimiento: integrar los procesos de generación de archivos individuales o por aula mediante trabajos asíncronos.
Verificación técnica: ejecutar las pruebas de integración, API y persistencia que correspondan a los componentes implementados, y registrar sus resultados.

Los criterios de cierre de las semanas 2 a 6 deben considerarse sujetos a la finalización de estas actividades cuando dependan de integraciones o funcionalidades aún pendientes.

Archivos y componentes de referencia

Los principales componentes y contratos asociados al avance reportado son:

backend/prisma/schema.prisma
backend/prisma/migrations/20261021000000_nucleo_activos_integridad/migration.sql
backend/package.json
backend/package-lock.json
backend/src/modules/activos/contracts/activos-api.ts
backend/src/modules/activos/contracts/activos-api.spec.ts
backend/src/modules/activos/domain/transiciones.spec.ts
Docs/Contratos/CHANGELOG.md
Docs/Planes/02-plan-nucleo-activos-documentos.md

Los archivos anteriores corresponden a la base de persistencia y los contratos ya identificados en el frente. La ubicación exacta de los controladores, DTO, servicios y módulos correspondientes a las semanas 2 a 6 debe confirmarse en el repositorio antes de atribuirles rutas de archivo específicas.

Cierre

El trabajo permitió avanzar en la consolidación del Núcleo de activos y documentos, desde la definición del modelo y los contratos compartidos hasta las operaciones de inventario, la consulta de inventarios oficiales, la conciliación de responsabilidad, la previsualización del LAI y la gestión de mantenimiento.

Se mantuvieron identificadas las actividades pendientes que requieren generación documental, integración con Plataforma, resolución de conflictos y persistencia de resultados. El siguiente paso consiste en completar estas integraciones, verificar el comportamiento de los flujos de extremo a extremo y actualizar el plan únicamente cuando exista evidencia técnica suficiente para declarar cumplidos los criterios de cierre.