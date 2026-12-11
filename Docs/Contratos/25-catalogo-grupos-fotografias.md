# Catálogo autorizado de grupos similares y fotografías

Fecha: 10/11/2026. Frente: Núcleo. Complementa RF-028 y los contratos existentes de creación, asociación y descarga; no modifica elegibilidad documental ni la política de Storage.

## Consulta de grupos

`GET /api/v1/grupos-similares?buscar=&pagina=1&tamano=25`

JWT y `INVENTARIO_CONSULTAR`; administrador mantiene la excepción del guard existente. Sin identidad configurada devuelve 503, no un catálogo global anónimo. Búsqueda parcial sin distinguir mayúsculas solo por `nombre`, único campo descriptivo del modelo. Se recorta el texto; máximo 200 caracteres. No admite filtros de ámbito o autor enviados por cliente ni otros parámetros desconocidos. Página/tamaño enteros positivos, tamaño máximo 100, desplazamiento compatible con Int32 de Prisma. Entradas inválidas devuelven 400 con filtro público y correlación.

Respuesta sin relaciones completas:

```json
{
  "items": [{ "id": "UUID", "nombre": "Microscopios", "creadoEn": "fecha ISO", "elementosTotal": 3 }],
  "total": 1,
  "pagina": 1,
  "tamano": 25
}
```

Orden por nombre ascendente e ID ascendente. `total` y `items` usan el mismo predicado autorizado dentro de RepeatableRead. El conteo de integrantes se obtiene por relación, sin una consulta de aplicación por grupo; no se retornan sus IDs, nombres ni ubicaciones ni conteos de fotografías ocultas.

## Visibilidad de grupos

Se deriva de las comprobaciones ya existentes de grupos y archivos:

- Perfil limitado: grupo no vacío y TODOS sus integrantes con ubicación actual no nula incluida en las aulas del usuario. No basta una coincidencia parcial. Se consideran todos los integrantes del grupo, sin excluir por vigencia un integrante que la política de las operaciones existentes sí comprueba.
- Administrador o ámbito `aulas=*`: pueden consultar grupos vacíos, multiámbito y con ubicación indeterminada, conforme a la excepción existente de grupo. No se añade propiedad del grupo: el modelo no registra un autor propietario.
- Un grupo de varios ámbitos es visible al perfil limitado solo si cubre todos ellos.
- El acceso al grupo no concede por sí mismo acceso a sus fotografías.

## Fotografías consultables

`GET /api/v1/grupos-similares/:grupoId/fotografias?pagina=1&tamano=25`

Mismo JWT/permiso de consulta, grupo UUID y paginación anterior, sin parámetro buscar. Revalida ámbito de todos los integrantes. Grupo inexistente devuelve 404; fuera de ámbito mantiene el rechazo 403 existente. Respuesta `{items,total,pagina,tamano}`, con items `{id,nombre,mime,creadaEn}`. Orden por fecha de creación descendente e ID ascendente. Filtro y conteo en la misma lectura RepeatableRead.

Se ofrecen exclusivamente fotografías con ArchivoAlmacenado existente de tipo FOTOGRAFIA. Administrador puede leer archivos de otros autores. Para otros usuarios se exige autoría del ARCHIVO y se comprueban TODAS las asociaciones de ese archivo, incluso en otros grupos: ninguno puede estar vacío y, salvo `aulas=*`, todos sus integrantes deben tener ubicación conocida autorizada. Esto reproduce la política real de Storage; no se publica cantidad ni nombre de fotos que no cumplan ese predicado. Si ninguna cumple, devuelve página vacía y total cero, sin afirmar que el grupo carezca de fotos.

Una asimetría preexistente se conserva expresamente: `aulas=*` permite consultar/administrar un grupo vacío, pero no permite a un no administrador leer fotografías enlazadas a grupos vacíos. No se amplían permisos por resolver esa pantalla. La carga existente conserva sus propias reglas.

Se reutilizan:

- `GET /grupos-similares/:grupoId/fotografias/:fotoId`: metadatos; ahora aplica también el filtro de autoría y TODOS los grupos del archivo, evitando ofrecer metadatos que el Storage denegaría al descargar. Si el archivo no es consultable conserva 404 FOTOGRAFIA_ALMACENADA_NO_ENCONTRADA.
- `GET /grupos-similares/:grupoId/fotografias/:fotoId/descarga`: vuelve a validar metadatos/ámbito y luego Storage vuelve a evaluar su política vigente. No se publica ruta física ni URL de acceso libre.
- `POST /grupos-similares`, `POST /grupos-similares/:id/fotografia` y `POST /grupos-similares/:id/fotografias/archivos`: sin cambio de regla o payload. Conservan ELEMENTO_EDITAR, comprobaciones transaccionales y asociación idempotente por grupo/archivo; seleccionar para consultar no ejecuta ninguno de estos POST.

## Frontend

FotografiasReales en Documentos busca/pagina el catálogo y selecciona por nombre, cantidad autorizada y referencia para distinguir homónimos. El ID manual de grupo/foto deja de ser el recorrido principal. La creación conserva sus integrantes explícitos por IDs de elementos autorizados; no se inventa otro catálogo de elementos en esta ronda.

Se diferencian consulta, carga/vinculación y creación. Seleccionar una foto consulta sus metadatos antes de habilitar descarga. Se muestran carga, resultados, páginas vacías y errores con correlación. Se refrescan catálogo/fotos tras crear o cargar. AbortSignal y claves de consulta descartan datos y errores anteriores al cambiar búsqueda aplicada, página, grupo, foto o desmontar. Escrituras con cerrojo, sin reintentos automáticos; ante respuesta perdida se indica actualizar/consultar antes de repetir. Un refresco fallido no convierte una escritura confirmada en fallida.

## Verificación y límites

Desde backend:

```text
npm run verify:grupos-catalogo
npm run verify:grupos-db-e2e
```

Desde frontend:

```text
npm run verify:grupos-catalogo
npm test
```

Ejecutado: 24 unitarias backend en cuatro suites (16 nuevas), 11 E2E HTTP nuevas con servicios/guards reales y persistencia/Storage/verificación JWT simulados. Frontend 221/221 en 22 archivos, 14 nuevas; cliente HTTP y descarte de respuestas probados con simulaciones, no aceptación de navegador. Build y TypeScript de ambos; lint completo backend y dirigido a cuatro archivos frontend aprobados.

Se prepararon seis pruebas PostgreSQL de filtros, conteos, orden, grupos vacíos/multiámbito, autoría, archivo compartido y cambio de ámbito, cotejando con PoliticaArchivoCosmosService. El runner rechazó antes de conectar por falta de TEST_DATABASE_URL exclusiva y TEST_DATABASE_CONFIRMED=true; Jest las detectó y omitió. No se declara aceptación persistente, lectura de binario real ni Cosmos real. Pendiente recorrido de navegador/API/Storage con instancias y usuarios autorizados reales.

Sin nuevas migraciones, índices o dependencias en este bloque. Se reutilizan las relaciones e índices existentes; no se hizo piloto ni EXPLAIN. La migración de ubicación de la ronda anterior no pertenece a este catálogo. Métricas iniciales/finales: 30/32 implementación y 9/32 aceptación. La fotografía compartida ya estaba contabilizada como implementada; este catálogo completa su conexión y aumenta evidencia parcial, sin cerrar una nueva fila o aceptación.
