

## DOCUMENTO DE INGENIERÍA DE
## SOFTWARE
## SISTEMA DE GESTIÓN DE INVENTARIOS
Laboratorios de Ingeniería
Facultad de Ingeniería
## Kevin Rincon
## Juan Bustos
## Noviembre 2026

## Índice
- Control del documento3
1.1. Propósito del documento . . . . . . . . . . . . . . . . . . . . . . . . . . . .   3
1.2. Fuentes analizadas  . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . .   3
## 2. Introducción3
- Descripción del problema4
## 4. Objetivos4
4.1. Objetivo general  . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . .   4
4.2. Objetivos específicos  . . . . . . . . . . . . . . . . . . . . . . . . . . . . . .   4
## 5. Alcance4
5.1. Incluido  . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . .   4
5.2. Fuera del alcance . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . .   5
- Actores y responsabilidades5
- Conceptos y reglas generales6
7.1. Identidad del elemento . . . . . . . . . . . . . . . . . . . . . . . . . . . . .   6
7.2. Fuentes de verdad por tipo de dato . . . . . . . . . . . . . . . . . . . . . .   6
7.3. Estados normalizados . . . . . . . . . . . . . . . . . . . . . . . . . . . . . .   7
- Procesos del negocio7
8.1. P01. Importación y conciliación inicial  . . . . . . . . . . . . . . . . . . . .   7
8.2. P02. Administración y verificación de activos . . . . . . . . . . . . . . . . .   8
8.3. P03. Sincronización con inventarios de profesores  . . . . . . . . . . . . . .   8
8.4. P04. Generación del LAI . . . . . . . . . . . . . . . . . . . . . . . . . . . .   8
8.5. P05. Generación de hojas de vida . . . . . . . . . . . . . . . . . . . . . . .   8
8.6. P06. Movimiento interno entre ubicaciones . . . . . . . . . . . . . . . . . .   8
8.7. P07. Traspaso de responsabilidad entre profesores . . . . . . . . . . . . . .   8
8.8. P08. Baja de elementos . . . . . . . . . . . . . . . . . . . . . . . . . . . . .   9
8.9. P09. Gestión de bodega  . . . . . . . . . . . . . . . . . . . . . . . . . . . .   9
8.10. P10. Entrega de insumos . . . . . . . . . . . . . . . . . . . . . . . . . . . .   9
8.11. P11. Alertas y notificaciones . . . . . . . . . . . . . . . . . . . . . . . . . .   9
- Requerimientos funcionales9
9.1. Inventario general y activos  . . . . . . . . . . . . . . . . . . . . . . . . . .   9
9.2. Inventarios oficiales de profesores  . . . . . . . . . . . . . . . . . . . . . . .  10
9.3. LAI, hojas de vida y mantenimiento . . . . . . . . . . . . . . . . . . . . . .  11
9.4. Movimientos internos . . . . . . . . . . . . . . . . . . . . . . . . . . . . . .  12
9.5. Traspasos de responsabilidad y bajas  . . . . . . . . . . . . . . . . . . . . .  13
9.6. Bodega de insumos . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . .  14
9.7. Importación y calidad de datos  . . . . . . . . . . . . . . . . . . . . . . . .  15
## 1

9.8. Exportaciones, alertas y auditoría . . . . . . . . . . . . . . . . . . . . . . .  16
10.Reglas de negocio17
11.Requerimientos no funcionales17
12.Arquitectura del sistema19
12.1. Decisión arquitectónica . . . . . . . . . . . . . . . . . . . . . . . . . . . . .  19
12.2. Tecnologías acordadas  . . . . . . . . . . . . . . . . . . . . . . . . . . . . .  19
12.3. Módulos internos propuestos . . . . . . . . . . . . . . . . . . . . . . . . . .  19
12.4. Reglas de dependencia  . . . . . . . . . . . . . . . . . . . . . . . . . . . . .  20
13.Modelo conceptual de datos20
13.1. Restricciones de integridad . . . . . . . . . . . . . . . . . . . . . . . . . . .  21
14.Usuarios, permisos y alcance21
15.Interfaz, alertas y experiencia operativa22
16.Estrategia de migración22
16.1. Fases . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . .  22
16.2. Principio de continuidad . . . . . . . . . . . . . . . . . . . . . . . . . . . .  23
17.Criterios de aceptación del producto23
18.Plan de desarrollo sugerido24
18.1. Organización del equipo  . . . . . . . . . . . . . . . . . . . . . . . . . . . .  24
18.2. Desarrollo paralelo  . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . .  25
18.3. Coordinación entre frentes . . . . . . . . . . . . . . . . . . . . . . . . . . .  25
18.4. Secuencia general de construcción . . . . . . . . . . . . . . . . . . . . . . .  25
19.Riesgos y mitigaciones26
20.Trazabilidad de decisiones confirmadas27
21.Aprobación y próximos pasos27
## 2

Documento de Ingeniería de SoftwareVersión: 1.0
Laboratorios de Ingeniería Facultad de
## Ingeniería
## 03/11/2026
1  Control del documento
CampoValor
NombreDocumento de Análisis y Especificación de Requisitos del Sistema
de Gestión de Inventarios
Versión1.0 – línea base inicial
EstadoBorrador validado para diseño y planificación
FechaOctubre de 2026
DependenciaLaboratorios de Ingeniería – Facultad de Ingeniería
ProductoTercer aplicativo del ecosistema Cosmos
## Arquitectura
acordada
Monolito modular
## Tecnologías
acordadas
Node.js, TypeScript, NestJS, PostgreSQL y Prisma
1.1  Propósito del documento
Este documento consolida las necesidades funcionales, reglas del negocio, restricciones,
estados, permisos, criterios de importación, requisitos de calidad y lineamientos arquitec-
tónicos del nuevo aplicativo de inventarios. Su objetivo es servir como acuerdo de alcance
para análisis, diseño, desarrollo, pruebas y aceptación.
1.2  Fuentes analizadas
La especificación toma como base las conversaciones de levantamiento y los archivos ope-
rativos existentes: formatos LAI de distintas aulas, hojas de vida individuales y masivas,
inventarios oficiales remitidos por profesores responsables, formatos de traspaso, inven-
tario depurado de bodega y evidencias PDF. Los documentos existentes son fuentes de
datos y de formato, no instrucciones que sustituyan las decisiones confirmadas durante el
levantamiento.
## 2  Introducción
Los Laboratorios de Ingeniería administran equipos, elementos tecnológicos, mobiliario e
insumos distribuidos entre aulas de software, laboratorios y bodega. La operación actual
se apoya en múltiples libros de Excel, documentos Word, formatos impresos y archivos
PDF que fueron creados en momentos diferentes. Aunque estos documentos contienen
información valiosa, su dispersión dificulta establecer con rapidez dónde se encuentra un
elemento, quién figura como responsable, cuál es su estado, qué documento sustenta un
cambio y si existen inconsistencias entre inventarios.
El Sistema de Gestión de Inventarios centralizará la información sin desconocer los forma-
tos institucionales vigentes. El aplicativo no pretende reemplazar la validez administrativa
de los inventarios oficiales de los profesores; los incorporará como fuentes de consulta, per-
mitirá comparar la realidad física con dichas fuentes y generará los documentos requeridos
usando la información correcta para cada caso.
Soporte Aulas de Software
Carrera 7 # 40B - 53 Piso 6 Edificio Sabio de Caldas, Bogotá
## Teléfono: 3239300 Ext. 1625
adminsalas@udistrital.edu.co
Página 3 de 27

