# Revisión completa de la semana 1 de Plataforma

Fecha: 05/11/2026. Alcance: secciones 1 y 2, más identidad de sección 3 compartida con semana 2. La revisión anterior de monolito cubría solamente 1.3.

Se encontraron 15 casillas pendientes. Se corrigieron tres que ya cuentan con implementación/evidencia: definición de variables, autorización por tipo documental y administrador con alcance global. Permanecen 6 casillas de la semana 1 estricta y 6 del bloque compartido de identidad. Las reglas generales de sección 0 son criterios transversales y no se cuentan como entregables independientes de semana 1.

## Inventario y estado

| Apartado | Tarea | Estado y trabajo restante |
| --- | --- | --- |
| 1.1 | Variables de conexión, servidor, frontend, JWT y archivos | X. .env.example y validateEnvironment definen las variables. Conectar valores oficiales Cosmos es un pendiente de 3.1, no una ausencia de variables. |
| 1.1 | CORS del frontend Cosmos | Pendiente de origen oficial. La restricción configurable y comprobación HTTP ya funcionan; frontend local declara puerto 3001. |
| 1.2 | Respuesta, paginación, orden y filtros | Pendiente. Existe PaginaResultado/enteroPositivo y frontend tiene protocolo tipado; aún conviven listados como arrays y respuestas paginadas. Puede avanzarse con inventario/homologación compatible de endpoints y cerrar el acuerdo entre frentes. |
| 1.2 | Fechas, zonas, enums y cantidades | Pendiente. Hay timestamptz y convenciones documentadas; faltan homologación de validadores y contrato definitivo en consumidores. Se puede trabajar en esa homologación; no corresponde declararlo bloqueado solo por falta de reunión. |
| 1.3 | Estructura de dominio aprobada | Pendiente de aprobación explícita entre frentes. Catálogo, interfaces, superficies y composición están implementados/verificados. |
| 2 | Seed de permisos, tipos y datos técnicos | Pendiente de definir el alcance restante. Los 20 permisos están en el seed, en el código consumidor y en la base. Los estados enumerados se definen mediante migraciones. Confirmar catálogos técnicos adicionales y su propietario antes de sembrar categorías/datos institucionales. |
| 2 | Índices iniciales acordados | Pendiente de validación entre frentes. Los índices requeridos existen y se publican con comprobador reproducible; no falta crearlos nuevamente. El chequeo no acredita rendimiento ni acuerdo funcional. |
| 3.1 | Emisor, firma, claims y renovación Cosmos | Pendiente externo: contrato/configuración oficial y política de renovación. Existe verificación JWKS/firma/emisor/audiencia. |
| 3.1 | Token y usuario activo | Parcial. JWT se verifica; CosmosJwtService no comprueba estado activo ni consulta una fuente oficial de estado. Falta implementar esa comprobación una vez definida su fuente/claim. |
| 3.1 | Guard de acceso al aplicativo | Falta implementación. Definir cuál asignación o claim acredita acceso a Inventarios. Permiso de acción y acceso al aplicativo son controles que el contrato debe describir expresamente. |
| 3.2 | Generación de cada tipo documental | X en autorización: permisos de los cuatro tipos y controles de ámbito/global existentes. Aceptación del formato permanece en sección 9. |
| 3.2 | Traspaso firmado y baja | Parcial. Administración global y permisos específicos implementados; falta política/implementación de alcance delegado para otros perfiles. |
| 3.2 | Consultar auditoría y administrar permisos | Parcial. GET /auditoria protegido existe; falta el flujo de administración/asignaciones en Cosmos. El seed local no asigna permisos a usuarios. |
| 3.3 | Sin token, token inválido, usuario inactivo | Parcial. Hay evidencia HTTP y verificaciones JWT previas. Falta el caso de usuario inactivo, cuyo control de producción aún no está implementado. |
| 3.3 | Administrador con alcance global | X. Reportes globales comprueban administrador autorizado y rechazo del lector, con identidad de control. La aceptación oficial JWT sigue en 3.1. |

## Falta real corregida en esta revisión

ReportesOperativosController exponía sus dos rutas sin guards. Se añadieron CosmosJwtGuard, PermisosGuard y AdministradorGlobalGuard. Movimientos exige INVENTARIO_CONSULTAR y Bodega exige BODEGA_CONSULTAR. Los resúmenes son globales; los lectores delegados requieren un contrato de agregación por ámbito antes de acceder a estos totales.

Las rutas y DTO se mantienen. Con Cosmos activo, se comprobaron 401 sin token/token inválido, 403 sin permiso, 403 para lector no administrador y 200 para administrador sin ámbitos asignados. El smoke sustituye el verificador de identidad; no acredita JWKS, usuario activo ni asignaciones oficiales Cosmos.

## Evidencia reproducible

- `npm run build` y `npm run lint`: correctos; arquitectura de 139 archivos comprobada.
- `npm run verify:week1-catalogs`: solo lectura de código/catálogos PostgreSQL. Resultado: 20 permisos definidos, 20 utilizados literalmente y los 20 presentes en base; 8 prefijos válidos de índices.
- `node scripts/verify-import-adapters.cjs`: smoke con Nest, PostgreSQL, worker y almacenamiento reales en recursos temporales. Incluye los casos HTTP de reportes y CORS: el origen configurado recibe Access-Control-Allow-Origin; uno diferente no lo recibe. Las denegaciones de autenticación se ejercitan con verificador de identidad sustituido.

Los prefijos comprobados son: Elemento(placaNormalizada), Elemento(ubicacionActualId), AsignacionResponsable(profesorResponsableId,vigenteHasta), Trabajo(estado,creadoEn), Trabajo(autorId,creadoEn), Notificacion(destinatarioId,creadoEn), NotificacionLectura(usuarioId,leidaEn) y MovimientoBodega(insumoId,creadoEn).

No se ejecutaron pruebas unitarias, no se añadieron migraciones y el verificador de catálogos no modifica la base configurada.

## Orden para continuar

1. Homologar convenciones HTTP y validadores con compatibilidad para los consumidores existentes; documentar por endpoint las excepciones actuales.
2. Precisar catálogos técnicos restantes y cerrar la matriz de índices/responsabilidades con los frentes usando la evidencia disponible.
3. Obtener contrato de identidad: fuente de estado activo, asignación a Inventarios, renovación, emisor/audiencia/JWKS y origen oficial.
4. Implementar usuario activo, acceso al aplicativo y alcance delegado; completar las comprobaciones de autenticación y la integración de administración de permisos.

La semana 1 no está cerrada. Esta matriz evita presentar cada casilla como una ausencia de código o, en el extremo opuesto, considerar toda integración terminada porque existen componentes comunes.
