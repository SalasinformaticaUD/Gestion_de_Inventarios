
# Informe 14 — Núcleo de activos y documentos

| Campo | Información |
| --- | --- |
| Fecha del consolidado | 13 de noviembre de 2026 |
| Responsable | Edwin Alejandro Orjuela Olarte |
| Rol | Monitor |
| Primer turno declarado | 13 de noviembre de 2026, 6:00 a. m. a 10:00 a. m. |
| Segundo turno declarado | 13 de noviembre de 2026, 12:00 p. m. a 2:00 p. m. |
| Duración total declarada | 6 horas |
| Frente | Núcleo de activos y documentos |
| Alcance | Avances posteriores al Informe 13, cierre de implementación de los entregables 09 y 32 y paso a fase de pruebas del backend |

Los turnos corresponden a la jornada declarada. El informe consolida avances desde el corte del Informe 13. La evidencia disponible permite atribuir resultados a rondas de trabajo, sin asignar cada cambio a una franja horaria.

## Propósito de la jornada

Completar la migración histórica del entregable 32 y la autorización efectiva del entregable 09. Consolidar las comprobaciones disponibles y dejar reproducibles las pruebas integradas pendientes en Cosmos, PostgreSQL y los recorridos del aplicativo.

## Actividades realizadas

1. **Soporte y fecha efectiva de solicitudes históricas.** El administrador global que creó la solicitud puede vincular el soporte de traspaso o de baja mediante `PATCH /api/v1/solicitudes-historicas/{traspasos|bajas}/:id/soporte`. En bajas se admite el concepto técnico como soporte separado. La revisión conserva original, huella, procedencia, autor y justificación. El guardado y la auditoría comparten transacción y el reintento equivalente es idempotente. [Contrato 32](../../../Docs/Contratos/32-soporte-solicitudes-historicas.md)

2. **Diagnóstico temporal y aplicación histórica.** La preparación de traspasos y bajas muestra por bien la vigencia, la responsabilidad al corte y los hechos simultáneos o posteriores relevantes. Las rutas `POST /api/v1/solicitudes-historicas/{traspasos|bajas}/:id/aplicar` reutilizan Módulos Paralelos y ActivosApi. El traspaso exige respaldo firmado revisado, dos profesores distintos e identificados y todos los bienes resueltos. Aplica el conjunto en una transacción serializable. En una baja se exige concepto técnico y una fecha respaldada compatible con la vigencia y la actividad registrada. Una contradicción conserva la solicitud para revisión con fechas y procedencia visibles. La operación aplicada conserva la auditoría y su identificador en reintentos. [Contrato 33](../../../Docs/Contratos/33-diagnostico-temporal-verificaciones-documentales.md) y [contrato 34](../../../Docs/Contratos/34-aplicacion-historica.md)

3. **Verificaciones históricas.** Se incorporó el XLSX técnico al staging de Importaciones y se completó su consolidación como evento del bien. El historial conserva ubicación observada, fecha y precisión originales, estados, procedencia y revisor histórico separado del actor que importa. Los hechos posteriores conservan sus efectos. Solo se proyectan condición operativa y obsolescencia cuando la historia y la vigencia son compatibles. Se conserva el primer registro cuando la precisión de las fechas no permite ordenar observaciones del mismo día. El registro físico vigente sigue disponible por vía manual conforme a RF-009. La revisión institucional comunicada indicó que actualmente no hay un formato de respaldo para esa operación. [Contratos 34](../../../Docs/Contratos/34-aplicacion-historica.md) y [35](../../../Docs/Contratos/35-homologacion-verificaciones-historicas.md)

4. **Homologación y cierre del 32.** Se amplió RF-073 en LAI, verificaciones, mantenimientos y hoja de vida histórica. Las coincidencias aproximadas requieren selección y justificación humanas. El serial desambigua placas repetidas en LAI, verificaciones y solicitudes de traspaso y baja. LAI puede proponer un bien por su serie registrada aunque haya cambiado de aula. Se revalida el vínculo bajo bloqueo y, en los adaptadores técnicos, se relee el original al consolidar. Se preservan las correcciones vigentes y los mantenimientos históricos no cambian la condición operativa. Las cantidades de baja sin resolver y las filas sin identidad fiable quedan en depuración. RF-079 mantiene alta migrada, alerta y resolución por administración global, con ubicación obligatoria en el alta manual. [Contratos 27](../../../Docs/Contratos/27-ubicacion-pendiente-migracion.md), [35](../../../Docs/Contratos/35-homologacion-verificaciones-historicas.md) y [36](../../../Docs/Contratos/36-homologacion-mantenimientos-datos-tecnicos.md)

