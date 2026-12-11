# 26 — Incorporación de LAI histórico 306

## Alcance y autorización

Backend Núcleo, 10/11/2026. Adaptador `LAI_HISTORICO`, versión `1`, sobre Importaciones/Jobs/Storage publicados. Administrador global, JWT obligatorio e importación/archivos propios. No habilita permisos delegados por aula ni inventa verificación de revocación del actor dentro del worker. No incluye interfaz Frontend.

## Recorrido HTTP

Todas las rutas usan `/api/v1`:

1. Cargar el original XLSX mediante el contrato vigente de archivos, tipo IMPORTACION.
2. `GET /lai/importaciones/archivos/:archivoId/normalizado`: descarga autorizada de una copia de lectura XLSX sin fórmulas ejecutables ni celdas combinadas. Subirla con el mismo contrato de archivos.
3. Crear `/importaciones` con fuente `LAI_HISTORICO`, archivo de lectura y opciones siguientes; usar el DTO publicado de Importaciones para los campos comunes.
4. `POST /importaciones/:id/procesar`; seguir su trabajo existente. Consultar `GET /lai/importaciones/:id/previsualizacion?pagina=1&tamano=25` (máximo 100): fecha tipada, procedencia, diagnósticos, candidatos y plan temporal. Incluye conteos consolidados/con error; progreso 100 del trabajo no acredita todas las filas incorporadas.
5. `POST /lai/importaciones/:id/registros/:registroId/revisar` confirma por fila el significado físico y la fecha efectiva. Después usar las decisiones CONFIRMAR del contrato de Importaciones, individual o lote.
6. `POST /importaciones/:id/consolidar` con registros seleccionados y claveIdempotencia según DTO vigente; consultar Jobs y la previsualización. Una fila fallida no revierte otras válidas. Reintentar consulta primero el resultado existente.

```json
{
  "archivoOriginalId": "UUID-original",
  "ubicacionId": "UUID-aula-existente",
  "versionPlantilla": "306-1.1",
  "hojas": [{
    "nombre": "GIF-PR-003-FR-004", "filaEncabezado": 16,
    "columnas": {"placa":"A","serie":"B","descripcion":"C","nombre":"D","marcaModelo":"E","estado":"F","funcionario":"G","fisico":"H","arka":"I","erp":"J","observaciones":"K"}
  }]
}
```

Revisión (actor/fecha de revisión los fija el servidor):

```json
{
  "confirmarLevantamiento": true,
  "fechaEfectiva": "2026-07-15T05:00:00Z",
  "justificacion": "Confirmación documental de presencia física en el aula"
}
```

Fecha efectiva exige zona y el día de Bogotá debe coincidir con la fecha fuente revisada. Opcional `correccionFecha: { fecha: "YYYY-MM-DD", justificacion: "...", archivoRespaldoId: "UUID" }`: respaldo existente propio IMPORTACION/EVIDENCIA y justificación; se conserva original, corrección, autor y FK al respaldo. Fechas vacías, inválidas, fórmulas o ambiguas permanecen en staging. Opción `formatoFechaTexto: "DD/MM/YYYY"` permite declarar el formato textual explícito.

## Fuente, identidad y efectos

Muestra institucional 306: E147 `Actualizado:`, F147 serial Excel 46218 = 2026-07-15; D3 es aprobación de plantilla 14/04/2025 y E3 versión 1.1. No confundir aprobación, actualización, instante físico confirmado e incorporación. Se conservan fecha original tipada, archivo/sha, hoja/fila, versión y revisión. Solo rangos 17–75, 79–131 y 135–138 de la hoja principal. Identidad por placa normalizada única considerando también elementos inactivos; sin placa, duplicidad o ambigüedad requieren depuración, sin alta ni coincidencia aproximada automática. Personas, «Activo» y marcas X se conservan como literales: no asignan responsabilidad ni estados.

La copia es necesaria por TypeError `MergeValue.toString` del lector compartido con celdas combinadas nulas del original. Núcleo conserva validación ZIP/límites y solo trata ese fallo específico; no cambia Plataforma. Compara valores y coordenadas contra el original, valida SHA y detecta duplicados sobre todo el original. Fórmulas descriptivas se conservan pasivas; no se evalúan. Una placa calculada no se consolida.

Bajo bloqueo del elemento y KEY SHARE de ubicación se revalidan fuente, aula, identidad, revisión y períodos. Corrobora una asignación coincidente o inserta un período libre limitado por siguiente asignación, verificación, tránsito o baja; no recorta ni reescribe períodos existentes. Conflictos muestran ambas fuentes. Puede adelantar vigenteDesde (existencia), preservando creadoEn. Solo completa ubicación actual nula si no hay evento posterior y estado EN_UBICACION; no cambia responsabilidad, estados administrativos/operativos, obsolescencia o tránsito. Filas ausentes no causan bajas. Antecedente inmutable, auditoría y período se guardan en la transacción de fila; unicidad SHA/hoja/fila evita duplicar efectos entre importaciones.

## Ejecución y límites de evidencia

`npm run verify:lai-historico`: 54 unitarias (37 nuevas) y 8 HTTP, aprobadas; archivo real y lógica real con persistencia/leases/Storage y criptografía sustituidos según suite. `npx tsc --noEmit --incremental false`, `npm run lint`, `npm run build`, `npx prisma validate`: aprobados. No acreditan aceptación integrada.

Migración nueva `20261110010000_antecedentes_lai_historicos`: tabla AntecedenteLai, FKs, unicidad y protección histórica, sin reescritura de filas existentes. Requiere migraciones previas. `npm run verify:lai-historico-db` aplica migraciones en esquema temporal exclusivo y limpia al terminar: rechazó antes de conectar, faltan TEST_DATABASE_URL exclusiva y TEST_DATABASE_CONFIRMED=true. Seis casos preparados/omitidos; no hay resultado PostgreSQL.

`prisma generate` encontró EPERM al sustituir DLL en uso; tipos/delegado se actualizaron, pero la regeneración limpia queda pendiente al liberarse el motor. No se detuvieron procesos ajenos. No desplegar sin regeneración y validación persistente.

Métricas inicial/final: 30/32 implementación, 9/32 aceptación. Es un subrecorrido de 32; no cierra los demás orígenes ni RF-079. Pendiente aceptación API/Cosmos/Storage/PostgreSQL reales y conexión Frontend.
