# Autenticación y ámbitos de Cosmos

Cuando `COSMOS_AUTH_REQUIRED=true`, las rutas protegidas exigen `Authorization: Bearer <JWT>`. El token debe estar firmado por una clave publicada en `COSMOS_JWT_JWKS_URL`, y debe coincidir con `COSMOS_JWT_ISSUER` y `COSMOS_JWT_AUDIENCE`.

El sujeto autenticado se obtiene de `sub`. El adaptador acepta los siguientes claims de Cosmos, ya sea dentro de `cosmos` o en la raíz del JWT:

```json
{
  "sub": "usuario-cosmos-id",
  "cosmos": {
    "permisos": ["MOVIMIENTO_INICIAR", "BODEGA_CONSULTAR"],
    "roles": ["ADMINISTRADOR"],
    "ambitos": { "aulas": ["uuid-aula", "*"], "bodegas": ["BODEGA", "*"] }
  }
}
```

`ADMINISTRADOR` o `PERMISOS_ADMINISTRAR` omite las comprobaciones de ámbito. En Movimientos se valida que el actor del cuerpo coincida con `sub`, que la creación incluya ámbitos para todos los orígenes y el destino, que la confirmación tenga ámbito del destino y que la resolución tenga ámbito del origen y ubicación final. Bodega exige un ámbito de bodega y el permiso específico de lectura, ingreso, ajuste o entrega.

Mientras `COSMOS_AUTH_REQUIRED=false` (desarrollo y pruebas), los guards permanecen inactivos; producción debe configurar las cuatro variables de Cosmos antes de habilitar rutas protegidas.

`GET /api/v1/sesion` devuelve al frontend solo `usuarioId`, `permisos`, `administrador` y `ambitos` del JWT verificado. Si Cosmos está desactivado, responde 503; no inventa una identidad local. Las escrituras del catálogo de ubicaciones y los flujos de traspaso y baja exigen administrador global mientras se define una política de ámbitos para usuarios delegados. Las rutas de traspaso y baja indican además el permiso específico de la acción; el actor de creación y aplicación se toma de `sub` cuando hay JWT.