Documento de Ingeniería de SoftwareVersión: 1.0
Laboratorios de Ingeniería Facultad de
## Ingeniería
## 03/11/2026
3  Descripción del problema
La información actual presenta duplicidad, campos incompletos, diferencias de descrip-
ción, equipos sin placa, elementos con ubicación incierta y archivos cuya vigencia debe
inferirse manualmente. La preparación de un LAI o una hoja de vida exige buscar datos
en varios archivos. Los traslados entre responsables se documentan aparte y pueden que-
dar desconectados del inventario operativo. En bodega, el consumo de cajas abiertas y
unidades internas exige cálculos manuales y las alertas no siempre consideran el inventario
inicial del último reabastecimiento.
El problema central no es solo almacenar registros. Se requiere una fuente operativa única
que conserve la procedencia de cada dato, permita trabajar aun cuando la información
esté incompleta, detecte inconsistencias antes de propagarlas y produzca evidencia insti-
tucional lista para presentar.
## 4  Objetivos
4.1  Objetivo general
Diseñar e implementar un aplicativo integrado al ecosistema Cosmos que centralice, nor-
malice y dé trazabilidad a la gestión de activos, formatos oficiales e insumos de bodega,
reduciendo errores y permitiendo verificar de manera confiable la ubicación, responsabili-
dad, estado e historial de cada elemento.
4.2  Objetivos específicos
Consolidar un inventario general con vistas por ubicación, aula y profesor responsable.
Relacionar las placas con los inventarios oficiales de los profesores sin modificar esos
archivos.
Generar LAI, hojas de vida, traspasos y bajas con la estructura institucional vigente.
Controlar movimientos físicos entre aulas y cambios formales de funcionario responsable
como procesos diferentes.
Permitir la migración progresiva de todos los archivos existentes, incluso cuando tengan
datos incompletos o inconsistentes.
Mantener trazabilidad documental y auditoría de los cambios críticos.
Controlar existencias de bodega por presentación y unidades internas, con entregas y
alertas basadas en el inventario inicial vigente.
Integrar autenticación, usuarios, permisos y notificaciones con Cosmos.
## 5  Alcance
## 5.1  Incluido
Inventario global de activos y elementos, tengan o no placa y tengan o no profesor
responsable confirmado.
Soporte Aulas de Software
Carrera 7 # 40B - 53 Piso 6 Edificio Sabio de Caldas, Bogotá
## Teléfono: 3239300 Ext. 1625
adminsalas@udistrital.edu.co
Página 4 de 27

Documento de Ingeniería de SoftwareVersión: 1.0
Laboratorios de Ingeniería Facultad de
## Ingeniería
## 03/11/2026
Catálogo de ubicaciones físicas: aulas, laboratorios, bodega y demás espacios autoriza-
dos.
Vistas operativas por aula, ubicación, estado, placa y profesor responsable.
Importación, clasificación, conciliación y conservación de archivos históricos.
Generación y exportación masiva de formatos oficiales en su tipo original.
LAI por aula; hojas de vida por elemento elegible y generación agrupada por aula.
Movimientos internos de ubicación, traspasos de responsabilidad y bajas.
Bodega de insumos, reabastecimientos, aperturas de presentaciones, consumos y entre-
gas.
Alertas, notificaciones, observaciones, evidencias y auditoría.
Integración con el frontend, autenticación y administración de permisos de Cosmos.
5.2  Fuera del alcance
Modificar o sustituir el inventario oficial de un profesor. El sistema conserva cada archivo
como fuente externa de solo lectura.
Resolver dentro del aplicativo novedades posteriores a la entrega de insumos; estas se
registran, pero su trámite ocurre fuera del sistema.
Gestionar proveedores, facturas, lotes o fechas de vencimiento de bodega en la primera
versión.
Ejecutar el trámite institucional externo posterior a una baja.
Definir nuevas plantillas institucionales; se replican los formatos vigentes suministrados.
Alterar el frontend general de Cosmos más allá de la incorporación del nuevo módulo
y sus vistas.
6  Actores y responsabilidades
Cuadro 1: Actores del sistema
ActorNaturalezaResponsabilidad principal
AdministradorUsuario CosmosConfigura permisos, catálogos,
importaciones, reglas y puede
intervenir en cualquier operación.
Encargado de aula  Usuario Cosmos activoAdministra las aulas asignadas,
verifica inventario, inicia movimientos
desde sus aulas, atiende novedades de
origen y confirma elementos recibidos
en destino.
Operador de
inventarios
Usuario Cosmos con
permisos
Registra, consulta, importa, concilia y
genera documentos según las acciones
autorizadas.
Soporte Aulas de Software
Carrera 7 # 40B - 53 Piso 6 Edificio Sabio de Caldas, Bogotá
## Teléfono: 3239300 Ext. 1625
adminsalas@udistrital.edu.co
Página 5 de 27

Documento de Ingeniería de SoftwareVersión: 1.0
Laboratorios de Ingeniería Facultad de
## Ingeniería
## 03/11/2026
ActorNaturalezaResponsabilidad principal
Encargado de
bodega
Usuario Cosmos con
permisos
Registra ingresos, aperturas,
consumos, entregas y verifica
existencias.
## Profesor
responsable
Persona externa al esquema
de usuarios Cosmos
Figura como funcionario a cargo en
inventarios oficiales; entrega o recibe
responsabilidad en traspasos formales
y firma los documentos requeridos.
Receptor de
insumo
Usuario Cosmos o persona
externa
Recibe una entrega de bodega y
confirma si la recibió completa o
registra una novedad.
Sistema CosmosPlataforma compartidaProporciona autenticación, usuarios,
permisos, navegación y contexto
común de los aplicativos.
## Importante
El encargado de un aula y el profesor responsable de los elementos son conceptos
diferentes. El primero es un usuario activo de Cosmos que opera el sistema; el
segundo es la persona que figura administrativamente a cargo de los bienes en los
inventarios oficiales de profesores.
7  Conceptos y reglas generales
7.1  Identidad del elemento
Todo elemento tendrá un identificador interno inmutable. La placa institucional, cuando
exista, será el identificador de negocio principal y no podrá repetirse en registros activos.
Se permitirá registrar elementos sin placa; su identificador interno será visible solo dentro
del aplicativo y nunca aparecerá en los formatos oficiales.
Para un alta manual son obligatorios únicamente el nombre del elemento y su ubicación
física real. La placa es opcional. Cualquier otro campo faltante se mostrará en la interfaz
como Información no disponible o como pendiente de completar, pero no bloqueará la
operación. En una exportación oficial los campos faltantes se dejarán vacíos, respetando
el comportamiento de los formatos actuales.
7.2  Fuentes de verdad por tipo de dato
Cuadro 2: Precedencia de fuentes
DatoFuente prioritariaRegla
Descripción en LAIInventario oficial del profesor
identificado por placa
Debe copiarse exactamente,
sin corrección manual ni
normalización visible.
Soporte Aulas de Software
Carrera 7 # 40B - 53 Piso 6 Edificio Sabio de Caldas, Bogotá
## Teléfono: 3239300 Ext. 1625
adminsalas@udistrital.edu.co
Página 6 de 27

Documento de Ingeniería de SoftwareVersión: 1.0
Laboratorios de Ingeniería Facultad de
## Ingeniería
## 03/11/2026
DatoFuente prioritariaRegla
Profesor responsableInventarios oficiales y traspasos
firmados
Un traspaso firmado
posterior prevalece sobre
una instantánea anterior.
Ubicación físicaÚltima verificación o movimiento
interno confirmado
El responsable
administrativo no
determina por sí solo la
ubicación.
Datos técnicosHoja de vida y verificaciones
posteriores
Se conserva la procedencia
y fecha del dato.
Estado operativoÚltima verificación válidaSe mantiene historial, no
sobrescritura destructiva.
Cantidad de bodegaMovimientos confirmadosSe calcula a partir de
ingresos, aperturas,
consumos, ajustes y
entregas.
7.3  Estados normalizados
Los estados se almacenarán en dimensiones independientes para evitar mezclar situaciones
administrativas, físicas y técnicas.
Cuadro 3: Estados del inventario
DimensiónValores
AdministrativaVigenteDado de baja
FuncionamientoFuncionando; Funcionando con novedad; Dañado; En
mantenimiento; No verificado; No reparable.
ObsolescenciaNo determinada; No obsoleto; Obsoleto funcional; Obsoleto
tecnológico; Obsoleto funcional y tecnológico.
UbicaciónEn ubicación; En tránsito; Con novedad de traslado.
ResponsabilidadConfirmado; Pendiente; Inconsistencia; Sin funcionario.
8  Procesos del negocio
8.1  P01. Importación y conciliación inicial
El operador selecciona el tipo de archivo, lo carga y revisa una previsualización. El sistema
conserva el original, extrae filas o documentos, normaliza únicamente valores de compa-
ración y propone coincidencias. Los registros pasan a una bandeja con estados Listo,
Incompleto, Duplicado, Conflicto o No reconocido. El usuario confirma individualmente o
por lote. Los errores de una fila no impiden procesar las demás.
Soporte Aulas de Software
Carrera 7 # 40B - 53 Piso 6 Edificio Sabio de Caldas, Bogotá
## Teléfono: 3239300 Ext. 1625
adminsalas@udistrital.edu.co
Página 7 de 27

