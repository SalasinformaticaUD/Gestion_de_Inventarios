# 27 — Ubicación pendiente durante migración (RF-079)

## Representación y autorización

11/11/2026. Se reutiliza Elemento.ubicacionActualId nullable, sin ubicación ficticia ni nueva enumeración de estado físico. Un pendiente de este recorrido se identifica por incorporación ELEMENTO_MIGRACION, resultado/procedencia de RegistroImportacion y ubicación actual nula. EN_UBICACION sigue siendo el valor físico inicial existente: no acredita aula conocida. La condición pendiente se comunica con ubicación null y alerta UBICACION_PENDIENTE_MIGRACION; no debe inferirse que todo null de otro origen pertenece a este adaptador.

Alta manual POST /elementos conserva ubicación obligatoria y rechazo de estadoUbicacion enviado por cliente. Solo staging con fuente explícita ELEMENTO_MIGRACION puede ejecutar esta alta. No se cambia ningún elemento existente ni se borra su aula para volverlo pendiente.

Importaciones usa sus guardias vigentes de administración global y autoría de fuente. Confirmar requiere JWT y administrador global; el servicio también lo comprueba, incluso si Cosmos está desactivado. La consulta de inventario existente mantiene lectura global para administrador o aulas=* con permiso INVENTARIO_CONSULTAR; los perfiles acotados por aula no ven los null. Alertas y resolución de pendientes siguen siendo administración global.

Decisión externa concreta: si se desea delegar a usuario no administrador con aulas finitas, definir si puede (a) ver filas/elementos/alertas aún sin aula y de qué cola/origen, y (b) reclamar y confirmar hacia una de sus aulas. Poseer permiso sobre aula destino no autoriza por sí solo leer el registro sin ámbito. La implementación no habilita estas acciones ni bloquea el recorrido global por esa decisión. Usuario con aulas=* tampoco recibe automáticamente administración de importaciones/confirmación.

## Incorporación usando el pipeline publicado

1. Subir original XLSX propio tipo IMPORTACION mediante archivos existente.
2. Crear POST /api/v1/importaciones usando fuente ELEMENTO_MIGRACION y opciones siguientes; procesar y consultar registros con rutas existentes.
3. Revisar y confirmar solo filas LISTA con decisiones individuales/lote ya publicadas. Una fila incompleta/duplicada no se consolida.
4. Consolidar seleccionadas usando Jobs, claveIdempotencia y leases existentes. Consultar resultado por fila: elementoId, registroId, archivoId, sha256, hoja/fila, origen, versionAdaptador y ubicacionPendienteAlIncorporar. Este último es un dato del alta, no el estado actual después de resolver.
5. Consultar GET /api/v1/alertas?tipo=UBICACION_PENDIENTE_MIGRACION&estado=ABIERTA como administrador; detalle incluye la procedencia y registroId que permite confirmar. Inventario/detalle/historial siguen sus contratos existentes.

Opciones (mapeo explícito de ejemplo, no formato institucional inventado):

```json
{
  "ubicacionPendiente": true,
  "hojas": [{"nombre":"Carga","filaEncabezado":1,"columnas":{"nombre":"A","placa":"B"}}]
}
```

Versión de adaptador 1. Solo nombre y placa, ambos obligatorios en esta versión: nombre máximo 200 caracteres, placa máximo 100; normalización existente y rechazo de fórmulas. Filas sin placa quedan INCOMPLETA, sin inventar correspondencia ni identidad. Placas repetidas en archivo quedan DUPLICADA. Placa ya existente (incluidas inactivas) queda EN_CONFLICTO, nunca se sobrescribe ubicación vigente. No interpreta personas, estados ni fechas históricas. La existencia comienza al incorporar; replay de documentos anteriores sigue sus adaptadores propios.

## Confirmación

POST /api/v1/elementos/migracion/registros/:registroId/ubicacion

```json
{"ubicacionId":"UUID-ubicacion-vigente","justificacion":"Confirmación documentada de la ubicación física"}
```