5. **Ámbitos actuales de Cosmos y lectura delegada.** En modo ME, Inventarios verifica la identidad, el estado de cuenta y los permisos con `GET /auth/me`. Para el perfil limitado consulta `GET /aulas` de Cosmos con el mismo Bearer y obtiene el ámbito por el responsable actual. Usa UUID coincidentes o una equivalencia explícita con `COSMOS_AULAS_MAP`. La siguiente solicitud vuelve a consultar el ámbito. Se comprobó la regresión de lectura delegada de inventarios oficiales y RF-079. El acceso delegado conserva el filtro por aula antes de paginar y exige cobertura completa para descargar el original. Si hay filas fuera de ámbito o indeterminadas, el perfil limitado consulta únicamente sus filas autorizadas. [Contratos 29](../../../Docs/Contratos/29-lectura-oficial-delegada-cosmos.md) y [37](../../../Docs/Contratos/37-cosmos-ambito-aulas.md)

6. **Permisos de bodega y autorización de trabajos.** Cada permiso `BODEGA_CONSULTAR`, `BODEGA_INGRESAR`, `BODEGA_ENTREGAR` o `BODEGA_AJUSTAR` concede el ámbito de la bodega única. La ruta exige además el permiso de su acción. Cosmos publicó `GET /integraciones/inventarios/usuarios/:id/autorizacion`, protegido por la credencial de servicio `COSMOS_INVENTARIOS_SERVICE_TOKEN`. El worker consulta cuenta, roles, permisos y aulas del autor al reclamar cada intento, antes de generar, importar o conciliar. Los trabajos conservan el identificador del autor. Una pérdida de acceso termina el intento como denegación definitiva. La indisponibilidad conserva los reintentos previstos. Se cerraron así los dos criterios pendientes del 09. [Contrato 38](../../../Docs/Contratos/38-cosmos-bodega-y-autorizacion-jobs.md)

7. **Regresión posterior al cierre.** Se revisó el informe de Antigravity y se corrigieron cinco archivos de prueba. Se actualizaron los dobles de transacciones, historial y autorización de originales, y se ajustó el montaje de lectura XLSX y renderizado LAI en Jest. Se habilitó el intérprete local para el PDF institucional de baja y se comprobó por separado la ejecución de los dos workers compilados. La corrección de la regresión se limitó a pruebas y entorno local. [Continuidad](../../../Docs/Nucleo/continuidad-implementacion.md)

## Validaciones ejecutadas

### Última ronda y cierre reproducible

| Comprobación | Resultado registrado | Alcance de la evidencia |
| --- | --- | --- |
| Antigravity, Inventarios | 356 de 368 unitarias en 54 suites y 128 de 131 E2E en 21 suites sin PostgreSQL | Fallaron 15 casos por intérprete sin `pypdf` (2), resolución de workers desde `src` (7) y dobles desactualizados (6) |
| Reejecución local, Inventarios | **368 de 368 unitarias en 54 suites y 131 de 131 E2E en 21 suites** | Pasaron también tipos, lint, arquitectura y compilación. Las E2E utilizaron persistencia o servicios externos sustituidos |
| Cosmos | **8 de 8 pruebas focalizadas**, compilación y lint aprobados. Cotejo estático de **20 de 20** permisos | Autenticación y autorización de servicio con persistencia sustituida. El cotejo de permisos no cuenta como casos de prueba |
| Datos técnicos y documentos | Pasaron `npm run verify:tecnicos-historicos`, `npm run verify:hoja-vida-pdf` y `npm run verify:hojas-vida-aula` | Generación PDF real y persistencia simulada. Resultados de la ronda de Antigravity |
| Lectores y workers | Lectura del PDF institucional de baja con el intérprete configurado. Lectura XLSX y renderizado LAI comprobados también desde `dist` | PDF real. Comprobación separada de workers con XLSX sintético y plantilla LAI |

Archivos de prueba ajustados en la reejecución. [Integración Activos](../../src/modules/modulos-paralelos/integracion-activos.spec.ts), [historial de elementos](../../src/modules/activos/elementos/elementos.service.spec.ts), [renderizador LAI](../../src/modules/activos/lai/renderizador-lai.service.spec.ts), [originales y fotografías](../../test/activos/originales-fotografias.e2e-spec.ts) y [XLSX multihoja](../../test/platform/xlsx-multihoja.e2e-spec.ts).

