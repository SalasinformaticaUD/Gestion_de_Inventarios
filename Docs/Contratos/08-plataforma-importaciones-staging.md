# Plataforma de importación y staging

Fecha: 03/11/2026. Primera entrega de semanas 4 a 6 del Plan 04.

## Flujo HTTP

1. Cargar original con `POST /api/v1/archivos`, multipart `archivo` y `tipo=IMPORTACION`.
2. `POST /api/v1/importaciones` recibe `archivoId`, `fuente` y `opciones`. Exige XLSX propio. Advierte huella previamente registrada por el autor para esa fuente. Repetir archivo/fuente/autor recupera el registro; cambiar opciones responde 409.
3. `POST /api/v1/importaciones/:id/procesar` encola preprocesamiento y devuelve resumen seguro del trabajo. Consultar avance en `GET /api/v1/trabajos/:id`.
4. `GET /api/v1/importaciones`, `GET /api/v1/importaciones/:id` y `GET /api/v1/importaciones/:id/registros` consultan lotes y filas. Listados: `pagina`, `tamano` y `{items,total,pagina,tamano}`. Registros admiten `clasificacion`.
5. `POST /api/v1/importaciones/:id/registros/:registroId/decision` recibe `{decision: "CONFIRMAR" | "OMITIR"}`. Solo `LISTA` admite confirmación. `POST /api/v1/importaciones/:id/decisiones` agrega `registros` (hasta 100 UUID) y devuelve resultados individuales.
6. `POST /api/v1/importaciones/:id/consolidar` recibe `registros` confirmados (hasta 100) y `claveIdempotencia`. Encola consolidación transaccional por fila. Fallos quedan en `errorCodigo` del registro sin revertir las demás filas. Trabajo completado significa que terminó el recorrido: consultar registros para conocer errores parciales.

Estas rutas requieren JWT, administración global y propiedad del lote; responden 503 si Cosmos está desactivado. No se publica autorización delegada hasta acordar permisos de migración y ámbitos. Las respuestas de trabajos omiten parámetros, clave interna y lease.

## Extracción, persistencia y adaptadores

El lector XLSX conserva hoja, fila y columnas (`A`, `B`, etc.), incluidos encabezados no vacíos. La fuente funcional se declara; no se infiere automáticamente. Fórmulas se conservan como texto, sin ejecutarlas. Límites: 20 hojas, 10.000 filas no vacías por archivo, 200 columnas por hoja, 10.000 caracteres por celda, 64 MiB declarados descomprimidos en ZIP y 10 MiB de carga HTTP. El objetivo de cinco minutos para 10.000 filas todavía no se midió.

`Importacion` conserva original, autor, opciones, fuente, versión del adaptador, estado, resumen y trabajo. `RegistroImportacion` conserva hoja/fila únicas por lote, valores originales y normalizados separados, clasificación, motivos, decisión con actor/fecha, resultado y error. La persistencia usa lotes de 100 filas; leer el original vuelve a verificar tamaño y SHA-256.

El módulo funcional registra `AdaptadorImportacion` con fuente/versión, `validarOpciones` y `preparar` opcionales, `validar` y `consolidar`. Este último recibe la transacción de la fila. Fuente sin adaptador queda `NO_RECONOCIDA`, con motivo `ADAPTADOR_FUNCIONAL_PENDIENTE`, y no puede consolidarse. Cambiar versión impide mezclar validaciones al recuperar un lote interrumpido. El worker comienza después del registro de adaptadores de todos los módulos.

## Inventario oficial de profesor

Fuente `INVENTARIO_PROFESOR`, versión `1`, registrada desde Núcleo. Ejemplo de opciones (sustituir profesor, fecha, hoja y columnas por los reales):

```json
{
  "profesorResponsableId": "00000000-0000-4000-8000-000000000001",
  "fechaFuente": "2026-11-03",
  "hojas": [
    { "nombre": "Inventario", "filaEncabezado": 3,
      "columnas": { "placa": "B", "descripcion": "D" } }
  ]
}
```

Valida profesor y fecha. Conserva placa literal y normaliza para comparación. Placas repetidas quedan `DUPLICADA`; falta de placa/descripción o fórmulas en esos campos queda `INCOMPLETA`; encabezados y hojas sin mapeo quedan `NO_RECONOCIDA`. No confirma identidad sin placa.

Decisión del usuario del 03/11/2026: consolidar guarda borrador y no cambia el inventario oficial vigente. `GET /api/v1/inventarios-profesores/importaciones/:id/borrador` consulta su estado. `POST /api/v1/inventarios-profesores/importaciones/:id/publicar` encola publicación completa: cada fila debe tener decisión y las confirmadas deben estar consolidadas sin error. Las omitidas conservan decisión y procedencia.

La publicación usa el servicio de versiones de Núcleo dentro de la transacción que enlaza borrador e inventario y marca el lote publicado. Conserva versiones anteriores, crea una sola versión al reintentarse y bloquea decisiones posteriores. La numeración oficial se asigna secuencialmente entre hojas y las coordenadas originales quedan en `datosFuente`. No ejecuta automáticamente conciliación de responsables ni modifica elementos vigentes.

## Pendientes y comprobación

