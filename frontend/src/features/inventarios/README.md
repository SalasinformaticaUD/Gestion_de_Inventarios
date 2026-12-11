# Dominio de Inventarios

La estructura del dominio separa responsabilidades para que cada módulo conserve el mismo contrato al pasar de datos simulados a API real.

- `api/`: interfaces, cliente HTTP, adaptadores y mocks.
- `components/`: vistas y componentes de interacción de Inventarios.
- `hooks/`: carga de recursos y estado reusable de React.
- `types/`: contratos del dominio y respuestas paginadas.
- `utils/`: transformaciones puras, paginación y presentación de datos.

Los componentes no acceden a la base de datos. Toda consulta debe entrar por `api/`; los mocks deben respetar los contratos definidos en `types/`.

El protocolo del cliente admite respuestas directas o `{ data, meta, correlationId }`. Las listas se normalizan a `{ items, pagina, tamano, total }`, los filtros se serializan omitiendo únicamente valores vacíos y los errores conservan código, correlación y errores por campo.

`types/estados.ts` concentra los valores válidos de estado para elemento, ubicación, responsabilidad, movimiento, traspaso, baja, importación y bodega. La API conserva la autoridad para asignarlos; el frontend solo los tipa y presenta.

`types/contratos.ts` define los contratos mínimos de `Elemento`, `Ubicacion`, `ProfesorResponsable`, `UsuarioCosmos` e `Insumo` que comparten los adaptadores de API y mock.

Para archivos y procesos asíncronos, el contrato usa `CargaArchivo`, `TrabajoInventario` y `ResultadoDescarga`: carga multipart en `/archivos`, consulta recuperable en `/trabajos/{id}` y descarga en `/trabajos/{id}/resultado`.

Las alertas exponen su `evento` y únicamente las `accionesDisponibles` autorizadas; las notificaciones conservan su estado de lectura mediante el contrato de alertas.

Las solicitudes reales reutilizan el token de Cosmos como `Authorization: Bearer`, además del usuario y ámbitos autorizados en encabezados de contexto. Estos datos solo orientan la solicitud; el backend vuelve a autorizarla.

## Estado de integración

El modo se declara únicamente por entorno: `NEXT_PUBLIC_INVENTARIOS_USE_MOCKS=false` usa la API configurada en `NEXT_PUBLIC_INVENTARIOS_API_URL`; cualquier otro valor usa adaptadores simulados bajo los mismos contratos. Los módulos que aún no tengan una ruta publicada conservan una interacción local claramente separada y no simulan una integración real.

## Auditoría de integración y calidad

La auditoría de las semanas 8 y 9 distingue las validaciones del cliente de la aceptación con servicios desplegados. Una prueba con mocks o HTTP simulado no acredita una operación real de Cosmos, permisos institucionales, Jobs o Storage.

| Alcance | Estado en frontend | Evidencia |
| --- | --- | --- |
| Sesión, encabezados de autorización y ámbitos por aula | Implementado y probado por contrato | `cosmosSession.ts` y `cosmosSession.test.ts` |
| Inventario base, alertas y descargas | API real disponible al definir `NEXT_PUBLIC_INVENTARIOS_USE_MOCKS=false` | `inventariosApi.ts` |
| Bodega, responsables, conciliación, auditoría, LAI, fotografías y expediente técnico | Conectados a rutas reales y protegidos contra doble envío | Adaptadores en `api/` y componentes `*Real.tsx` |
| Movimientos, traspasos, bajas y algunas vistas históricas | Interacción local separada; no se presenta como integración real | `OperacionesApp.tsx` |
| Flujos cruzados con Cosmos y API desplegada | Pendiente de aceptación institucional | Requiere usuarios, permisos, aulas y servicios reales |

Para la calidad del cliente se mantienen foco visible, etiquetas accesibles, mensajes con `role="alert"` o `role="status"`, respeto de `prefers-reduced-motion`, tablas con desplazamiento horizontal y corte de textos largos. Las operaciones críticas bloquean el reenvío mientras esperan la respuesta y advierten que una escritura no se reintenta automáticamente.

La validación manual pendiente debe ejecutarse con el mismo usuario autorizado en Chrome, Edge y Firefox institucionales. Debe cubrir una tabla con nombres extensos, una carga de hasta 10 MB, una conexión limitada, una acción crítica repetida y una consulta restringida a aulas autorizadas.