### Evidencia histórica registrada después del Informe 13

| Bloque | Resultado registrado |
| --- | --- |
| Soporte documental | `npm run verify:solicitudes-soporte` aprobó 29 casos HTTP con dobles, incluidos 11 nuevos en esa ronda y 18 de regresión |
| Migración histórica | `npm run verify:nucleo-migracion` aprobó 65 casos en 8 suites unitarias y de pipeline y 53 en 6 suites HTTP con persistencia sustituida |
| Cosmos y alcance delegado por aula | Se aprobaron 19 pruebas focalizadas. La regresión de inventarios oficiales y RF-079 registró 43 unitarias y 12 HTTP, con 13 unitarias ya incluidas en las 19 focalizadas |
| Bodega y Jobs | Se aprobaron 31 casos focalizados en Inventarios y 10 HTTP de LAI y documentos técnicos. El manejador real del LAI ejercitó pérdida de aula o permiso, cuenta inactiva e indisponibilidad mediante respuestas de Cosmos simuladas |

Las rondas focalizadas y generales vuelven a ejecutar casos comunes. Se conservan sus cifras por ejecución. El Word institucional permitió comprobar la extracción de 57 bienes y la referencia LAI respaldó la lectura de ese formato. El PDF institucional confirmó el lector de la solicitud de baja. Los escenarios de aplicación y los XLSX técnicos usaron datos ficticios. Las muestras de solicitud no aportan los soportes firmados o el concepto técnico necesarios para acreditar una aplicación institucional. [Continuidad y evidencia por ronda](../../../Docs/Nucleo/continuidad-implementacion.md)

### Migraciones, dependencias y entorno

| Componente | Cambio disponible | Estado de aplicación |
| --- | --- | --- |
| Inventarios | `20261113070000_revision_soporte_solicitud_historica` añade la revisión por solicitud y las referencias a los soportes | Incorporada al repositorio. Validación y generación de cliente Prisma registradas. Aplicación y comprobación con datos persistentes pendientes en entorno exclusivo |
| Cosmos | `20261113100000_inventarios_permissions` añade los permisos de Inventarios utilizados por los roles existentes | Incorporada al repositorio de Cosmos. Aplicación pendiente en el entorno de aceptación |
| PDF de bajas | El lector usa `pypdf==6.10.0` según `scripts/pdf/requirements.txt`. Se configuró `PDF_PYTHON_EXECUTABLE` hacia un entorno virtual local | Lector comprobado localmente con la muestra institucional. Replicar la configuración en el entorno de pruebas |

Las rondas citadas no contaron con PostgreSQL exclusivo confirmado. No se registró aplicación de las migraciones nuevas ni despliegue coordinado entre Inventarios y Cosmos. [Migración de Inventarios](../../prisma/migrations/20261113070000_revision_soporte_solicitud_historica/migration.sql) y [dependencia del lector PDF](../../scripts/pdf/requirements.txt).

## Estado acumulado del módulo al cierre

| Resultado funcional | Estado de implementación | Aceptación |
| --- | --- | --- |
| Autenticación, ámbitos vigentes y revalidación de Jobs | Implementado con contratos 37 y 38 | Pruebas focalizadas aprobadas. Pendiente Cosmos desplegado, permisos reales y revocación entre solicitud y ejecución |
| Lectura oficial delegada, descarga por cobertura y RF-079 global | Implementados y sometidos a regresión | Pendiente evidencia persistente e integrada con cuentas, archivos y cambios de ámbito reales |
| Solicitudes y aplicación histórica de traspasos y bajas | Implementadas para casos respaldados y compatibles con la historia | Extracción y revisión comprobadas. Pendientes transacciones, rollback y aplicación con soporte institucional |
| Verificaciones, LAI, mantenimientos y expediente técnico históricos | Implementados para los orígenes y campos homologados | Comprobaciones parciales del pipeline. Pendientes persistencia y cotejo institucional |
| Restricción de tipo de ubicación, grupos y fotografías, LAI y hojas de vida | Se conserva la implementación registrada al corte anterior | Pendientes los recorridos persistentes o integrados de cada criterio. Los resultados de regresión se agregan a la evidencia existente |

## Métricas

