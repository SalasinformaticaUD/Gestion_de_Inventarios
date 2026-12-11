# 17. Núcleo, entregable 32 — datos técnicos históricos de hojas de vida

Bloque acotado del Plan 02 y del documento de análisis (identidad exacta, RF-074 a RF-078, RF-080 y RF-081). No cierra la migración completa del entregable 32. Conserva HOJA_VIDA v1 y MANTENIMIENTO v1; agrega HOJA_VIDA_HISTORICA v1, sin cambiar sus contratos anteriores.

## Fuente comprobada y viabilidad

Libro institucional Hojas_Vida_Salas_Informatica.xlsm, leído sin Excel, macros, VBA, consultas externas ni recálculo. Se confirmó la tabla BD en Base de Datos!A1:AC1155. La hoja imprimible B1:AE41 no es una fuente de registros ni se importa. El original permanece intacto fuera del repositorio.

| Columna | Encabezado real | Destino lógico |
| --- | --- | --- |
| A | CÓDIGO DE INVENTARIO | Identidad por Elemento.placaNormalizada, usando normalizarPlaca existente |
| E | MARCA | HojaVida.datosTecnicos.marca |
| F | # SERIE | HojaVida.datosTecnicos.serie |
| P | REFERENCIA/MODELO | HojaVida.datosTecnicos.modelo |
| T | TIPO DE USO | HojaVida.datosTecnicos.tipoUso |

El código de A también es la clave que usa la hoja imprimible para buscar en BD. Esto respalda mapearlo como placa para cotejo; **no acredita que todos los códigos del libro ya tengan un elemento equivalente en la base del aplicativo**. Solo se permite una coincidencia vigente exacta y única tras la normalización ya contratada. No se buscan equipos por serie, marca, modelo, descripción o ubicación; no se crean elementos.

Cero coincidencias, varias coincidencias, falta de código, fórmulas o códigos repetidos se envían a revisión. Cuando no pueda identificarse el equipo, no se consolida la fila. Falta aportar/aclarar el código que coincida con la placa canónica o resolver institucionalmente la correspondencia; no se inventa un vínculo.

## Preparación pasiva necesaria por tamaño

El original ocupa 192.626.432 bytes y supera los límites actuales de carga/lector; su hoja contiene además XML ajeno al área útil que no debe cargarse íntegro en memoria. No se amplían esos límites ni se habilita carga directa de .xlsm.

Desde backend:

```powershell
python scripts/extraer-bd-hojas-vida.py "C:\Users\ACER\Downloads\Inventarios levantamiento\Hojas_Vida_Salas_Informatica.xlsm" ".temp/bd-importacion-01.xlsx"
```

Python 3 utiliza solo biblioteca estándar; no es una dependencia del servidor ni requiere Excel. Lee tabla/relaciones/encabezados y procesa por streaming únicamente el rango BD; copia A/E/F/P/T como texto, conservando filas y posiciones originales. No copia macros, fórmulas, imágenes ni otras hojas. Una fórmula se transforma en marcador de revisión, nunca en una instrucción ejecutable ni en su caché silenciosa. Identificadores numéricos con formatos que requieren interpretación también se marcan para revisión. No se reparan códigos por semejanza o conversiones numéricas.

Exige salidas nuevas y distintas del original y valida los encabezados reales y rango conocido (máximo 10.000 filas). Produce XLSX estático y sidecar .procedencia.json con nombre/SHA-256 del original, tabla/hoja/rango, SHA-256 del derivado, revisión y opciones del adaptador. Con el mismo contenido la extracción XLSX es determinista: dos ejecuciones dieron los mismos bytes. La extracción comprobada produjo 1.154 filas en 32.449 bytes y cero marcadores de fórmula/formato; **no significa 1.154 identidades confirmadas ni filas importadas**.

El original completo se conserva bajo custodia de quien prepara la importación; Storage conserva el XLSX derivado exacto que efectivamente se procesa, con su SHA-256. La huella del original en opciones es procedencia declarada por el administrador y calculada por la utilidad, no una firma ni una verificación del original por el servidor (que no recibe los 193 MB).

## Flujo de Importaciones existente

