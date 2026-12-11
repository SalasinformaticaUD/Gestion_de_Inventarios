# Precedencia y depuración del Núcleo de activos

## 11/11/2026 — Depuración de ubicación pendiente RF-079

ELEMENTO_MIGRACION crea un registro nuevo sin aula solo tras confirmación explícita de staging y con nombre/placa exacta; no retira ubicación de elementos existentes. Sin identidad exacta queda INCOMPLETA, placa existente EN_CONFLICTO, repetidas DUPLICADA. La resolución posterior se documenta mediante justificación/actor JWT y fuente CONFIRMACION_UBICACION_MIGRACION ligada al origen del archivo/fila, vigente desde confirmación. No presume ubicación histórica ni precedencia sobre fuentes posteriores. LAI revisado conserva su regla conservadora y resuelve alerta únicamente cuando completa el puntero actual seguro. Perfil limitado sin aula permanece sin acceso a reclamar/confirmar hasta decisión específica; administrador global dispone del recorrido. Contrato 27.


## 10/11/2026 — LAI histórico revisado: incorporación conservadora

Regla técnica del adaptador LAI_HISTORICO, sin cambiar precedencia de traspasos firmados: exige original 306, aula explícita, placa única y revisión del significado de fecha/presencia física. Corrobora asignación coincidente o incorpora un período libre acotado por hechos posteriores; no corta/reemplaza períodos existentes ni toma personas, «Activo» o X como decisiones operativas. Discrepancia conserva ambas fuentes en diagnóstico y queda sin consolidar. Solo puede completar ubicación actual nula segura; la existencia documental puede adelantar vigenteDesde sin cambiar creadoEn. Ver contrato 26 y continuidad para alcance/pruebas. Las políticas de replay de verificación, traspaso y baja siguen pendientes de fuente/reglas propias.


Estado verificado: 27/10/2026. Rutas HTTP bajo `/api/v1`.

## Fuentes y cambios vigentes

| Fuente | Efecto vigente | Historia conservada |
| --- | --- | --- |
| Alta manual | Crea elemento y ubicación inicial. | Estado y asignación de ubicación. |
| Verificación física | Actualiza condición operativa y obsolescencia. La ubicación, responsabilidad y estado administrativo observados quedan en la verificación, sin sustituir automáticamente sus valores vigentes. | Verificación, evidencias y estado anterior y nuevo. |
| Movimiento interno confirmado | Cambia ubicación física; conserva profesor responsable. Tránsito y novedad se registran antes de la confirmación. | Intervalos de ubicación, estados y auditoría. |
| Traspaso aplicado | Cambia profesor responsable desde la fecha efectiva firmada; conserva ubicación. | Intervalos de responsabilidad, estados y auditoría. |
| Inventario oficial | Crea una versión inmutable del profesor; la versión anterior deja de estar vigente. | Archivo original, filas literales, fechas, autor y versiones anteriores. |
| Baja | Cambia vigencia administrativa sin borrar asignaciones ni eventos anteriores. | Estado y auditoría. |

El historial se ordena por secuencia de registro descendente para cada elemento; la fecha efectiva se conserva como dato independiente. Las verificaciones concurrentes adquieren un bloqueo de fila antes de leer el estado. Sus fechas de verificación y auditoría mantienen el ajuste de un milisegundo respecto de la verificación anterior. Edición, comandos internos, mantenimiento y conciliación emplean el mismo bloqueo. Los eventos anteriores a la migración se ordenaron por su fecha histórica e ID como aproximación.

## Conciliación de responsabilidad

1. Una placa sin coincidencias en inventarios vigentes queda `PENDIENTE` y abre una alerta.
2. Una coincidencia confirma al profesor de esa fila.
3. Varias filas coincidentes producen `INCONSISTENCIA`; no se escoge profesor y se abre una alerta.
4. Un elemento sin placa queda `SIN_FUNCIONARIO` cuando no existe una resolución manual o un traspaso que deba preservarse.
5. Una resolución manual justificada prevalece en reejecuciones. No se reemplaza automáticamente.
6. Un traspaso firmado posterior a la fecha de la fuente oficial prevalece. Si la fuente oficial es posterior o falta fecha firmada, la asignación no se altera automáticamente: se registra `CONFLICTO_TEMPORAL_PENDIENTE` con fechas y candidatos, y se abre una alerta para resolver.

Cada ejecución registra regla, candidatos, fechas, actor y resultado en auditoría. Las alertas tienen clave única por elemento y condición; reejecutar no crea otra alerta igual. Una resolución manual cierra las alertas de conciliación del elemento.

## Procedimiento de depuración

1. Registrar el archivo original mediante el servicio interno de almacenamiento y crear la instantánea con `POST /inventarios-profesores`, indicando su UUID en `referenciaArchivo`. La carga HTTP autorizada del archivo todavía depende de Plataforma.
2. Ejecutar `POST /conciliacion/inventarios/:inventarioId` con `actorId`. Se reconsideran las placas de la versión nueva y su predecesora inmediata, incluidas las retiradas.
3. Consultar `GET /conciliacion/pendientes` y `GET /conciliacion/conflictos/:id`. La segunda respuesta incluye candidatos, asignación vigente y última decisión auditada.
4. Revisar la fuente original, fechas y la evidencia del traspaso. Si corresponde una decisión humana, ejecutar `POST /conciliacion/conflictos/:id/resolver` con `profesorResponsableId`, `justificacion` y `actorId`.
5. Reconsultar el conflicto y el historial con `GET /elementos/:id/historial`. Confirmar que el responsable, los intervalos y la auditoría describen la decisión. Reejecutar conciliación no debe cambiar la resolución manual.

## Límites pendientes

- No hay política aprobada para sustituir automáticamente un traspaso cuando la fuente oficial es posterior. El sistema exige resolución manual.
- La identidad `actorId` aún depende de la autenticación Cosmos y de guards de permisos y ámbito. No se debe tratar el valor enviado por el cliente como autorización definitiva.
- La bandeja de alertas autorizada y la carga/descarga HTTP de archivos aún no están conectadas.

## Datos técnicos históricos de BD — bloque 32 (06/11/2026)

HOJA_VIDA_HISTORICA v1 completa únicamente serie/marca/modelo/tipoUso ausentes en la base HojaVida, con coincidencia única por código/placa normalizada. Los vacíos de origen no borran datos; discrepancias con la base o correcciones explícitas de Elemento (incluso null/vacío) quedan EN_CONFLICTO y no se consolidan. No hay precedencia automática de Excel sobre el aplicativo. Se conservan procedencia por campo y copias documentales ya emitidas. Campos ya incorporados y códigos repetidos no se reinsertan. Contrato 17 detalla fuente/mapeo y rutas; aceptación persistente pendiente, métricas 30/32 y 9/32 sin incremento.
## Desempate de verificaciones históricas — 13/11/2026

La prioridad por fuente y fecha efectiva se conserva. Cuando dos verificaciones del mismo bien empatan en fecha efectiva, o se conoce el mismo día y falta la hora de una de ellas, se preservan los efectos del hecho registrado primero. El siguiente antecedente se incorpora al historial con su procedencia y sin proyectar nuevos estados sobre el bien por ese empate. Un día que no esté completamente comprendido en la vigencia del bien o de la ubicación queda en revisión. El [contrato 35](../Contratos/35-homologacion-verificaciones-historicas.md) documenta la precisión y la referencia técnica.