| Indicador de la matriz de 32 entregables | Corte del Informe 13 | Cierre del Informe 14 |
| --- | --- | --- |
| Implementación completa | 30/32 (93,75 %) | **32/32 (100 %)** |
| Implementación parcial | 2 (09 y 32) | 0 |
| Sin implementación | 0 | 0 |
| Aceptación suficiente | 9/32 (28,13 %) | **9/32 (28,13 %)** |
| Sin evidencia suficiente de aceptación | 23/32 | 23/32 |

El cierre del 32 llevó la implementación a **31/32** y el del 09 a **32/32**. El 100 % corresponde a los 32 entregables del alcance de implementación acordado para el backend de Núcleo. La aceptación se mide por separado. Los porcentajes cuentan entregables, no horas ni esfuerzo. Las otras 30 filas conservan su clasificación. [Plan vigente](../../../Docs/Planes/02-plan-nucleo-activos-documentos.md), [trazabilidad](../../../Docs/Nucleo/trazabilidad-rf.md) y [matriz base del Informe 9](Informe%209%20-%20N%C3%BAcleo%20de%20activos%20y%20documentos.md).

### Criterios afectados del 09

| Criterio de cierre | Inicio → final | Evidencia y aceptación pendiente |
| --- | --- | --- |
| Identidad y permisos efectivos | Consumidor ME implementado → integrado con ámbitos y trabajos | Contratos 37 y 38. Probar cuenta activa e inactiva con Bearer real de Cosmos |
| Ámbito de aulas y bodega | Pendiente → implementado | Contratos 37 y 38. Probar reasignación de aula, correspondencia de UUID y los cuatro permisos de bodega por separado |
| Permisos vigentes al ejecutar Jobs | Pendiente → implementado | Endpoint de servicio y pruebas focalizadas. Probar revocación real antes de reclamar el trabajo, y reintento por indisponibilidad |
| Lectura delegada y descarga por cobertura | Implementada → regresión aprobada | `verify:oficiales-delegados`. Probar original íntegramente autorizado, archivo mixto, filas sin ámbito y cambio de permiso |
| RF-079 y protección del tipo de ubicación | Implementados → conservados | Contratos y suites existentes. Probar alta manual, resolución global y concurrencia con referencias de uso en PostgreSQL |

### Criterios afectados del 32

| Subrecorrido | Inicio → final | Evidencia y aceptación pendiente |
| --- | --- | --- |
| LAI, staging y ubicación pendiente | Incorporación conservadora → completada dentro de las reglas aprobadas | Contratos 26, 27, 35 y 36. Validar con original, confirmación y catálogo institucional |
| Traspaso histórico | Solicitud y revisión → aplicación atómica del conjunto | Contratos 32 a 34. Probar soporte firmado, bien sin resolver, asignación posterior, reejecución y rollback |
| Baja histórica | Solicitud y revisión → aplicación con soporte, concepto y fecha efectiva | Contratos 32 a 34. Probar vigencia compatible, ausencia de soporte y contradicción histórica |
| Verificación histórica | Pendiente de importador → consolidación de XLSX técnico con procedencia y precedencia | Contratos 33 a 35. Probar proyección autorizada, conflicto de fechas, conservación del hecho posterior y separación entre revisor y actor |
| RF-073 y expediente técnico | Propuestas acotadas → homologación de las fuentes aprobadas | Contratos 35 y 36. Probar elección humana, serie repetida o distintiva, permisos, cambios de vínculo, auditoría y cotejo institucional |

## Pendientes y motivos

| Prueba o aceptación pendiente | Entorno o insumo | Evidencia de cierre esperada |
| --- | --- | --- |
| PostgreSQL, migraciones y concurrencia | Base exclusiva identificada como de pruebas, `TEST_DATABASE_URL` y `TEST_DATABASE_CONFIRMED=true`. Para los scripts que usan `DATABASE_URL`, configurar igualmente una base de prueba | Aplicación reproducible en esquema temporal, conservación de filas históricas, concurrencia y rollback sin perder historial, auditoría ni referencias |
| Cosmos y Jobs, entregable 09 | Ambos backends desplegados en pruebas, migración de Cosmos aplicada, credencial de servicio configurada en ambos, modo ME y cuentas con perfiles diferenciados | Cuenta desactivada, permiso retirado o aula reasignada después de encolar y antes de ejecutar. Rechazo sin nuevo resultado o mutación. Una caída temporal sigue la política de reintentos |
| Inventario oficial delegado, bodega y RF-079 | Cosmos activo, PostgreSQL y Storage, usuarios de prueba globales y limitados, archivos con filas de varios ámbitos | Filas y totales filtrados, descarga solo con cobertura completa para el perfil delegado, cambios de ámbito visibles, cuatro acciones de bodega y resolución global de ubicación |
| Migración histórica, entregable 32 | PostgreSQL, Storage, lector PDF, catálogo autorizado, XLSM homologado y soportes institucionales con fecha efectiva | Confirmación humana, reimportación sin duplicados, contradicciones visibles, traspaso atómico, baja con vigencia coherente y verificación histórica que respeta hechos posteriores |
| Documentos, fotografías y recorridos de aplicativo | Backend desplegado, sesión Cosmos, Storage, Jobs y cliente donde corresponda | Generación, consulta, asociación y descarga autorizadas. Cotejar documentos contra la referencia institucional. La aceptación de la salida PDF de hoja de vida frente al formato exigido por RF-083 sigue abierta en trazabilidad |
| Actualización de aceptación de la matriz | Evidencia por criterio, incluidas las demás filas sin aceptación suficiente | Registrar comando o recorrido, ambiente, datos y perfiles de prueba, resultado esperado y observado y evidencia reproducible antes de reclasificar cada fila |