1. POST /api/v1/archivos, multipart tipo=IMPORTACION y archivo=<XLSX derivado>. Reutiliza autorización, MIME/tamaño y almacenamiento existentes.
2. POST /api/v1/importaciones con archivoId, fuente=HOJA_VIDA_HISTORICA y **opciones tomadas de la propiedad opciones del sidecar**, no el sidecar completo.
3. POST /importaciones/:id/procesar → 202; seguir su trabajo. GET /importaciones/:id/registros permite revisar clasificaciones, motivos y valoresNormalizados.discrepancias.
4. Confirmar solo las filas LISTA mediante la decisión individual o por lote existentes. Una fila EN_CONFLICTO/DUPLICADA/INCOMPLETA no se fuerza a consolidar.
5. POST /importaciones/:id/consolidar con registros y claveIdempotencia → 202. El motor confirma cada fila en su propia transacción bajo lease, incluida auditoría/procedencia; errores no revierten las demás filas válidas.

Ejemplo de opciones para este libro (usar la huella real del sidecar):

```json
{
  "hojas": [
    {
      "nombre": "Base de Datos",
      "filaEncabezado": 1,
      "columnas": {
        "placa": "A",
        "marca": "E",
        "serie": "F",
        "modelo": "P",
        "tipoUso": "T"
      }
    }
  ],
  "origenHistorico": {
    "nombre": "Hojas_Vida_Salas_Informatica.xlsm",
    "sha256": "1f480a7e316dd5ff6d032382b93e82af6fecd842a3ab6f83894c841d29dac35f",
    "hoja": "Base de Datos",
    "tabla": "BD",
    "rango": "A1:AC1155"
  }
}
```

Son obligatorios origenHistorico con nombre .xlsm, SHA-256, hoja Base de Datos, tabla BD y rango declarado, además del mapeo explícito. Esta versión admite solo la hoja/fila de encabezado y columnas de la tabla revisada. Se pueden omitir columnas técnicas de la selección, pero no la identidad ni todos los datos técnicos; no se remapean otras columnas a escondidas. Si el libro cambia, se revisa/versiona el mapeo.

Crear, procesar, revisar y confirmar importaciones mantiene administración global y propiedad del lote, como el recorrido común vigente. Este bloque de Núcleo no implementa nuevas pantallas ni cambia la autenticación de Plataforma.

## Precedencia y revisión

- Completa la **base histórica HojaVida.datosTecnicos**, nunca Elemento.datosTecnicos. Fusiona únicamente claves ausentes o vacías, conservando el resto del expediente y su identidad.
- Los vacíos del Excel se omiten; no borran valores. Cero y otros valores literales no se convierten en vacíos. No hay equivalencias numéricas/semánticas automáticas entre valores de tipos distintos.
- Un valor distinto en HojaVida o una corrección explícita en Elemento (incluido null/vacío explícito) genera EN_CONFLICTO y discrepancias con campo, fuente, valor guardado e histórico. No sobrescribe ninguna fuente. Un nuevo dato igual a la corrección puede completar la base sin cambiar el valor vigente.
- Una fila con todos sus valores ya incorporados es DUPLICADA. Códigos repetidos dentro del archivo quedan DUPLICADA incluso si tenían otra discrepancia, conservando sus motivos. Una ambigüedad en la base queda EN_CONFLICTO.
- Se bloquea el elemento y se vuelven a comprobar identidad única y valores antes de escribir. Si cambiaron tras staging, la consolidación falla sin modificarlo y el motor registra el error de fila para revisión. No se fuerza la decisión previa sobre datos nuevos.
- Reejecutar el mismo registro devuelve su resultado consolidado; un nuevo lote con datos iguales se clasifica duplicado y no crea otra hoja. Dos lotes concurrentes se revalidan bajo bloqueo: no sobrescriben la base.

Revisión significa mantener la fila detenida: no se agregó un botón de forzar ni una resolución automática. Si se quieren incorporar otros campos independientes, preparar una nueva importación explícita omitiendo del mapeo el campo discrepante y conservar ambos lotes; no editar silenciosamente el staging. Si el código no es fiable se resuelve la identidad antes de cualquier consolidación.

La generación PDF 28/29 ya mezcla por campo base histórica y correcciones vigentes; por ello el dato incorporado puede aparecer en una **nueva** captura cuando no haya una corrección que lo sustituya. Los documentos/instantáneas previos no se recalculan ni se alteran.

## Procedencia por campo

Cada resultado consolidado conserva registroId, archivoId derivado, hoja, fila, elementoId, hojaVidaId, versión de adaptador, campos incorporados y origenHistorico. Importacion conserva actor/opciones/fecha/huella de archivo; consolidadoEn y auditoría señalan cuándo se incorporó. El vínculo de procedencia sigue el patrón existente de MANTENIMIENTO mediante RegistroImportacion.resultado.