Documento de Ingeniería de SoftwareVersión: 1.0
Laboratorios de Ingeniería Facultad de
## Ingeniería
## 03/11/2026
8.2  P02. Administración y verificación de activos
El sistema permite localizar elementos por placa, identificador interno, nombre, aula,
ubicación, estado o responsable. Una verificación física registra fecha, usuario, ubicación
observada, estados, observaciones y evidencia. Si difiere de la información vigente, se
genera una alerta para revisión sin eliminar el valor anterior.
8.3  P03. Sincronización con inventarios de profesores
Cada archivo recibido se registra como una instantánea versionada y de solo lectura aso-
ciada al profesor correspondiente. Al consultar una placa, el sistema busca coincidencias:
una coincidencia confirma al responsable; ninguna deja el elemento pendiente de con-
firmación; varias generan inconsistencia. La descripción oficial usada en el LAI se toma
literalmente de la fila coincidente.
8.4  P04. Generación del LAI
El usuario elige un aula y una fecha de corte. El sistema incluye todos los elementos
físicamente ubicados allí, tengan o no placa y tengan o no responsable confirmado. Para
elementos con placa y coincidencia oficial utiliza la descripción exacta del inventario del
profesor. Los datos faltantes quedan vacíos. Antes de exportar se muestra una validación
no bloqueante de pendientes y conflictos.
8.5  P05. Generación de hojas de vida
La hoja de vida aplica a elementos con placa, profesor responsable confirmado y condición
reparable. Se genera individualmente o en lote por aula a partir de la misma base de datos
utilizada por el LAI. La fotografía es obligatoria como dato esperado, pero su ausencia no
bloquea; el espacio queda vacío. Una fotografía puede reutilizarse para todos los elementos
similares cuando se haya asociado al tipo o grupo correspondiente.
8.6  P06. Movimiento interno entre ubicaciones
El encargado de origen selecciona los elementos que salen de una o varias ubicaciones bajo
su gestión y el aula o ubicación destino. Al iniciar, los elementos quedan En tránsito. El
encargado de destino confirma cada elemento. Los confirmados actualizan su ubicación; los
faltantes o incorrectos quedan Con novedad de traslado. La novedad la resuelve el encar-
gado de origen o un administrador. No se requiere formato firmado ni existe vencimiento
automático.
8.7  P07. Traspaso de responsabilidad entre profesores
El operador selecciona los elementos, el profesor que entrega y el que recibe. El traspaso
puede contener bienes ubicados en varios espacios. El sistema genera el formato Word
institucional para imprimir y firmar. Mientras no se cargue el documento firmado, el
traspaso queda pendiente y no cambia el responsable. La carga de la evidencia firmada
Soporte Aulas de Software
Carrera 7 # 40B - 53 Piso 6 Edificio Sabio de Caldas, Bogotá
## Teléfono: 3239300 Ext. 1625
adminsalas@udistrital.edu.co
Página 8 de 27

Documento de Ingeniería de SoftwareVersión: 1.0
Laboratorios de Ingeniería Facultad de
## Ingeniería
## 03/11/2026
aplica automáticamente el cambio a todos los elementos incluidos y conserva el documento
y la fecha.
8.8  P08. Baja de elementos
El usuario autorizado prepara el formato institucional de baja, adjunta la evidencia reque-
rida y confirma la operación. El elemento cambia a Dado de baja, deja de aparecer en el
inventario activo y permanece disponible en el histórico con sus documentos, movimientos
y observaciones. La baja representa la salida definitiva o disposición del bien.
8.9  P09. Gestión de bodega
El encargado registra la presentación del insumo, las unidades contenidas, el inventario
inicial vigente y las existencias. Al abrir una caja o presentación, el contenido se controla
por unidad. Por ejemplo, diez cajas de cincuenta unidades equivalen a quinientas unidades;
después de entregar siete quedan nueve cajas completas y cuarenta y tres unidades sueltas.
Un reabastecimiento suma lo recibido al saldo anterior y establece ese total como nuevo
inventario inicial para el cálculo porcentual.
8.10  P10. Entrega de insumos
La entrega registra insumo, cantidad solicitada, cantidad entregada, receptor, fecha y
observaciones. El receptor puede ser usuario Cosmos o persona externa; para esta última
se exige el nombre y se permiten identificación, dependencia y contacto. Se registra si
la entrega fue completa o presentó novedad. El aplicativo conserva la evidencia, pero no
implementa un flujo posterior para resolverla.
8.11  P11. Alertas y notificaciones
Una alerta representa una condición vigente que exige revisión o decisión; una notificación
representa un evento ocurrido. Las notificaciones son individuales según aulas, operaciones
o permisos del usuario y pueden existir mensajes globales. Deben priorizar conflictos
de placa, ubicación pendiente, novedades de traslado, documentos pendientes de firma,
inconsistencias de responsable y niveles críticos de bodega.
9  Requerimientos funcionales
Los requisitos se expresan con un identificador estable y un criterio verificable. La priori-
dad inicial es Obligatoria para todos los requisitos de esta línea base, salvo que se indique
expresamente una fase posterior.
9.1  Inventario general y activos
Soporte Aulas de Software
Carrera 7 # 40B - 53 Piso 6 Edificio Sabio de Caldas, Bogotá
## Teléfono: 3239300 Ext. 1625
adminsalas@udistrital.edu.co
Página 9 de 27

Documento de Ingeniería de SoftwareVersión: 1.0
Laboratorios de Ingeniería Facultad de
## Ingeniería
## 03/11/2026
Cuadro 4: Requisitos de inventario general
IDRequisitoCriterio de aceptación
RF-001   Registrar un elemento con nombre y
ubicación obligatorios; placa opcional.
El alta se completa sin placa y se
asigna un identificador interno
único.
RF-002   Impedir la repetición de una placa entre
elementos vigentes.
Una segunda alta o importación con
la misma placa se envía a conflicto y
no crea duplicidad silenciosa.
RF-003   Permitir elementos sin profesor
responsable.
El elemento se guarda con estado de
responsabilidad Sin funcionario.
RF-004   Mostrar los campos ausentes como
información no disponible sin bloquear
operaciones.
Consultas, movimientos y
exportaciones continúan; la
exportación deja el campo vacío.
RF-005   Consultar el inventario global con
búsqueda y filtros combinables.
Se filtra por placa, identificador,
nombre, ubicación, aula,
responsable y estados.
RF-006   Ofrecer vistas por aula, ubicación y
profesor responsable.
El mismo elemento aparece en las
vistas correspondientes sin crear
copias.
RF-007   Conservar observaciones cronológicas
por elemento.
Cada observación registra autor,
fecha, texto y vínculo opcional con
el proceso que la originó.
RF-008   Adjuntar evidencias a un elemento o
evento.
El archivo conserva tipo, fecha,
autor y relación, y puede
recuperarse posteriormente.
RF-009   Registrar verificaciones físicas.La verificación guarda ubicación
observada, estados, observaciones,
responsable de la revisión y fecha.
RF-010   Mantener historial de ubicación,
responsabilidad y estados.
Puede reconstruirse la secuencia
completa sin depender del valor
actual.
RF-011   Dar de baja sin borrar el registro.El elemento desaparece de activos,
pero permanece en histórico y
documentos.
RF-012   Identificar información pendiente de
depuración.
Existe una bandeja filtrable con
campo faltante, origen, severidad y
estado de revisión.
9.2  Inventarios oficiales de profesores
Soporte Aulas de Software
Carrera 7 # 40B - 53 Piso 6 Edificio Sabio de Caldas, Bogotá
## Teléfono: 3239300 Ext. 1625
adminsalas@udistrital.edu.co
Página 10 de 27