## Próximos pasos

1. Preparar el entorno exclusivo y ejecutar desde `backend` los verificadores `npm run verify:migrations`, `npm run verify:migracion-historial`, `npm run verify:activos-api`, `npm run verify:activos-db-e2e`, `npm run verify:activos-auth-db-e2e`, `npm run verify:ubicaciones-db-e2e` y `npm run verify:grupos-db-e2e`. Usar el entorno confirmado también para los verificadores de importación, Storage y documentos. [Scripts publicados](../../package.json)
2. Ejecutar los casos persistentes de migración y documentos con `npm run verify:lai-historico-db`, `npm run verify:ubicacion-pendiente-db`, `npm run verify:bajas-historicas-db`, `npm run verify:solicitudes-soporte-db`, `npm run verify:tecnicos-historicos-db`, `npm run verify:hoja-vida-pdf-db` y `npm run verify:hojas-vida-aula-db`. Incluir los escenarios de aplicación histórica y cotejo de fuentes que requieran un recorrido integrado adicional. [Contratos de soporte](../../../Docs/Contratos/32-soporte-solicitudes-historicas.md) y [aplicación histórica](../../../Docs/Contratos/34-aplicacion-historica.md)
3. Realizar la aceptación coordinada de Cosmos, bodega, inventarios delegados y Jobs con cuentas reales de prueba. Registrar la reasignación o revocación, la correlación HTTP y el estado del trabajo antes y después, omitiendo credenciales. [Escenarios de activación y aceptación](../../../Docs/Contratos/38-cosmos-bodega-y-autorizacion-jobs.md)
4. Consolidar resultados por fila y actualizar la aceptación de la matriz al cumplir cada criterio. Las filas institucionales con evidencia insuficiente conservan su estado de revisión y sus fuentes. [Trazabilidad RF](../../../Docs/Nucleo/trazabilidad-rf.md)

## Referencias

- [Informe 13 y corte anterior](Informe%2013%20-%20N%C3%BAcleo%20de%20activos%20y%20documentos.md) y [plan vigente](../../../Docs/Planes/02-plan-nucleo-activos-documentos.md).
- [Continuidad](../../../Docs/Nucleo/continuidad-implementacion.md), [decisiones abiertas](../../../Docs/Nucleo/decisiones-abiertas.md), [trazabilidad RF](../../../Docs/Nucleo/trazabilidad-rf.md), [precedencia y depuración](../../../Docs/Nucleo/precedencia-y-depuracion.md) y [CHANGELOG de contratos](../../../Docs/Contratos/CHANGELOG.md).
- [API de solicitudes históricas](../../src/modules/activos/migracion/solicitudes-historicas-api.service.ts), [aplicación por Módulos Paralelos](../../src/modules/modulos-paralelos/aplicacion-solicitudes-historicas.service.ts) y [adaptador de verificaciones](../../src/modules/activos/verificaciones/importacion-verificaciones-historicas.service.ts).
- [Estado de Cosmos](../../src/platform/auth/cosmos-estado.service.ts), [autorización de Cosmos](../../src/platform/auth/autorizacion-cosmos.service.ts), [worker de Jobs](../../src/platform/jobs/jobs.worker.ts) y [lectura oficial delegada](../../src/modules/activos/inventarios-profesores/consulta-oficial-delegada.service.ts).
- Informe de Antigravity compartido en el chat del frente. La continuidad del 13/11/2026 conserva sus cifras y las de la reejecución local por separado.
