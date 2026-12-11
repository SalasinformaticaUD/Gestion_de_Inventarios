# 12. Integración de servicios comunes y protección de rutas

Primera tanda de sección 10 de Plan 04. Alcance: implementación técnica sobre el contrato JWT actual; no acredita aceptación institucional de Cosmos ni cierra los pendientes de identidad de sección 3.

## Servicios compartidos

| Capacidad | Integración vigente |
| --- | --- |
| Persistencia | PrismaModule global proporciona PrismaService; comandos compuestos comparten TransactionClient mediante contratos públicos. No se crean clientes alternos en los dominios. |
| Archivos | StorageService centraliza contenido físico, validación, metadatos y descargas. Los dominios consultan asociaciones por Prisma en su transacción. La lectura directa del renderizador LAI se limita a plantillas estáticas versionadas, no archivos del usuario. |
| Auditoría | AuditService y EventosModulosParalelosService registran operaciones de negocio; se completó creación de categorías, edición de insumos, grupos/fotografías, preparación documental y asociación de evidencias de traspasos/bajas y resolución administrativa de alertas. Registro y cambio comparten transacción. |
| Identidad y actor | CosmosJwtGuard y los guards comunes protegen los controladores; cuerpoConActor centraliza la identidad para comandos. Bodega, entregas y movimientos toman el actor autenticado; ActorActualGuard rechaza la suplantación incluso para administrador. |
| Errores HTTP | configureApp aplica HttpExceptionFilter, correlación y validación compartidos a toda la aplicación. El smoke comprueba code y correlationId en rechazos HTTP. |

Los módulos exclusivamente de consulta no necesitan escribir auditoría ni inyectar almacenamiento sin una operación que los use. Los procesos internos de importación conservan su evento de consolidación y procedencia. Los proveedores comunes permanecen únicos; no se agregaron migraciones.

## Ámbitos y guards

- Inventario, hojas de vida, mantenimiento, LAI, evidencias y grupos: permisos de acción y ámbito del aula/recurso, evaluado en servicios.
- Movimientos internos: consultas restringidas a origen o destino autorizado. Un lector del origen recibe solo sus detalles; el destino recibe todos los detalles necesarios para recepción. Un usuario ajeno obtiene listado vacío y detalle 404. Creación exige todos los orígenes y destino; confirmación/resolución conservan sus validaciones de ámbito.
- Bodega y entregas: permiso de acción y BodegaAmbitoGuard para BODEGA.
- Profesores, inventarios oficiales, conciliación, traspasos/bajas, reportes globales, auditoría, alertas y administración de plantillas: administración global; permisos de acción adicionales donde corresponden. No se inventó una delegación que todavía no tiene contrato.
- Importaciones: administración global y autor del lote, conforme a su servicio.
- Documentos/archivos: permiso dinámico según tipo y autor/recurso; documentos también comprueban aulas. Estos permisos se resuelven en servicio/controlador y no siempre por metadata RequierePermisos.
- Trabajos, notificaciones y sesión: autor, destinatario o identidad autenticada.
- Únicamente raíz y health son públicos técnicos. Swagger es documentación técnica del framework.

route-scopes.json exige una política por controlador; el smoke descubre los handlers reales por metadata Nest, comprueba JWT en cada ruta funcional y guard de permisos cuando existe metadata de acción. Falla ante controladores sin política o entradas obsoletas. El inventario generado contiene ruta, verbo, guards, permisos y ámbito; una política declarada no sustituye los filtros del servicio ni demuestra por sí sola autorización por recurso.

Producción exige COSMOS_AUTH_REQUIRED=true. El modo sin autenticación sigue disponible para desarrollo explícito; no se debe interpretar como un despliegue protegido.

## Evidencia reproducible

- npm run build y npm run lint: correctos; arquitectura de 140 archivos de producción, dos dominios, sin ciclos ni accesos privados detectados.
- npm run verify:integration-routes: 117 rutas (2 públicas técnicas), tokens ausentes/inválidos, rechazo por permisos/global, filtros de movimientos por aula, BODEGA, actor JWT, auditoría de grupo, preparación de traspaso/baja, antes/después de insumos y bloqueo de producción sin autenticación.
- node scripts/verify-document-generation.cjs: flujo documental completo correcto, incluidos almacenamiento, generación y permisos de descarga.
- node scripts/verify-platform-transactions.cjs: cuatro suites de integración PostgreSQL, ocho casos correctos.

Las comprobaciones usan esquemas temporales con migraciones reales e identidades de control sustituidas, sin afirmar validación del emisor oficial. No se ejecutaron pruebas unitarias. El inventario completo está en 12-inventario-rutas.json.

## Pendientes externos conservados

Usuario activo, acceso al aplicativo y atributos/asignaciones oficiales de Cosmos siguen abiertos según sección 3. La política administrativa permite operar de forma restrictiva mientras se acuerda la delegación. Tampoco se cierra homologación de todos los validadores/errores de negocio de semana 1: se verifica aquí el uso del filtro común, no una homologación exhaustiva.