Documento de Ingeniería de SoftwareVersión: 1.0
Laboratorios de Ingeniería Facultad de
## Ingeniería
## 03/11/2026
Cuadro 5: Requisitos de responsabilidad oficial
IDRequisitoCriterio de aceptación
RF-013   Registrar profesores responsables como
personas independientes de los usuarios
## Cosmos.
El profesor puede existir sin
credenciales y conservar sus datos e
inventarios asociados.
RF-014   Importar cada inventario de profesor
como instantánea inmutable y
versionada.
El original, profesor, fecha de fuente
y fecha de carga quedan disponibles.
RF-015   Prohibir la edición de filas provenientes
del inventario oficial.
Las correcciones operativas se
registran aparte; la fuente
permanece intacta.
RF-016   Buscar una placa en todas las
instantáneas vigentes.
El resultado indica inventario,
profesor, descripción literal y
coincidencias encontradas.
RF-017   Confirmar automáticamente una única
coincidencia.
El elemento adopta al profesor como
responsable confirmado sin alterar
la fuente.
RF-018   Marcar pendiente cuando la placa no
aparece en ningún inventario.
Se genera alerta y el LAI deja vacíos
los datos oficiales no disponibles.
RF-019   Marcar inconsistencia cuando una placa
aparece en más de un inventario vigente.
Ningún responsable se escoge de
forma silenciosa y se genera tarea de
revisión.
RF-020   Aplicar precedencia temporal de un
traspaso firmado sobre una instantánea
anterior.
La consulta muestra al nuevo
responsable y conserva la
contradicción histórica explicada
por el traspaso.
RF-021   Presentar el inventario agrupado por
profesor.
La vista diferencia confirmados,
pendientes, inconsistentes y
elementos ya dados de baja.
9.3  LAI, hojas de vida y mantenimiento
Cuadro 6: Requisitos de formatos técnicos
IDRequisitoCriterio de aceptación
RF-022   Generar un LAI por aula con todos los
elementos físicamente ubicados allí.
El número de filas coincide con el
inventario activo del aula a la fecha
de corte.
RF-023   Usar en el LAI la descripción literal del
inventario oficial correspondiente a la
placa.
La celda exportada coincide
carácter por carácter con la fuente.
RF-024   Incluir en el LAI elementos sin placa o
sin responsable confirmado.
Se exportan y los campos no
disponibles quedan vacíos.
Soporte Aulas de Software
Carrera 7 # 40B - 53 Piso 6 Edificio Sabio de Caldas, Bogotá
## Teléfono: 3239300 Ext. 1625
adminsalas@udistrital.edu.co
Página 11 de 27

Documento de Ingeniería de SoftwareVersión: 1.0
Laboratorios de Ingeniería Facultad de
## Ingeniería
## 03/11/2026
IDRequisitoCriterio de aceptación
RF-025   Previsualizar inconsistencias antes de
exportar sin bloquear la generación.
El usuario ve pendientes y puede
descargar el formato de todos
modos.
RF-026   Determinar elegibilidad para hoja de
vida.
Solo se marca elegible si tiene placa,
responsable confirmado y es
reparable.
RF-027   Generar hojas de vida individuales o
masivas por aula.
Cada archivo corresponde a un
elemento elegible y usa la
información vigente.
RF-028   Compartir una fotografía entre
elementos similares.
Una imagen asociada al grupo
aparece en todas sus hojas de vida
sin duplicarla.
RF-029   Señalar fotografía faltante sin impedir la
hoja de vida.
La interfaz muestra el pendiente y el
espacio de la exportación queda
vacío.
RF-030   Registrar datos y eventos de
mantenimiento en la hoja de vida.
Se conserva fecha, tipo, descripción,
responsable, resultado y evidencia
disponible.
RF-031   Mantener la hoja de vida aunque el
elemento cambie de aula o responsable.
El historial permanece ligado al
elemento y la siguiente exportación
usa los datos vigentes.
RF-032   Validar que un formato exportado no
repita placas.
La validación identifica duplicados
antes de producir el lote final.
9.4  Movimientos internos
Cuadro 7: Requisitos de movimientos físicos
IDRequisitoCriterio de aceptación
RF-033   Permitir que solo el encargado de origen
o un administrador inicie un
movimiento.
Un usuario no asignado no puede
seleccionar elementos de esa aula.
RF-034   Permitir varios elementos y varias
ubicaciones de origen en una misma
operación.
El movimiento conserva el origen
individual de cada elemento y un
destino definido.
RF-035   Colocar los elementos en estado En
tránsito al iniciar.
No se atribuyen todavía al
inventario físico confirmado del
destino.
RF-036   Notificar al encargado del destino.La operación aparece en su bandeja
individual con todos los elementos
pendientes.
RF-037   Confirmar la recepción elemento por
elemento.
Nueve de diez elementos pueden
confirmarse sin cerrar
incorrectamente el décimo.
Soporte Aulas de Software
Carrera 7 # 40B - 53 Piso 6 Edificio Sabio de Caldas, Bogotá
## Teléfono: 3239300 Ext. 1625
adminsalas@udistrital.edu.co
Página 12 de 27

Documento de Ingeniería de SoftwareVersión: 1.0
Laboratorios de Ingeniería Facultad de
## Ingeniería
## 03/11/2026
IDRequisitoCriterio de aceptación
RF-038   Actualizar ubicación solo para
elementos confirmados.
Los confirmados pasan al destino
con fecha y usuario receptor.
RF-039   Registrar novedad sobre un elemento no
recibido o incorrecto.
El elemento queda Con novedad de
traslado, con observación
obligatoria.
RF-040   Resolver novedades por el encargado de
origen o administrador.
La resolución deja trazabilidad de
decisión, fecha y ubicación final.
RF-041   Mantener movimientos pendientes sin
vencimiento automático.
El registro permanece abierto hasta
su resolución explícita.
RF-042   No exigir documento firmado para el
movimiento interno.
El flujo se completa digitalmente
mediante confirmación de destino.
9.5  Traspasos de responsabilidad y bajas
Cuadro 8: Requisitos de traspasos y bajas
IDRequisitoCriterio de aceptación
RF-043   Crear un traspaso entre profesor que
entrega y profesor que recibe.
Ambos participantes quedan
identificados aunque no sean
usuarios Cosmos.
RF-044   Incluir varios elementos ubicados en
diferentes espacios.
El documento lista cada elemento
sin modificar su ubicación física.
RF-045   Generar el formato Word institucional
listo para imprimir y firmar.
El archivo mantiene estructura,
encabezados, campos y distribución
del modelo suministrado.
RF-046   Mantener el traspaso pendiente
mientras no exista evidencia firmada.
Consultas muestran el responsable
actual y el cambio propuesto por
separado.
RF-047   Cargar el documento firmado y aplicar
automáticamente el cambio.
Todos los elementos incluidos pasan
al profesor receptor en una
operación atómica.
RF-048   Evitar aplicación parcial de un traspaso
formal.
Ante error, no se actualiza ningún
elemento y se conserva el pendiente.
RF-049   Mantener el traspaso pendiente sin
vencimiento.
No se cancela ni aplica por tiempo
transcurrido.
RF-050   Crear una baja usando el formato
institucional.
El documento se genera con los
elementos y datos disponibles.
RF-051   Exigir confirmación autorizada y
evidencia antes de aplicar la baja.
Sin confirmación, el elemento
continúa vigente.
RF-052   Excluir bajas de vistas activas y
conservar su historia.
El elemento puede consultarse en
histórico con formato, evidencias y
trazabilidad.
Soporte Aulas de Software
Carrera 7 # 40B - 53 Piso 6 Edificio Sabio de Caldas, Bogotá
## Teléfono: 3239300 Ext. 1625
adminsalas@udistrital.edu.co
Página 13 de 27

Documento de Ingeniería de SoftwareVersión: 1.0
Laboratorios de Ingeniería Facultad de
## Ingeniería
## 03/11/2026
9.6  Bodega de insumos
Cuadro 9: Requisitos de bodega
IDRequisitoCriterio de aceptación
RF-053   Administrar insumos con las categorías
existentes en el archivo actual, sin crear
agrupaciones adicionales.
La importación conserva los
nombres de categoría aprobados.
RF-054   Registrar presentación y unidades
contenidas.
Un insumo puede manejar cajas,
paquetes o unidades con su factor
de conversión.
RF-055   Controlar unidades internas cuando una
presentación se abre.
El saldo distingue presentaciones
cerradas y unidades sueltas, y
mantiene el total normalizado.
RF-056   Registrar reabastecimientos.La cantidad recibida se suma al
saldo y el total resultante pasa a ser
el nuevo inventario inicial.
RF-057   Calcular disponibilidad porcentual
respecto al inventario inicial vigente.
Porcentaje igual a saldo
normalizado dividido por inventario
inicial normalizado por cien.
RF-058   Clasificar nivel de existencias.Disponible: mayor o igual a 70 %;
Bajo: 30 % a menor de 70 %;
Crítico: mayor de 0 % a menor de
## 30 %; Agotado: 0 %.
RF-059   Consolidar la alerta por categoría
usando unidades normalizadas.
No se recomienda compra si otras
marcas de la misma categoría
mantienen el total sobre el umbral.
RF-060   Mantener productos o marcas como
registros diferenciados.
Se conocen existencias por variante
y total de la categoría sin fusionar
categorías.
RF-061   Registrar ajustes de inventario con
motivo.
Cada ajuste exige observación,
usuario, fecha, saldo anterior y
nuevo saldo.
RF-062   Registrar una entrega con cantidad
solicitada y entregada.
El sistema descuenta solo la
cantidad efectivamente entregada.
RF-063   Permitir receptor Cosmos o persona
externa.
Para externo se exige nombre;
identificación, dependencia y
contacto son opcionales.
RF-064   Registrar confirmación de entrega
completa o con novedad.
La novedad exige observación y no
inicia un flujo de resolución interno.
RF-065   Impedir saldos negativos.Una entrega superior al saldo es
rechazada antes de confirmarse.
RF-066   Consultar kardex del insumo.Se listan ingresos, aperturas,
consumos, entregas y ajustes con
saldo resultante.
RF-067   Eliminar el concepto activo/inactivo
para disponibilidad de uso.
Todo insumo con existencia positiva
puede entregarse según permisos.
Soporte Aulas de Software
Carrera 7 # 40B - 53 Piso 6 Edificio Sabio de Caldas, Bogotá
## Teléfono: 3239300 Ext. 1625
adminsalas@udistrital.edu.co
Página 14 de 27