Siguiente adaptador: LAI y verificaciones. Después siguen hojas de vida/mantenimientos, históricos de traspasos/bajas y bodega. Faltan el contrato de consolidación de elementos, ubicación pendiente y precedencia histórica de `Docs/Nucleo/decisiones-abiertas.md`. Esta entrega no acredita migración de esos orígenes.

Compilación, lint y validación Prisma correctos. Smoke en esquema temporal: clasificación, decisiones, publicación prematura rechazada, borrador sin cambio vigente, publicación idempotente, huella duplicada, trazabilidad y trabajos propios. No se ejecutaron pruebas unitarias. Quedan volumen, múltiples hojas, recuperación completa tras reinicio, descargas y Cosmos oficial.

## Actualización 8.3 — 05/11/2026

Fuentes adicionales registradas:

- HOJA_VIDA v1: opciones `{hojas:[{nombre,filaEncabezado,columnas:{elementoId?,placa?,datosTecnicos}}]}`. Debe mapear elementoId o placa. datosTecnicos es texto JSON de un objeto simple no vacío (hasta 50 propiedades escalares). Solo identifica un elemento vigente por coincidencia exacta; si se declaran UUID y placa, ambos deben concordar. Crea HojaVida únicamente cuando no existe expediente ni datos técnicos canónicos; los existentes iguales se clasifican DUPLICADA y los distintos EN_CONFLICTO. No da de alta elementos ni resuelve identidades sin placa. La consolidación bloquea el elemento y vuelve a comprobar estas condiciones.
- MANTENIMIENTO v1: adaptador previo de Núcleo, ahora verificado con PostgreSQL real a través de todo el pipeline. Mantiene el estado operativo actual y registra el antecedente con procedencia.
- INVENTARIO_BODEGA v1: opciones `{categoriaId,hojas:[{nombre,filaEncabezado,columnas:{nombre,marca?,presentacion,factorUnidades,existenciasCerradas,unidadesSueltas}}]}`. Categoría previamente existente; cantidades enteras, factor positivo, sueltas menores al factor y saldo dentro de Int32. Solo crea insumos nuevos con kardex INVENTARIO_INICIAL. Los existentes quedan EN_CONFLICTO. Repite las validaciones y comprueba colisión bajo bloqueo de categoría al consolidar. BodegaService expone crearEnTransaccion para que la fila y el saldo se confirmen juntos.

Ambos adaptadores detectan identidades repetidas dentro del XLSX, conservan coordenadas/originales y reutilizan confirmación, lease, auditoría y marca de consolidación del staging. No requieren migraciones adicionales. Las reglas ALTA_EXPEDIENTE_SIN_SOBRESCRITURA y SOLO_ALTA_CON_INVENTARIO_INICIAL quedan registradas en los resultados de procedencia.

Comprobación: desde backend, `npm run build`, `npm run lint` y `node scripts/verify-import-adapters.cjs`. El smoke crea un esquema PostgreSQL y almacenamiento temporales, aplica migraciones y ejecuta lector XLSX, validadores, decisiones, worker y consolidación reales. Comprueba HojasVida, Mantenimiento, inventario/kardex inicial, clasificación, conflictos y reintento sin duplicados. Limpia sus recursos al terminar. No usa pruebas unitarias.

LAI/verificaciones y traspasos/bajas históricos permanecen abiertos: el alta de elementos con Pendiente de ubicación y la precedencia temporal de las fuentes requieren acuerdo. Aplicar los servicios operativos actuales a datos antiguos podría cambiar ubicación, estado, responsabilidad o vigencia presentes. Estos casos no se consideran implementados mediante una simple carga a staging.

## Actualización — ejecución fuera de HTTP

POST :id/procesar, :id/consolidar y :id/decisiones responden 202. Las decisiones por lote ahora encolan IMPORTACION_DECIDIR_LOTE; el resultado por registro se consulta como resultado en GET /api/v1/trabajos/:id. La decisión individual mantiene respuesta directa. El lector XLSX corre en worker_thread. Detalle y evidencia en contrato 13.

## Núcleo — base técnica histórica del entregable 32

Se agrega HOJA_VIDA_HISTORICA v1, separada de HOJA_VIDA v1: cuatro campos desde BD, identidad exacta, completar base sin sobrescritura y conflictos visibles. Datos técnicos vigentes y PDFs previos conservan sus reglas. [Contrato 17](17-importacion-tecnicos-historicos.md) detalla extracción pasiva del XLSM, mapeo, procedencia por campo y aceptación pendiente.


### Comprobación INVENTARIO_BODEGA — 07/11/2026

Se mantiene el mapeo explícito v1 publicado y la categoría existente por importación. Se acota también factorUnidades a Int32 y se comprueba producto/saldo seguro; consolidación rechaza categoría distinta de las opciones. Resultado de fila añade saldoInicialNormalizado. Pruebas de adaptador y motor común: npm run verify:importacion-bodega, 29 casos correctos en 3 suites, con Prisma/lease simulados y lectura XLSX real en memoria. No se acredita base persistente ni reconciliación con archivo institucional. Ejemplo y procedimiento en ../ModulosParalelos/consumo-bodega-y-recuperacion.md. Permisos globales/propiedad del staging sin cambios.
