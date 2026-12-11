# 38 — Autorización de bodega y trabajos con Cosmos

## Bodega única

Cualquiera de `BODEGA_CONSULTAR`, `BODEGA_INGRESAR`, `BODEGA_ENTREGAR` o `BODEGA_AJUSTAR` concede el ámbito lógico `BODEGA`. Las rutas siguen exigiendo el permiso concreto de la acción. La asignación de un aula y los permisos de bodega son independientes.

## Trabajos

Con `COSMOS_AUTH_REQUIRED=true`, el worker consulta `GET /integraciones/inventarios/usuarios/:id/autorizacion` al reclamar cada intento. Usa el mismo origen y prefijo que `COSMOS_AUTH_ME_URL`, con el Bearer de servicio `COSMOS_INVENTARIOS_SERVICE_TOKEN`. Cosmos exige la credencial independiente y consulta la cuenta, los roles, los permisos y las aulas vigentes. En Inventarios se reutiliza la correspondencia de UUID del contrato 37. El trabajo conserva el autor, sin almacenar su Bearer.

Los trabajos de LAI, hojas de vida, lotes y paquetes comprueban los permisos y los ámbitos exigidos por cada recorrido. Las importaciones, publicación de inventario oficial y conciliación conservan la autorización global. La recuperación técnica de archivos mantiene su ejecución de mantenimiento del sistema. Se consulta antes de ejecutar cada intento.

Una denegación del autor o del ámbito marca el trabajo como fallido sin reintento automático. Fallos de red, credencial de servicio inválida o indisponibilidad siguen el límite de reintentos de Jobs. El código de error queda en el estado del trabajo.

## Activación y aceptación

1. Desplegar los dos backends y aplicar la migración de Cosmos `20261113100000_inventarios_permissions`. Asignar los permisos aprobados a los perfiles de prueba.
2. Configurar el secreto de servicio de al menos 32 caracteres en ambos backends, la URL oficial `COSMOS_AUTH_ME_URL` en Inventarios y las equivalencias de aulas cuando sean necesarias.
3. Probar las acciones separadas de bodega y el acceso delegado. Encolar un LAI, reasignar su aula antes de que el worker lo reclame y verificar el rechazo sin nuevo resultado. Repetir con permiso retirado, cuenta inactiva y caída temporal de Cosmos.