Documento de Ingeniería de SoftwareVersión: 1.0
Laboratorios de Ingeniería Facultad de
## Ingeniería
## 03/11/2026
IDRequisitoCriterio de aceptación
RF-068   Ignorar la lista histórica de trabajadores
del Excel.
Los responsables internos se
obtienen de usuarios Cosmos.
9.7  Importación y calidad de datos
Cuadro 10: Requisitos de importación
IDRequisitoCriterio de aceptación
RF-069   Importar LAI, inventarios de profesores,
hojas de vida, mantenimientos,
traspasos e inventario de bodega.
Cada tipo posee una plantilla de
lectura y conserva el archivo
original.
RF-070   Solicitar o detectar el tipo de fuente
antes de conciliar.
Ningún archivo se procesa con
reglas de otro tipo sin advertencia.
RF-071   Previsualizar hojas, columnas, filas
válidas y errores.
El usuario revisa el resultado antes
de confirmar cambios.
RF-072   Normalizar placas solo para
comparación.
Espacios y diferencias de formato no
impiden encontrar una coincidencia,
pero se conserva el valor original.
RF-073   Proponer coincidencias sin placa usando
nombre, ubicación, marca, serial y
código disponible.
La coincidencia aproximada nunca
se confirma automáticamente como
identidad definitiva.
RF-074   No sobrescribir silenciosamente
información vigente.
Toda diferencia relevante se
convierte en conflicto con ambas
fuentes visibles.
RF-075   Permitir importar filas incompletas.Se crea el registro posible y se envía
lo faltante a depuración.
RF-076   Procesar filas independientes.Un error no revierte filas válidas del
mismo archivo.
RF-077   Clasificar resultados de staging.Cada fila queda como Lista,
Incompleta, Duplicada, En conflicto
o No reconocida.
RF-078   Confirmar filas individualmente o por
lote.
Solo se consolidan las filas
seleccionadas y se registra quién
confirmó.
RF-079   Permitir Pendiente de ubicación
únicamente durante migración.
El alta manual no acepta ese valor;
la importación lo permite y genera
alerta.
RF-080   Aplicar reglas de precedencia
documentadas.
La pantalla de conflicto explica por
qué una fuente puede prevalecer
sobre otra.
RF-081   Conservar fecha, versión y procedencia
de cada dato importado.
Desde un campo puede consultarse
el archivo y fila que lo originaron.
Soporte Aulas de Software
Carrera 7 # 40B - 53 Piso 6 Edificio Sabio de Caldas, Bogotá
## Teléfono: 3239300 Ext. 1625
adminsalas@udistrital.edu.co
Página 15 de 27

Documento de Ingeniería de SoftwareVersión: 1.0
Laboratorios de Ingeniería Facultad de
## Ingeniería
## 03/11/2026
IDRequisitoCriterio de aceptación
RF-082   Evitar reimportaciones accidentales del
mismo archivo.
Una huella del archivo advierte
duplicidad y requiere decisión
explícita.
9.8  Exportaciones, alertas y auditoría
Cuadro 11: Requisitos transversales
IDRequisitoCriterio de aceptación
RF-083   Exportar cada formato en su tipo
original.
Los modelos Excel se producen en
Excel y los modelos Word en Word.
RF-084   Generar documentos individuales y
masivos.
El usuario selecciona uno, varios, un
aula o un conjunto filtrado.
RF-085   Mantener diseño institucional, códigos,
versiones y encabezados.
La comparación visual con la
plantilla aprobada no presenta
pérdida de estructura.
RF-086   Producir archivos listos para presentar
sin corrección manual.
No hay textos cortados, columnas
desbordadas ni imágenes
deformadas.
RF-087   Dejar vacíos los campos sin información
en formatos oficiales.
No se imprimen textos internos
como Información no disponible.
RF-088   Conservar una copia o referencia del
documento generado.
Se registra tipo, versión, filtros,
usuario, fecha y elementos incluidos.
RF-089   Mostrar alertas accionables separadas
de notificaciones de eventos.
La bandeja permite distinguir
condición pendiente y evento
informativo.
RF-090   Personalizar notificaciones por ámbito
del usuario.
El encargado recibe novedades de
sus aulas; el administrador puede
recibir las globales.
RF-091   Notificar cambios de ubicación,
solicitudes, confirmaciones y
documentos aplicados.
Cada evento relevante llega a los
usuarios relacionados.
RF-092   Alertar conflictos de placa, responsable,
ubicación y stock.
La alerta incluye causa, elementos
afectados y enlace al contexto.
RF-093   Marcar notificaciones como leídas sin
eliminar el evento.
El usuario controla su bandeja y el
historial permanece auditable.
RF-094   Auditar acciones críticas.Importaciones, confirmaciones,
movimientos, traspasos, bajas,
ajustes y permisos guardan actor,
fecha, valores anterior y nuevo.
RF-095   Impedir edición de auditoría desde la
interfaz.
Ningún rol puede modificar o borrar
eventos auditados.
Soporte Aulas de Software
Carrera 7 # 40B - 53 Piso 6 Edificio Sabio de Caldas, Bogotá
## Teléfono: 3239300 Ext. 1625
adminsalas@udistrital.edu.co
Página 16 de 27

Documento de Ingeniería de SoftwareVersión: 1.0
Laboratorios de Ingeniería Facultad de
## Ingeniería
## 03/11/2026
10  Reglas de negocio
Cuadro 12: Reglas de negocio consolidadas
IDRegla
RN-01La universidad es propietaria de los bienes; el profesor responsable es quien
figura administrativamente a cargo y la ubicación representa dónde se
encuentra físicamente el elemento.
RN-02Un aula tiene un encargado operativo que debe ser usuario activo de
Cosmos; ese encargado no equivale al profesor responsable de los bienes.
RN-03La placa puede faltar, pero si existe debe ser única entre elementos vigentes.
RN-04El identificador interno de un elemento sin placa nunca se imprime en
formatos oficiales.
RN-05La falta de información no bloquea el sistema; la interfaz señala el pendiente
y la exportación deja vacío el campo.
RN-06En el LAI, la descripción de un bien con placa debe coincidir exactamente
con el inventario oficial del profesor.
RN-07El LAI se construye por ubicación física del aula, no por responsable.
RN-08Una hoja de vida se habilita cuando el elemento tiene placa, profesor
confirmado y es reparable.
RN-09La fotografía puede compartirse entre elementos similares; su ausencia no
bloquea la exportación.
RN-10Un movimiento interno cambia ubicación, no profesor responsable.
RN-11Un traspaso formal cambia profesor responsable, no ubicación física.
RN-12El movimiento interno se aplica por elemento al confirmar el destino; el
traspaso formal se aplica completo al cargar el formato firmado.
RN-13Las novedades de movimiento interno son resueltas por el encargado de
origen o un administrador.
RN-14Los movimientos y traspasos pendientes no vencen automáticamente.
RN-15La baja elimina el bien del inventario activo, pero nunca de la historia.
RN-16Al abrir una presentación de bodega, sus unidades quedan disponibles para
control y entrega individual.
RN-17Tras un reabastecimiento, el nuevo inventario inicial es el saldo anterior más
la cantidad recibida.
RN-18Las alertas de bodega se calculan por porcentaje sobre el inventario inicial
vigente y por total normalizado de la categoría.
RN-19Las categorías se conservan como aparecen en la fuente aprobada; no se crea
una jerarquía nueva en esta versión.
RN-20Una entrega puede dirigirse a usuario Cosmos o externo, pero siempre
identifica nominalmente al receptor.
11  Requerimientos no funcionales
Soporte Aulas de Software
Carrera 7 # 40B - 53 Piso 6 Edificio Sabio de Caldas, Bogotá
## Teléfono: 3239300 Ext. 1625
adminsalas@udistrital.edu.co
Página 17 de 27

