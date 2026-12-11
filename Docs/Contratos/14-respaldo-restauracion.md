# 14. Respaldo y restauración de base y archivos

Alcance exclusivo de esta entrega: casilla de respaldo/restauración de sección 10, Plan 04. Se conserva el resto del plan sin avanzar en las tareas siguientes.

## Unidad de recuperación

El respaldo conjunto contiene:

- database.dump: archivo PostgreSQL custom del esquema configurado, con estructura, datos, historial de migraciones, funciones, restricciones e índices incluidos por pg_dump.
- storage/: copia de cada archivo registrado en ArchivoAlmacenado, con su ruta lógica. No se incorporan binarios huérfanos que no están registrados en la base.
- manifest.json: formatVersion 1, fecha UTC, esquema, IDs/rutas/tamaños/SHA-256 de archivos y SHA-256 del dump. No contiene credenciales ni JWT.

El manifiesto permite detectar corrupción accidental; no es una firma ni autentica por sí mismo la procedencia del respaldo. El dump puede contener datos del sistema y debe almacenarse en una ubicación con acceso restringido. La salida local predeterminada es backend/.temp, excluida de Git.

## Crear un respaldo consistente

1. Detener API, workers, importadores e integraciones que puedan escribir en la base o almacenamiento. No basta con dejar de recibir peticiones HTTP: los trabajos también escriben.
2. Conservar la configuración del despliegue mediante el mecanismo operativo autorizado, separado del respaldo. Este comando no copia .env ni secretos.
3. Ejecutar desde backend, en PowerShell:

```powershell
$env:BACKUP_QUIESCED = '1'
npm run backup:platform
Remove-Item Env:BACKUP_QUIESCED
```

DATABASE_URL define base/esquema; STORAGE_ROOT define los binarios y BACKUP_OUTPUT_ROOT permite elegir la carpeta de salida. Si STORAGE_ROOT no está definido se usa backend/storage. Las rutas relativas explícitas se resuelven desde la carpeta de ejecución, por lo que se recomienda usar rutas absolutas.

BACKUP_QUIESCED es una declaración del operador: el script no detiene otros procesos ni garantiza por sí mismo que no haya escritores. Valida cada binario registrado, copia los archivos, crea el dump, comprueba que pg_restore pueda listar su contenido, detecta cambios en metadatos y verifica el manifiesto. Si falla elimina únicamente la carpeta aleatoria incompleta que acaba de crear. Los respaldos anteriores se conservan.

Reanudar el origen solo después de que el comando termine y se confirme su estado. Copiar la unidad completa a la ubicación de respaldo acordada; un dump aislado no permite recuperar los archivos físicos.

## Restaurar sin sobrescribir el origen

1. Mantener el destino fuera de servicio, sin API, workers ni otros escritores. Conservar el respaldo sin modificaciones.
2. Provisionar una base destino que no tenga el esquema indicado en el manifiesto y una ruta de almacenamiento que todavía no exista. No se remapea el nombre del esquema. Si el respaldo usa public y la base nueva ya lo crea, el administrador debe preparar explícitamente un destino sin ese esquema; el comando nunca lo elimina ni vacía automáticamente.
3. Configurar un destino explícito y ejecutar:

```powershell
$env:RESTORE_DATABASE_URL = '<URL PostgreSQL del destino, con el mismo schema del respaldo>'
$env:RESTORE_STORAGE_ROOT = '<ruta absoluta nueva para los archivos restaurados>'
$env:RESTORE_QUIESCED = '1'
npm run restore:platform -- '<ruta absoluta del directorio platform-backup-...>'
Remove-Item Env:RESTORE_QUIESCED
```

RESTORE_DATABASE_URL es obligatorio y no cae implícitamente en DATABASE_URL. El comando rechaza un esquema o directorio destino existentes. No usa --clean, no vacía tablas y no elimina esquemas.

Antes de restaurar comprueba formato del manifiesto, archivos regulares, rutas confinadas, entradas repetidas, tamaños/huellas y legibilidad del dump. No admite enlaces simbólicos en las rutas respaldadas. Copia los binarios a una carpeta de preparación y vuelve a verificar las copias. pg_restore usa --exit-on-error y --single-transaction. Después compara los metadatos restaurados con el manifiesto y publica el almacenamiento por rename.

No hay una transacción distribuida entre PostgreSQL y disco. Ante cualquier fallo el destino debe seguir fuera de servicio. Si PostgreSQL ya confirmó y la publicación de archivos falla, el comando devuelve error; el esquema puede quedar restaurado sin almacenamiento publicado. No debe arrancarse ni borrarse automáticamente para reintentar: revisar el fallo o provisionar otro destino vacío. El respaldo original no se modifica.

4. Confirmar migraciones, registros, referencias y lectura de binarios mediante la aplicación; revisar la configuración de acceso antes de habilitar el destino. La habilitación y el cambio operativo del origen al destino no los realiza el script.

Los respaldos conjuntos actuales requieren manifest.json formatVersion 1. Los dumps anteriores de backup:database, que no contienen almacenamiento/manifiesto, siguen siendo respaldos de base únicamente y no son entradas de restore:platform.

## Comprobación reproducible realizada

```text
npm run verify:restore
```

El comando compila el backend para utilizar StorageService y ejecuta un verificador de integración; no ejecuta pruebas unitarias. Crea un esquema aleatorio con las 23 migraciones y seed técnico, y dos binarios reales: PNG de evidencia y XLSX original de inventario. Vincula archivos con elemento/inventario, registra auditoría y un trabajo con resultado JSON.

Se ejecutan los comandos reales de respaldo y restauración. Se introducen cambios posteriores, se elimina exclusivamente el esquema temporal creado por el verificador y se recupera el corte original en almacenamiento nuevo. Se comprueban:

- 23 migraciones, 20 permisos y ausencia del registro agregado después del respaldo.
- Nombre original del elemento, IDs y asociaciones FK recuperados; resultado JSON del trabajo conservado.
- Dos binarios exactamente iguales, leídos con StorageService y política de autorización reales, usando identidad administrativa técnica de control.
- Auditoría restaurada que sigue rechazando edición y borrado; FK que impide borrar evidencia asociada.
- Rechazo de destino existente, falta de destino explícito o declaración de pausa, dump/binario alterados, binario ausente y ruta que intenta salir del respaldo.
- Rechazo de respaldo de un origen incongruente y limpieza solo de su copia incompleta, conservando el respaldo válido anterior.

El esquema y carpetas de control se eliminan al terminar, comprobando que pertenecen a los recursos temporales del verificador. Se conserva un resumen sin credenciales en backend/.temp/restore-qa/resultado.json.

## Límites operativos conservados

La evidencia acredita recuperación conjunta en PostgreSQL y disco reales con datos sintéticos; no afirma un simulacro sobre toda la base operativa ni aceptación institucional. No se alteró ni restauró la base operativa. Retención, periodicidad, ubicación externa, RPO/RTO y responsables requieren el acuerdo institucional pendiente de sección 3.5. No se programó limpieza ni respaldo automático.
