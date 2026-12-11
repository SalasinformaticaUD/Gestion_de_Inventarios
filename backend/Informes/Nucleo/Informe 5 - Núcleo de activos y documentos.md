# Informe 5 — Núcleo de activos y documentos

| Campo | Información |
| --- | --- |
| Fecha | 27 de octubre de 2026 |
| Responsable | Esteban Bautista |
| Rol | Monitor |
| Turno | 12:00 m. a 2:00 p. m. |
| Frente | Núcleo de activos y documentos |

## Propósito del turno

Validar integralmente el avance del plan del Núcleo, completar las tareas respaldadas por la implementación actual, corregir los fallos detectados y dejar identificados los pendientes y sus dependencias.

## Actividades realizadas en el turno

1. **Archivo original del inventario oficial.** Se añadió a `InventarioProfesor` una referencia con clave foránea a `ArchivoAlmacenado` y su migración. Al registrar una nueva versión se conserva el identificador del archivo original. La verificación con PostgreSQL almacena un archivo de prueba, lee su contenido y confirma el vínculo y los bytes recuperados.
2. **Historial del elemento.** Se amplió `GET /elementos/:id/historial` para incluir los intervalos de asignación de responsable y los mantenimientos, ordenados junto con los eventos ya existentes. Se añadieron pruebas unitarias y una comprobación en el recorrido con PostgreSQL.
3. **Pruebas HTTP.** La primera ejecución E2E detectó que el fixture del historial no incluía las nuevas relaciones. Se corrigió y se repitió la suite completa con resultado satisfactorio.
4. **Reglas y plan.** Se creó `Docs/Nucleo/precedencia-y-depuracion.md` con las reglas implementadas para verificación, movimientos, traspasos, importaciones, bajas y conciliación, además del procedimiento de depuración. Se actualizaron únicamente las casillas del plan respaldadas por código, revisión o pruebas.
5. **Revisión de integración.** Se comprobaron los índices de placa, ubicación, responsable y estados; los eventos de auditoría cubiertos por la verificación de PostgreSQL; y la ausencia de accesos Prisma directos a tablas del Núcleo desde otros módulos. El lint confirmó los límites de importación entre módulos.

## Validaciones ejecutadas

| Validación | Resultado |
| --- | --- |
| Pruebas unitarias del backend | 93 aprobadas en 22 suites |
| Pruebas E2E del backend | 25 aprobadas; 5 omitidas por requerir `TEST_DATABASE_URL` |
| Compilación y lint del backend | Exitosos |
| Migraciones desde esquema vacío | 12 aplicadas; seed, rollback e inmutabilidad de auditoría verificados |
| Recorrido del Núcleo en PostgreSQL | Exitoso: observación, evidencia, verificación, movimiento, traspaso, precedencia temporal, resolución manual, fotografía compartida, hoja de vida vigente, baja, historial y auditoría |
| Compilación y lint del frontend | Exitosos; esto no acredita integración funcional con el backend |

## Estado acumulado del módulo al cierre

El Núcleo dispone de modelo de datos y contratos para elementos, ubicaciones, profesores responsables, inventarios oficiales versionados, conciliación, observaciones, evidencias, verificaciones, mantenimientos, fotografías compartidas y previsualizaciones de LAI y hojas de vida. Movimientos, Traspasos y Bajas utilizan servicios internos del Núcleo para los cambios que les corresponden. Se verificó en PostgreSQL la conciliación selectiva de tres versiones consecutivas de inventario.

Este estado incorpora trabajo de turnos anteriores y se registra aquí como contexto; no se atribuye íntegramente a las dos horas de este informe.

## Pendientes y motivos

| Pendiente | Motivo o dependencia |
| --- | --- |
| Autenticación Cosmos, usuario actual y permisos por ámbito | Falta la integración de identidad y autorización de Plataforma. |
| Carga y lectura HTTP autorizadas de archivos | El almacenamiento interno existe, pero falta el flujo de acceso definitivo. |
| Consolidación desde Importaciones | El módulo todavía no publica el flujo de registros consolidados hacia el Núcleo. |
| Generación y descarga de LAI y hojas de vida | Faltan el motor documental, las plantillas institucionales aprobadas, los trabajos asíncronos y la persistencia del archivo generado. Por ello permanecen pendientes los endpoints de generación y descarga. |
| Validación de documentos finales | Requiere archivos reales y comparación con los modelos institucionales. |
| Frontend integrado | Varias pantallas aún usan datos simulados; falta conectar contratos reales y retirar esos mocks. |
| Piloto y estabilización | Faltan muestras institucionales, mediciones con volumen representativo, pruebas de concurrencia y demostración completa de los criterios RF-001 a RF-032. |
| Cierre de las cinco pruebas E2E omitidas | Requieren configurar `TEST_DATABASE_URL` y ejecutar la suite contra una base de pruebas apropiada. |

## Próximos pasos

1. Integrar Cosmos y el acceso autorizado a archivos.
2. Conectar la consolidación de Importaciones y un flujo real de Frontend con el Núcleo.
3. Integrar el motor documental y las plantillas para generar, almacenar y descargar LAI y hojas de vida.
4. Ejecutar las pruebas E2E pendientes, el piloto con muestras institucionales, la medición de consultas y las pruebas de concurrencia.
5. Actualizar el plan solo cuando cada flujo y criterio de aceptación tenga evidencia verificable.

## Referencias

- `Docs/Planes/02-plan-nucleo-activos-documentos.md`
- `Docs/Nucleo/precedencia-y-depuracion.md`
- `Docs/Contratos/CHANGELOG.md`
- `backend/prisma/schema.prisma`
- `backend/scripts/verify-activos-api.cjs`