Documento de Ingeniería de SoftwareVersión: 1.0
Laboratorios de Ingeniería Facultad de
## Ingeniería
## 03/11/2026
Cuadro 13: Requerimientos no funcionales
IDAtributoRequisito medible
RNF-01   RendimientoLas consultas comunes paginadas deben responder
en menos de 2 segundos para el percentil 95 bajo
carga operativa esperada.
RNF-02   ImportaciónUn archivo de 10.000 filas debe preprocesarse y
presentar resultados en un máximo de 5 minutos,
informando progreso.
RNF-03   ExportaciónLa generación masiva debe ejecutarse como trabajo
controlado, mostrar estado y permitir descargar el
resultado sin bloquear la sesión.
RNF-04   IntegridadOperaciones que afecten varios registros, como un
traspaso firmado, deben ser transaccionales.
RNF-05   SeguridadToda ruta debe validar JWT, usuario activo, permiso
de módulo, acción y ámbito antes de procesar datos.
RNF-06   PrivacidadSolo se expondrán los datos personales necesarios
para identificar responsables y receptores.
RNF-07   AuditoríaLos eventos críticos deben ser inmutables desde la
interfaz y consultables por usuarios autorizados.
RNF-08   DisponibilidadEl sistema debe mantener una disponibilidad
mensual objetivo de 99,5 %, excluyendo
mantenimientos programados.
RNF-09   RespaldoLa base de datos y las evidencias deben respaldarse
diariamente, con restauración probada
periódicamente.
RNF-10   UsabilidadLos flujos críticos deben mostrar contexto,
validaciones claras, estado actual y siguiente acción
disponible.
RNF-11   AccesibilidadLa interfaz debe permitir navegación por teclado,
etiquetas comprensibles y contraste suficiente
conforme a WCAG 2.1 nivel AA como objetivo.
RNF-12   CompatibilidadEl frontend debe funcionar en las versiones vigentes
de Chrome, Edge y Firefox usadas
institucionalmente.
RNF-13   MantenibilidadEl backend se organizará como monolito modular
con dependencias explícitas y pruebas por módulo.
RNF-14   ObservabilidadErrores, tiempos, trabajos de
importación/exportación y fallos de integración
deben registrarse con identificador de correlación.
RNF-15   ArchivosLas cargas deben validar extensión, tamaño, firma de
contenido y malware conforme a la infraestructura
disponible.
RNF-16   TrazabilidadTodo dato importado debe conservar vínculo con el
archivo, versión, hoja y fila o sección de origen
cuando sea técnicamente posible.
Soporte Aulas de Software
Carrera 7 # 40B - 53 Piso 6 Edificio Sabio de Caldas, Bogotá
## Teléfono: 3239300 Ext. 1625
adminsalas@udistrital.edu.co
Página 18 de 27

Documento de Ingeniería de SoftwareVersión: 1.0
Laboratorios de Ingeniería Facultad de
## Ingeniería
## 03/11/2026
IDAtributoRequisito medible
RNF-17   RecuperaciónUn fallo parcial no debe dejar saldos negativos,
responsables aplicados parcialmente ni movimientos
sin estado coherente.
RNF-18   Calidad documentalLos formatos generados deben superar pruebas
automáticas de campos y una comparación visual
contra la plantilla aprobada.
12  Arquitectura del sistema
12.1  Decisión arquitectónica
El sistema se implementará como un monolito modular. Existirá una única aplicación
backend desplegable, dividida en módulos de negocio con límites claros. Esta decisión
reduce la complejidad operativa inicial, mantiene transacciones consistentes entre inven-
tario, movimientos y documentos, y permite evolucionar cada módulo sin introducir la
sobrecarga de microservicios.
## Frontend Cosmos
compartido
API Inventarios
NestJS
PostgreSQL
## Prisma
## Almacenamiento
de evidencias
## HTTP/JSON + JWT
12.2  Tecnologías acordadas
Runtime y lenguaje: Node.js con TypeScript.
Framework backend: NestJS.
Base de datos: PostgreSQL.
Acceso a datos y migraciones: Prisma.
Integración: API HTTP/JSON consumida por el frontend general de Cosmos.
Autenticación: JWT emitido o validado conforme al mecanismo común de Cosmos.
Documentos: motores de lectura y generación compatibles con XLSX, DOCX y PDF
según cada fuente o plantilla.
12.3  Módulos internos propuestos
Cuadro 14: Módulos del monolito
MóduloResponsabilidad
Identidad e
integración Cosmos
Contexto de usuario, permisos y alcance por aula.
Soporte Aulas de Software
Carrera 7 # 40B - 53 Piso 6 Edificio Sabio de Caldas, Bogotá
## Teléfono: 3239300 Ext. 1625
adminsalas@udistrital.edu.co
Página 19 de 27

Documento de Ingeniería de SoftwareVersión: 1.0
Laboratorios de Ingeniería Facultad de
## Ingeniería
## 03/11/2026
MóduloResponsabilidad
ActivosElementos, placas, atributos, estados, observaciones y
evidencias.
UbicacionesAulas, laboratorios, bodega y asignación de encargados.
Responsables oficiales  Profesores e instantáneas de inventarios oficiales.
ConciliaciónCoincidencias, conflictos, precedencia y depuración.
LAI y hojas de vida    Reglas, elegibilidad y generación documental.
Movimientos internos   Tránsito, confirmación por elemento y novedades.
Traspasos y bajasFlujos formales, firmas, aplicación y conservación histórica.
BodegaPresentaciones, unidades, reabastecimientos, entregas, kardex
y alertas.
ImportacionesCarga, extracción, staging, validación y consolidación.
DocumentosPlantillas, versiones, generación y almacenamiento.
NotificacionesAlertas vigentes, eventos individuales y avisos globales.
AuditoríaRegistro inmutable de acciones críticas.
12.4  Reglas de dependencia
Los módulos exponen servicios internos definidos y no acceden directamente a las tablas de
otros módulos. Las operaciones transversales se coordinan mediante servicios de aplicación
y transacciones de base de datos. Los trabajos largos de importación y exportación se
modelan como procesos asíncronos dentro del mismo despliegue, con persistencia de estado
para reintento seguro.
13  Modelo conceptual de datos
Cuadro 15: Entidades principales
EntidadDescripción
ElementoBien o recurso inventariable con identificador interno, placa
opcional, nombre y atributos técnicos.
UbicaciónEspacio físico válido; incluye aula, laboratorio, bodega u otro
tipo autorizado.
AsignaciónUbicación   Intervalo histórico que relaciona elemento y ubicación.
ProfesorResponsable   Persona que puede figurar a cargo en inventario oficial o
traspaso.
AsignaciónResponsable Intervalo histórico de responsabilidad, fuente y estado de
verificación.
InventarioProfesorInstantánea versionada del archivo oficial recibido.
FilaInventarioProfesor  Registro inmutable con placa, descripción literal y demás datos
de fuente.
VerificaciónEvidencia de revisión física y estados observados.
ObservaciónNota cronológica asociada a elemento, traslado, importación u
otra operación.
Soporte Aulas de Software
Carrera 7 # 40B - 53 Piso 6 Edificio Sabio de Caldas, Bogotá
## Teléfono: 3239300 Ext. 1625
adminsalas@udistrital.edu.co
Página 20 de 27