UUID requerido; justificación 10–2000 caracteres, actor fijado por JWT; campos extra rechazados. El catálogo admite tipos existentes conforme al alta manual, sin inventar obligación de aula o habilitar reclasificación. Devuelve asignación creada (201). La fecha efectiva es la confirmación actual, no una fecha histórica inferida del archivo.

Transacción: valida procedencia consolidada ELEMENTO_MIGRACION; bloquea elemento antes de leer estado; exige vigente, EN_UBICACION, null y sin asignaciones previas; bloquea ubicación vigente FOR KEY SHARE para coordinar con reclasificación. Crea AsignacionUbicacion con fuente CONFIRMACION_UBICACION_MIGRACION, fuenteId origen estable, actor/fecha; actualiza puntero, agrega observación con justificación/registro, resuelve alerta y audita antes/después. El trigger de historial existente asigna la secuencia. No altera responsabilidad ni estados operativo/administrativo.

Repetición sobre el mismo origen y destino devuelve la asignación original sin otra escritura. Otro destino da 409 UBICACION_MIGRACION_YA_CONFIRMADA. Si cambió el elemento o ya tuvo otro período, 409 ELEMENTO_CAMBIO_DESDE_MIGRACION. Fuente incorrecta/no consolidada: 404 PENDIENTE_MIGRACION_NO_ENCONTRADO. Ubicación inexistente/inactiva: 404 UBICACION_NO_ENCONTRADA. Cuerpo inválido: 400 CONFIRMACION_UBICACION_INVALIDA. Formato de error/correlación público vigente.

La incorporación usa huella SHA del archivo y coordenada para identidad estable y bloqueo asesor transaccional de PostgreSQL; reimportar los mismos bytes/coordenada no crea otro elemento ni reabre la alerta. No implica coincidencia automática entre archivos distintos. Placa única de BD protege creaciones simultáneas por otros recorridos. Todas las escrituras y auditoría se ejecutan con la transacción de fila de Importaciones; no se captura un fallo para dejar media alta.

Un LAI_HISTORICO ya revisado que complete de forma segura el null también resuelve esta alerta dentro de su transacción y conserva su procedencia LAI. No cambia las reglas temporales del contrato 26 ni autoriza perfiles nuevos. Una alerta no se resuelve manualmente desde Plataforma: se resuelve al completar la condición desde Núcleo.

## Evidencia y límites

- npm run verify:ubicacion-pendiente: 18 unitarias nuevas y 6 HTTP nuevas aprobadas. HTTP usa /api/v1, guards y filtro reales, criptografía JWT y persistencia simuladas. Las unitarias no prueban rollback/concurrencia reales.
- npm run verify:lai-historico: regresión 54 unitarias y 8 HTTP aprobadas; misma sustitución de persistencia/Storage/leases documentada en contrato 26.
- TypeScript, lint completo y build aprobados.
- npm run verify:ubicacion-pendiente-db: requiere TEST_DATABASE_URL exclusiva confirmada y TEST_DATABASE_CONFIRMED=true, distinta de operativa. Runner aplica migraciones en esquema temporal y limpia. Rechazó antes de conectar por falta de configuración. Tres pruebas preparadas/omitidas: incorporación/confirmación concurrentes, rollback del alta y rollback de confirmación con auditoría fallida. No se acreditan como ejecutadas.

Sin migración, extensión o dependencia nueva; requiere las migraciones existentes del Núcleo, incluidas las pendientes de rondas anteriores. No se conectó Frontend en esta ronda. Aceptación pendiente con Cosmos/Storage/Jobs/PostgreSQL reales. Métricas conservadas 30/32 implementación y 9/32 aceptación suficiente: RF-079 avanza dentro del 32 y no completa el conjunto de orígenes históricos.

## Decisión aprobada 11/11/2026

Consulta y resolución mediante el recorrido de migración quedan exclusivamente a administradores globales. La pregunta anterior de delegación queda cerrada; no constituye un pendiente del 09. Resto de permisos y alta manual sin cambios. Véase contrato 29 para evidencia y pendientes reales.