GET /api/v1/hojas-vida/elementos/:elementoId/procedencia devuelve una entrada por campo incorporado, con valor histórico y referencias anteriores. Requiere JWT, DOCUMENTO_HOJA_VIDA_GENERAR y ámbito actual del elemento (o administrador), en lectura RepeatableRead. Devuelve lista vacía si no hay datos consolidados por esta fuente; no inventa procedencia de valores manuales o del antiguo HOJA_VIDA v1. Las filas conflictivas se revisan en Importaciones y no se presentan como campos incorporados. El inventario de rutas se amplió con este GET; no se reejecutó su smoke PostgreSQL.

## Evidencia y límites

Comandos ejecutados: build, lint, TypeScript sin emisión y verify-tecnicos-historicos.cjs con el XLSX derivado real. Correctos: fila válida, identidad ambigua/ausente, códigos repetidos, fórmulas, vacíos que conservan campos previos, reejecución sin duplicado y conflicto con corrección vigente que permanece intacta. Se probó consulta de procedencia por campo y rechazo fuera de ámbito. El lector/hilo XLSX y PDF son reales; persistencia/transacciones/lease están simulados. No se abrió una conexión a la base operativa.

Se generaron y reabrieron antes-importacion.pdf y despues-importacion.pdf; extracción pypdf comprobó SERIE-HISTORICA, MARCA-HISTORICA y MODELO-HISTORICO únicamente en la copia nueva, manteniendo la anterior. Artefactos ignorados por Git en .temp/tecnicos-historicos-qa. La comprobación no equivale a aceptación persistente ni a prueba de todas las filas institucionales.

Para aceptación exclusiva confirmada (preparada, no ejecutada porque no está configurada):

```powershell
$env:TEST_DATABASE_URL = '<URL exclusiva test/prueba, distinta de DATABASE_URL>'
$env:TEST_DATABASE_CONFIRMED = 'true'
npm run verify:tecnicos-historicos-db
```

El guard rechaza antes de conectar un entorno no confirmado. Reutiliza el smoke de adaptadores con AppModule, Jobs/worker, XLSX, PostgreSQL/Storage reales y JWT sustituido, sobre esquema y archivos temporales. Añade fila válida, procedencia, duplicación/reejecución, desconocida y conflicto con corrección vigente. Falta ejecutarlo en el entorno autorizado, contrastar las coincidencias reales y verificar concurrencia, rollback/fallos y Cosmos oficial. La ambigüedad se comprobó con simulación; las restricciones reales pueden impedir crear deliberadamente dos elementos vigentes iguales.

## Campos fuera del bloque y continuidad

No se importan B/C/D (dependencia/ubicación/nombre), G/H (columna auxiliar/código interno), fechas I/AA, facturas/precio/garantía/proveedor u otras columnas, especificaciones U, manual V, accesorios W, estados X/Z ni responsable Y. Algunos pueden tener una correspondencia futura, pero este bloque solo homologa los cuatro campos técnicos E/F/P/T y la clave A. Requieren acuerdo de tipos/claves, fechas y precedencia; en particular Última revisión no se interpreta como fecha efectiva del dato técnico. No se cambian ubicación, responsabilidad, estados ni historia de mantenimiento. No se da de alta un equipo sin identidad exacta.

El entregable 32 sigue parcial: ya tenía MANTENIMIENTO y ahora incorpora este origen técnico; faltan otros orígenes/acuerdos históricos. Siguiente paso concreto: aceptar este recorrido en base exclusiva, revisar códigos sin correspondencia y luego acordar el siguiente origen del 32. No se inició otro bloque.

Métricas del Plan de Núcleo: inicial/final **30/32 implementados (93,75 %), parciales 09 y 32**. Aceptación suficiente inicial/final **9/32 (28,13 %)**. No se suma un entregable completo ni aceptación por extraer el archivo, compilar o simular persistencia. PDF sigue siendo la salida elegida en 28/29; RF-083 no cambia por esta importación.

Archivos nuevos: importacion-tecnicos-historicos.service.ts, scripts/extraer-bd-hojas-vida.py, scripts/verify-tecnicos-historicos.cjs y contrato 17. Modificados: activos.module.ts, hojas-vida.service.ts/controller.ts (procedencia), package.json, verify-import-adapters.cjs (escenario protegido), inventario de rutas, contratos 08/15/CHANGELOG, Plan 02, precedencia/depuración, trazabilidad y continuidad. Sin migraciones nuevas ni cambios de Frontend/Plan 04/Informe 4 de Plataforma.