Documento de Ingeniería de SoftwareVersión: 1.0
Laboratorios de Ingeniería Facultad de
## Ingeniería
## 03/11/2026
EntidadDescripción
HojaVidaIdentidad documental del elemento y sus datos técnicos
consolidados.
MantenimientoEvento técnico de diagnóstico, reparación o revisión.
MovimientoInternoOperación de cambio físico con origen, destino y estados por
elemento.
TraspasoResponsabilidadCambio formal entre profesores, documento generado y
evidencia firmada.
BajaSalida definitiva del inventario activo y evidencia asociada.
InsumoProducto de bodega con categoría, marca, presentación y
factor de unidades.
MovimientoBodegaIngreso, apertura, consumo, entrega o ajuste que modifica
existencias.
EntregaInsumoCabecera, receptor, cantidades, confirmación y observaciones.
ImportaciónArchivo fuente, tipo, huella, versión, estado y responsable.
RegistroStagingFila extraída, resultado, candidatos, errores y decisión de
consolidación.
DocumentoGenerado   Formato, versión, parámetros, fecha, autor y ubicación del
archivo.
AlertaCondición activa que requiere revisión.
NotificaciónEvento dirigido a uno o varios usuarios.
EventoAuditoríaActor, acción, recurso, valores previo y posterior, fecha y
correlación.
13.1  Restricciones de integridad
La placa normalizada es única entre elementos vigentes cuando no sea nula.
Un elemento dado de baja no puede iniciar nuevos movimientos o traspasos.
Una asignación vigente de ubicación no puede solaparse con otra para el mismo ele-
mento.
Un movimiento confirmado conserva origen y destino; no se reescribe retroactivamente.
Los saldos de bodega se derivan de movimientos confirmados y nunca pueden ser nega-
tivos.
Los inventarios de profesores y sus filas son inmutables después de su publicación in-
terna.
Un documento firmado solo puede aplicar una vez el traspaso al que pertenece.
14  Usuarios, permisos y alcance
Los permisos seguirán el mecanismo general de Cosmos. Al crear o editar un usuario, el
administrador podrá habilitar el módulo de Inventarios y conceder acciones específicas.
Los permisos se evalúan junto con el ámbito asignado: un usuario puede tener capacidad
de mover elementos, pero solo desde las aulas bajo su responsabilidad.
Soporte Aulas de Software
Carrera 7 # 40B - 53 Piso 6 Edificio Sabio de Caldas, Bogotá
## Teléfono: 3239300 Ext. 1625
adminsalas@udistrital.edu.co
Página 21 de 27

Documento de Ingeniería de SoftwareVersión: 1.0
Laboratorios de Ingeniería Facultad de
## Ingeniería
## 03/11/2026
Cuadro 16: Matriz mínima de permisos
AcciónÁmbitoObservación
Consultar inventarioGlobal o aulas    Puede restringirse por aulas asignadas.
Crear o editar
elemento
Global o aulas    No permite alterar fuentes oficiales.
Verificar inventarioAulasRequiere asignación o permiso global.
Iniciar movimientoAula de origen    Encargado del origen o administrador.
Confirmar movimiento   Aula de destino   Encargado del destino o administrador.
Resolver novedadAula de origen    Encargado del origen o administrador.
Gestionar inventarios
de profesor
GlobalImporta y concilia; nunca edita la fuente.
Generar documentosPor tipoLAI, hoja de vida, traspaso o baja pueden
autorizarse por separado.
Aplicar traspaso
firmado
## Global
autorizado
Requiere archivo firmado.
Aplicar bajaGlobal
autorizado
Requiere evidencia y confirmación.
Gestionar bodegaBodegaIngresos, entregas, ajustes y consultas
pueden separarse.
Administrar permisos    GlobalSolo administrador de Cosmos.
Consultar auditoríaGlobal
autorizado
Acceso de solo lectura.
15  Interfaz, alertas y experiencia operativa
La pantalla principal presentará indicadores útiles para tomar decisiones: elementos pen-
dientes de ubicación, placas con conflicto, traspasos esperando firma, movimientos en
tránsito, novedades sin resolver, elementos elegibles sin fotografía y categorías de bodega
en estado Bajo, Crítico o Agotado. Ningún indicador sustituye la consulta detallada ni
oculta los registros incompletos.
Las notificaciones se dirigirán a quienes tengan relación con la operación. Un encargado de
destino recibirá solicitudes de confirmación; el de origen recibirá novedades; los usuarios
con permisos de bodega recibirán alertas de stock; un administrador podrá recibir eventos
globales. Cada aviso debe enlazar al registro y explicar la acción esperada.
16  Estrategia de migración
## 16.1  Fases
- Inventariar y clasificar todos los archivos disponibles, conservando copia íntegra.
- Configurar ubicaciones, usuarios Cosmos, encargados y profesores conocidos.
- Importar inventarios oficiales de profesores como instantáneas de referencia.
- Importar LAI y verificaciones físicas para establecer ubicación y existencia operativa.
Soporte Aulas de Software
Carrera 7 # 40B - 53 Piso 6 Edificio Sabio de Caldas, Bogotá
## Teléfono: 3239300 Ext. 1625
adminsalas@udistrital.edu.co
Página 22 de 27

Documento de Ingeniería de SoftwareVersión: 1.0
Laboratorios de Ingeniería Facultad de
## Ingeniería
## 03/11/2026
- Incorporar hojas de vida, mantenimientos, traspasos y bajas históricas.
- Importar bodega, normalizar presentaciones y validar saldos de apertura.
- Resolver conflictos de placa y ubicación por lotes priorizados.
- Ejecutar exportaciones de prueba y comparar contra los formatos actuales.
- Establecer fecha de corte; a partir de ella, toda novedad se registra en el aplicativo.
16.2  Principio de continuidad
La migración no exige completar todos los campos antes de usar el sistema. La información
disponible se incorpora, se identifica su procedencia y se abre una ruta de depuración
progresiva. Los datos incompletos no deben convertirse en datos inventados ni forzar
recaptura manual de todo el inventario.
17  Criterios de aceptación del producto
## Consejo
- Es posible importar los archivos existentes sin perder el original y sin que una
fila errónea bloquee las demás.
- Una placa nunca produce dos elementos activos sin que el sistema lo identifique
como conflicto.
- El LAI de un aula contiene exactamente los elementos físicamente vigentes en
esa aula y usa la descripción literal del inventario del profesor cuando existe
coincidencia.
- Los campos faltantes se muestran como pendientes dentro del aplicativo y salen
vacíos en los formatos oficiales.
- Un elemento sin placa puede operar normalmente y su identificador interno no
aparece en documentos institucionales.
- Las hojas de vida se generan por elemento elegible y en lote por aula, conservando
historial después de movimientos o traspasos.
- Nueve de diez elementos de un movimiento pueden confirmarse, mientras el res-
tante queda con novedad a cargo del origen.
- Un traspaso de profesor no cambia responsables antes de cargar el documento
firmado y se aplica completo después de hacerlo.
- Una baja retira el elemento de los activos sin destruir su historia ni evidencias.
- La apertura y consumo de una caja mantienen saldos correctos en presentaciones
cerradas, unidades sueltas y total normalizado.
- Las alertas de bodega se calculan con el inventario inicial del último reabasteci-
miento y el total de la categoría.
- Los archivos Excel y Word generados conservan su tipo y quedan listos para
presentar, sin correcciones manuales de contenido o maquetación.
- Los permisos impiden actuar fuera de las aulas o acciones autorizadas, excepto
al administrador.
- Toda operación crítica puede reconstruirse mediante la auditoría y los documen-
tos conservados.
Soporte Aulas de Software
Carrera 7 # 40B - 53 Piso 6 Edificio Sabio de Caldas, Bogotá
## Teléfono: 3239300 Ext. 1625
adminsalas@udistrital.edu.co
Página 23 de 27

