# 37 — Ámbito de aulas de Inventarios desde Cosmos

La decisión aprobada para el entregable 09 usa al responsable publicado por Cosmos como fuente del ámbito de aula de Inventarios. La asignación delimita dónde puede actuar el usuario. Los permisos de cada operación siguen siendo los devueltos por Cosmos y exigidos por Inventarios.

## Consulta durante una petición

En modo ME, Inventarios usa el mismo Bearer de la petición para consultar `GET /auth/me` y, para perfiles no administradores, `GET /aulas` en Cosmos. Se usa el mismo origen y prefijo de la URL configurada en `COSMOS_AUTH_ME_URL`. El catálogo es un arreglo con UUID de aula y `responsable.id` o responsable nulo. Se incluyen únicamente las aulas cuyo `responsable.id` coincide con el ID autenticado. Se consulta en cada petición y el ámbito efectivo se puede inspeccionar en `GET /api/v1/sesion`.

Cosmos exige el acceso a su módulo de aulas y `AULAS_LEER` o su acceso auxiliar equivalente. Si el catálogo responde 403, el usuario obtiene ámbito de aulas vacío. Un 401 rechaza la petición y una caída o respuesta inválida devuelve 503. El perfil global conserva su acceso según las reglas vigentes. El modo JWKS conserva sus ámbitos por claims.

## Correspondencia de identificadores

Cuando ambos catálogos comparten UUID se usa la coincidencia exacta. Para catálogos con UUID distintos, configurar `COSMOS_AULAS_MAP` como objeto JSON de UUID de Cosmos a UUID de Ubicacion en Inventarios, con correspondencia uno a uno. Con mapa configurado, solo se consideran las equivalencias explícitas. El despliegue debe cotejar que cada destino sea el aula correspondiente en Inventarios.

Ejemplo de estructura con identificadores ficticios:

```dotenv
COSMOS_AUTH_REQUIRED=true
COSMOS_AUTH_MODE=ME
COSMOS_AUTH_ME_URL=https://cosmos.ejemplo/auth/me
COSMOS_AULAS_MAP={"11111111-1111-4111-8111-111111111111":"22222222-2222-4222-8222-222222222222"}
```

## Bodega y trabajos

La implementación y las decisiones posteriores se registran en el [contrato 38](38-cosmos-bodega-y-autorizacion-jobs.md).

Las rutas de insumos y entregas exigen el permiso de la acción y, para usuarios delegados, el ámbito lógico `BODEGA`. La asignación de responsable de un aula aporta exclusivamente ámbitos de aula. Falta definir si, para la bodega única del flujo actual, los permisos de bodega asignados en Cosmos bastan para otorgar ese ámbito o si Cosmos debe publicar una asignación separada. Si se requieren bodegas independientes, el contrato debe indicar sus identificadores y asignaciones.

El recorrido de aulas anterior utiliza el Bearer de la petición. Para comprobar al autor de un trabajo en ejecución se requiere un contrato de consulta por `autorId` con identidad de servicio y respuesta vigente de cuenta, permisos y ámbitos. Se debe distinguir una denegación de una indisponibilidad temporal. El alcance de implementación y aceptación de Jobs permanece pendiente.

La aceptación desplegada debe comprobar sesión y acceso por aula con permisos efectivos, reasignación en Cosmos, UUID locales y respuesta sin permiso de leer el catálogo. Las pruebas focalizadas del consumidor sustituyen las respuestas HTTP de Cosmos.
