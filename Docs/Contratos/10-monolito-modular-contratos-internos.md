# Monolito modular y contratos internos

Actualización: 05/11/2026. Corresponde a 1.3 del Plan 04. Estructura técnica implementada y verificada; aprobación explícita entre frentes pendiente de registrar.

## Estructura vigente

| Componente | Responsabilidad | Superficie pública |
| --- | --- | --- |
| AppModule | Composición de la única aplicación NestJS | Arranque y HTTP común |
| PrismaModule | Conexión compartida y ciclo de vida de PrismaService | Infraestructura de persistencia común |
| PlatformModule y sus módulos | Identidad, archivos, auditoría, alertas, notificaciones, Jobs, importaciones y documentos | Servicios transversales e interfaces de extensión |
| ActivosModule | Elementos, ubicaciones, responsables, inventarios, conciliación, verificaciones, LAI, hojas de vida y mantenimiento | ACTIVOS_API; DTO y comandos de contracts/activos-api.ts |
| ModulosParalelosModule | Movimientos, traspasos, bajas, bodega, entregas y consultas operativas | BODEGA_API y CONSULTAS_OPERATIVAS_API; contracts/modulos-paralelos-api.ts |

Los dos módulos de dominio reflejan los frentes ya implementados. Su adopción se comprueba en los consumidores y en los informes 8 de Núcleo y 4 de Módulos Paralelos; esa evidencia acredita uso técnico y no constituye una firma de aprobación entre responsables.

El manifiesto versionado `backend/architecture.modules.json` enumera módulos, entradas NestJS, contratos, valores públicos y dependencias de composición. Añadir otro dominio requiere declararlo y actualizar la documentación de sus responsabilidades y consumidores. No se publican servicios concretos de Activos: el módulo exporta únicamente ACTIVOS_API.

## Contratos internos y consumidores

| Contrato | Proveedor | Consumidor comprobado | Garantía |
| --- | --- | --- | --- |
| ActivosApi / ACTIVOS_API | ActivosApiService | Movimientos, traspasos y bajas | DTO estables, comandos y contexto transaccional opaco |
| BodegaApi / BODEGA_API | BodegaApiService | ImportacionBodegaService | registrarInicial devuelve solo id/saldo; exige una transacción abierta del coordinador |
| ConsultasOperativasApi / CONSULTAS_OPERATIVAS_API | ReportesOperativosService | ReportesOperativosController | Resúmenes tipados de movimientos/bodega y niveles; sin entidades Prisma en el contrato |
| AdaptadorImportacion | Registro de adaptadores de Plataforma | Profesores, mantenimientos, hojas de vida y bodega | Validar opciones/filas y consolidar en la transacción proporcionada |
| AdaptadorDocumento y ModeloDocumental | Registro documental de Plataforma | LAI, hojas de vida, traspasos y bajas | Cada dominio captura sus datos; Plataforma ejecuta y conserva el resultado |
| ContextoTrabajo / ManejadorTrabajo | JobsWorker | Importaciones, documentos y recuperación de archivos | Progreso, señal de cancelación y publicación con lease |
| AlmacenamientoArchivos / PoliticaAccesoArchivo | StorageService y política Cosmos | Cargas, evidencias y documentos | Metadatos, binarios y autorización común |

Los contratos de dominio no importan NestJS ni Prisma. Sus tokens Symbol se importan como valores; interfaces y DTO se importan con `import type`. Los puertos internos no reemplazan la autorización de los servicios de aplicación y rutas correspondientes.

BodegaApi.registrarInicial recibe CrearInsumoInicial y TransaccionBodega (opaco), devuelve InsumoInicialCreado y delega en el servicio de su dominio. Rechaza el cliente Prisma global, para que un consumidor no ejecute una escritura al margen de la transacción coordinada. Insumo, kardex y auditoría conservan el mismo commit o rollback.

## Dependencias y ciclos

- La composición principal pertenece a AppModule. El import de ActivosModule desde ModulosParalelosModule está declarado como dependencia de composición para resolver ACTIVOS_API.
- Entre dominios solo se accede a los archivos públicos declarados en el manifiesto; estar dentro de una carpeta llamada contracts no convierte una implementación en pública.
- Los imports de tipos no forman aristas de ejecución. Los imports/exportaciones de valores y cargas literales sí se comprueban; únicamente se permiten los valores públicos enumerados.
- Los módulos platform/prisma conservan dirección hacia infraestructura común. Los dominios registran sus adaptadores en interfaces de Plataforma, evitando una dependencia inversa de infraestructura hacia dominio.
- Las cargas dinámicas no estáticas se rechazan porque impiden verificar límites y ciclos. Los errores muestran la ruta de los archivos afectados.
- Los servicios propios permanecen privados al módulo; las exportaciones NestJS de cada dominio deben coincidir con los tokens declarados.

`check-module-architecture.cjs` resuelve dependencias con TypeScript y tsconfig, comprueba superficies públicas, dirección de capas y ciclos del grafo de producción. `check-module-boundaries.cjs` conserva la comprobación literal existente y comparte el catálogo de valores públicos. Ambos se ejecutan en lint y verify:architecture. Las pruebas de aceptación funcional o de permisos conservan su alcance propio.

## Verificación y compatibilidad

Desde backend:

```text
npm run build
npm run lint
npm run verify:architecture
node scripts/verify-import-adapters.cjs
npm run verify:platform-transactions
```

Resultado del 05/11/2026: 139 archivos de producción y dos dominios declarados, sin ciclos estáticos de ejecución ni accesos privados detectados. Nest inicializa la composición completa. El smoke PostgreSQL resuelve BODEGA_API/CONSULTAS_OPERATIVAS_API, comprueba DTO limitado, rechazo de cliente global, rollback conjunto y consultas correctas. Las cuatro suites de integración Plataforma conservan sus ocho casos correctos.

Las comprobaciones de base usan esquemas y almacenamiento temporales. No se ejecutaron pruebas unitarias, no se añadieron migraciones y las rutas/respuestas HTTP existentes se conservan. Los servicios concretos de Activos dejan de ser exportaciones públicas; sus consumidores deben usar ACTIVOS_API. El backend revisado ya lo hace.

## Aprobación pendiente

Los responsables de Núcleo y Módulos Paralelos deben registrar la validación explícita de esta estructura y sus responsabilidades. La casilla que exige estructura aprobada permanece sin X; el catálogo técnico y los contratos/ciclos implementados sí cuentan con evidencia y casillas propias en Plan 04.