Documento de Ingeniería de SoftwareVersión: 1.0
Laboratorios de Ingeniería Facultad de
## Ingeniería
## 03/11/2026
18  Plan de desarrollo sugerido
El desarrollo del Sistema de Gestión de Inventarios será realizado por un equipo de ocho
integrantes. Para permitir que las funcionalidades avancen de manera paralela, el equipo
se organizará inicialmente en cuatro frentes de trabajo. La distribución seguirá el esquema
2 + 3 + 2 + 1 utilizado en los demás proyectos del ecosistema Cosmos.
18.1  Organización del equipo
FrentePersonas Responsabilidad inicial
Frontend e
integración
visual
2Construcción de las pantallas, navegación, formularios,
tablas, búsquedas, alertas, carga de archivos y conexión
progresiva con las APIs. Este frente reutilizará el
frontend general de Cosmos y podrá trabajar
inicialmente con datos simulados una vez se definan los
contratos de los servicios.
Núcleo de
activos y
documentos
3Desarrollo del inventario general, ubicaciones, estados,
observaciones, responsables, inventarios oficiales de
profesores, conciliación por placa, LAI, hojas de vida y
mantenimiento. Este frente definirá los contratos
comunes para consultar y actualizar los elementos.
## Módulos
paralelos
2Un integrante trabajará inicialmente en movimientos
internos, traspasos de responsabilidad y bajas. El otro
trabajará en bodega, reabastecimientos, apertura de
presentaciones, consumo por unidades y entregas.
Aunque comiencen en módulos distintos, ambos
conformarán un mismo frente, realizarán revisión
cruzada y se apoyarán durante las pruebas e
integración.
## Plataforma,
datos e
integración
1Configuración de NestJS, PostgreSQL y Prisma;
integración con la autenticación y los permisos de
Cosmos; almacenamiento de archivos; auditoría;
notificaciones; importaciones; exportaciones; y
definición de convenciones comunes. También apoyará
a los demás frentes cuando una dependencia técnica
bloquee su integración.
Cuadro 17: Distribución inicial de los ocho integrantes.
La distribución es inicial y podrá ajustarse al finalizar cada iteración. Los integrantes
podrán trasladarse hacia importaciones, generación documental, pruebas o integración
cuando un frente termine sus funcionalidades prioritarias o cuando otro concentre una
carga de trabajo mayor.
Soporte Aulas de Software
Carrera 7 # 40B - 53 Piso 6 Edificio Sabio de Caldas, Bogotá
## Teléfono: 3239300 Ext. 1625
adminsalas@udistrital.edu.co
Página 24 de 27

Documento de Ingeniería de SoftwareVersión: 1.0
Laboratorios de Ingeniería Facultad de
## Ingeniería
## 03/11/2026
18.2  Desarrollo paralelo
Las siguientes actividades pueden comenzar simultáneamente siempre que se definan pre-
viamente los contratos de API y las entidades compartidas:
el frontend puede construirse con datos simulados y sustituirlos progresivamente por
las respuestas de la API real;
la bodega de insumos puede desarrollarse de forma independiente del inventario de
activos;
los movimientos físicos, traspasos y bajas pueden implementar sus flujos utilizando el
contrato acordado para consultar y actualizar elementos;
la autenticación, los permisos, la carga de archivos, la auditoría y las notificaciones
pueden construirse como componentes transversales;
la recepción y el versionamiento de inventarios oficiales de profesores pueden comenzar
de manera independiente;
el área temporal de importación, sus validaciones y la clasificación de inconsistencias
pueden desarrollarse antes de completar todos los módulos de destino;
las plantillas de exportación pueden prepararse y probarse con datos simulados mientras
se completa el núcleo del inventario.
Las dependencias funcionales principales que deben respetarse son:
Elemento y ubicación→ Inventario oficial del profesor→ LAI y hoja de vida
Elemento existente→ Movimiento, traspaso o baja→ Actualización del inventario e
historial
Por lo anterior, durante la primera iteración el frente del núcleo deberá definir como mí-
nimo las estructuras de elemento, ubicación, profesor responsable, estados, observaciones
e inventario oficial. Estas definiciones no requieren que toda la lógica se encuentre ter-
minada, pero sí deben quedar estables como contratos para evitar que los demás frentes
desarrollen integraciones incompatibles.
18.3  Coordinación entre frentes
Cada funcionalidad deberá especificar antes de su desarrollo la ruta, método HTTP, datos
de entrada, estructura de respuesta, códigos de error y permisos requeridos. Los cambios
en contratos compartidos deberán comunicarse a todos los frentes y actualizarse antes de
integrar el código.
Los integrantes del frente de módulos paralelos realizarán revisión cruzada entre bodega
y movimientos. Las modificaciones del núcleo o de plataforma deberán ser revisadas por
una persona de otro frente cuando afecten contratos, permisos o estructuras compartidas.
18.4  Secuencia general de construcción
Soporte Aulas de Software
Carrera 7 # 40B - 53 Piso 6 Edificio Sabio de Caldas, Bogotá
## Teléfono: 3239300 Ext. 1625
adminsalas@udistrital.edu.co
Página 25 de 27

Documento de Ingeniería de SoftwareVersión: 1.0
Laboratorios de Ingeniería Facultad de
## Ingeniería
## 03/11/2026
Cuadro 18: Fases de construcción
FaseEnfoqueResultado
1Contratos y baseProyecto NestJS, PostgreSQL, Prisma,
autenticación Cosmos, permisos, entidades
compartidas y contratos de API.
2Desarrollo paraleloFrontend con datos simulados, núcleo de activos,
flujos de movimientos, bodega e importadores en
construcción simultánea.
3Integración funcional    Conexión del frontend con las APIs, conciliación
por placa, formatos oficiales, movimientos,
traspasos, bajas y entregas.
4Migración y pilotoCarga de archivos reales, resolución de
inconsistencias, exportación de formatos y prueba
controlada con aulas y usuarios seleccionados.
5EstabilizaciónCorrección de incidencias, seguridad,
rendimiento, respaldo, documentación y criterios
de aceptación.
Cada fase debe cerrar con pruebas, integración del código, validación con archivos reales
y demostración al responsable funcional. La migración y los formatos oficiales deberán
probarse desde las primeras iteraciones porque concentran la mayor variabilidad de datos
y diseño.
19  Riesgos y mitigaciones
Cuadro 19: Riesgos principales
RiesgoImpactoMitigación
Variación entre archivos
históricos
Lecturas incompletas o
columnas desplazadas
Detectores por tipo,
previsualización, staging y
pruebas con todas las variantes
disponibles.
Placas duplicadas o mal
escritas
Asignación incorrecta de
responsabilidad
Normalización para
comparación, conflictos
explícitos y prohibición de
sobrescritura silenciosa.
Plantillas institucionales
cambian
## Exportaciones
desactualizadas
Versionar plantillas y asociar
cada documento a la versión
usada.
Datos incompletosBloqueo de la migraciónModelo tolerante a nulos,
pendientes visibles y depuración
progresiva.
Soporte Aulas de Software
Carrera 7 # 40B - 53 Piso 6 Edificio Sabio de Caldas, Bogotá
## Teléfono: 3239300 Ext. 1625
adminsalas@udistrital.edu.co
Página 26 de 27

Documento de Ingeniería de SoftwareVersión: 1.0
Laboratorios de Ingeniería Facultad de
## Ingeniería
## 03/11/2026
RiesgoImpactoMitigación
Confusión entre
ubicación y responsable
## Movimientos
administrativos incorrectos
Procesos, estados y permisos
separados para traslado físico y
traspaso formal.
Descuadres en bodegaDecisiones de compra
erróneas
Kardex inmutable, unidades
normalizadas, ajustes
justificados y conteos
periódicos.
Archivos firmados o
evidencias inaccesibles
Pérdida de trazabilidadAlmacenamiento respaldado,
metadatos y validación de
integridad.
Permisos excesivosCambios fuera del ámbito
del usuario
Autorización por acción y aula,
pruebas de seguridad y
auditoría.
20  Trazabilidad de decisiones confirmadas
Se adopta monolito modular; no se exige arquitectura hexagonal.
Se mantienen Node.js, TypeScript, NestJS, PostgreSQL y Prisma como tecnologías
coherentes con el ecosistema.
LAI y hoja de vida comparten la misma base de información, aunque uno sea por aula
y la otra por elemento.
La ubicación es obligatoria para altas manuales; durante migración puede quedar pen-
diente con alerta.
Los inventarios de profesores se leen y versionan, pero no se modifican.
Los movimientos entre aulas y los traspasos entre profesores son procesos diferentes.
La recepción parcial por elemento aplica a movimientos internos, no a traspasos forma-
les.
Las entregas de bodega permiten receptores externos y registran entrega completa o
con novedad.
Las categorías de bodega no se reagruparán en esta versión.
Los formatos conservan su tipo original y deben quedar listos para presentar.
21  Aprobación y próximos pasos
Esta versión constituye la línea base para elaborar historias de usuario, casos de prueba,
prototipos de interfaz, modelo lógico y plan detallado de entregas. Cualquier cambio
posterior debe registrarse con versión, fecha, motivo y requisitos afectados.
Soporte Aulas de Software
Carrera 7 # 40B - 53 Piso 6 Edificio Sabio de Caldas, Bogotá
## Teléfono: 3239300 Ext. 1625
adminsalas@udistrital.edu.co
Página 27 de 27