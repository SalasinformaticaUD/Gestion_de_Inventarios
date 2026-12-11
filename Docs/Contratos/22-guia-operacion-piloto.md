# Guía operativa de Plataforma y piloto

## Alcance y responsables

Backend NestJS único, PostgreSQL/Prisma y almacenamiento local; JobsWorker corre dentro del mismo proceso. Detener HTTP sin detener ese proceso no detiene los trabajos. Esta guía prepara operación; no registra un despliegue ejecutado. El responsable operativo confirma destinos y respaldos; el dueño funcional aprueba datos/resultados; el responsable Cosmos confirma identidad/permisos. Nombres, ventana, RPO/RTO y retención deben completarse antes de habilitar el piloto.

## Preparación y configuración

Ejecutar desde backend. Usar la versión de Node acordada para el despliegue, compatible con dependencias/lockfile, PostgreSQL y pg_dump/pg_restore compatibles con su versión. Conservar versión del código, package-lock y assets documentales del release. Instalar con `npm ci`, generar cliente con `npx prisma generate`, compilar con `npm run build`. Si Windows informa DLL ocupada, coordinar la parada del proceso propietario y repetir; no terminar procesos ajenos automáticamente.

Inyectar secretos por el mecanismo del entorno; no copiarlos a Git, documentación o logs. DATABASE_URL y STORAGE_ROOT deben apuntar al piloto separado. FRONTEND_URL es el origen exacto, COSMOS_AUTH_REQUIRED=true y issuer/audience/JWKS deben ser oficiales. Configurar límites MAX_FILE_SIZE_MB/MAX_PACKAGE_SIZE_MB. COSMOS_ASSIGNMENTS_URL/TOKEN son de consulta de destinatarios, no administración de roles. Preflight usa además OPERATIONAL_DATABASE_URL/OPERATIONAL_STORAGE_ROOT solo para comparar separación y PILOT_ENVIRONMENT_CONFIRMED=true; no carga .env. Ejecutar `node scripts/preflight-piloto.cjs` tras build. Un resultado válido no comprueba conectividad ni permisos.

## Migraciones y arranque

Revisión operativa: `main.ts` no habilita enableShutdownHooks. No asumir que una señal ejecuta los hooks de destrucción o espera trabajos activos: comprobar salida efectiva de todas las instancias antes del respaldo y probar parada del supervisor. Una parada abrupta puede dejar leases que deban recuperarse al reiniciar.

En base nueva, migrate status puede devolver código no cero por migraciones pendientes esperadas; revisar que correspondan al release. No confundir ese caso con divergencia o migración fallida, que sí impiden continuar. Después de migrate deploy el estado debe quedar actualizado.

1. Confirmar destino, ventana y ausencia de escritores. Para entorno con datos, crear respaldo conjunto según contrato 14 antes de migrar; conservar versión anterior del backend y configuración por separado.
2. Ejecutar `npx prisma migrate status`. Ante migraciones fallidas o divergencia, detener y diagnosticar; no usar migrate reset ni db push como reparación.
3. Ejecutar `npx prisma migrate deploy`, `npm run seed` y nuevamente `npx prisma migrate status`. El seed sincroniza catálogo de permisos; no crea usuarios/roles ni concesiones Cosmos. No afirmar aplicación de migraciones por haber compilado.
4. Iniciar mediante el supervisor del despliegue con `npm run start:prod`. Confirmar PORT y acceso de red; API `/api/v1`, salud `/api/v1/health`, documentación `/api/docs`.
5. Probar con sesión autorizada consulta por ámbito, solicitud de trabajo y descarga de resultado; comprobar denegación sin token. Un health 200 solo comprueba proceso/PostgreSQL, no Storage ni Cosmos.

## Respaldo y restauración

Procedimiento vinculante: contrato 14. Detener API, workers y todos los escritores; declarar BACKUP_QUIESCED=1 y ejecutar `npm run backup:platform`. Retirar la declaración al terminar. Unidad completa: database.dump + storage + manifest.json. Restringir acceso y verificar copia externa acordada; dump aislado no recupera binarios.

Restauración exige destino explícito, esquema ausente con el mismo nombre que el manifiesto y almacenamiento nuevo. Configurar RESTORE_DATABASE_URL, RESTORE_STORAGE_ROOT y RESTORE_QUIESCED=1; ejecutar `npm run restore:platform -- '<directorio de respaldo>'`. No sobrescribe destino existente ni habilita tráfico. Si restaura DB pero falla publicar disco, mantener fuera de servicio y diagnosticar/provisionar otro destino; no borrar automáticamente el resultado parcial. Verificar IDs, asociaciones, migraciones, huellas y lecturas autorizadas antes del cambio de destino.

## Diagnóstico

Restauración: si el manifiesto utiliza public, una base nueva puede traerlo creado; preparar el destino según contrato 14, pues el script no elimina ese esquema. Retirar RESTORE_QUIESCED al terminar; conservar el destino fuera de servicio hasta validarlo.

| Síntoma | Comprobación y respuesta |
| --- | --- |
| 401/403 | Revisar vigencia/issuer/audience/JWKS, permisos y ámbitos de la sesión; no desactivar auth para resolverlo. |
| Health 503 | Revisar PostgreSQL/red/configuración con operador; logs dependency_unavailable/recovered no imprimen URL. |
| Trabajo pendiente | Revisar tipo registrado, proceso activo, cola y capacidad. No modificar estado/lease manualmente para forzar éxito. |
| Trabajo fallido | Consultar código, correlación e intentos; revisar TRABAJO_FALLIDO. Resolver alerta no reintenta el trabajo. Usar reintento/idempotencia del contrato del proceso. |
| Descarga 409 | Confirmar finalización y archivo asociado; no publicar binario parcial. |
| Archivo no disponible | Revisar existencia/huella/permisos del Storage configurado; conservar evidencia, restaurar mediante procedimiento. |
| CORS | Comparar origen del navegador y FRONTEND_URL; no sustituir por comodín con credenciales. |

Para métricas usar un recorte acotado de logs por escenario con resumir-metricas-piloto.cjs (contrato 21). Conservar correlación/códigos sin JWT, contraseñas, documentos o rutas sensibles. No ejecutar verificadores históricos que puedan usar DATABASE_URL sin revisar su destino; aceptación persistente requiere TEST_DATABASE_URL exclusiva confirmada.

## Reversión

No existe down migration automática. Antes del cambio, evaluar compatibilidad de la versión anterior con el esquema nuevo. Si no está acreditada, detener escritores, conservar evidencia y recuperar respaldo conjunto en destino nuevo; validar y cambiar configuración/tráfico mediante responsable operativo. Toda restauración pierde los cambios posteriores al corte: documentar el intervalo y obtener decisión del responsable antes del cambio. Revertir solo el ejecutable no revierte datos ni archivos.

Comprobación de esta guía: nombres de scripts, variables, rutas y comportamiento contrastados con package.json, configureApp, main, seed y herramientas de respaldo/restauración. Sin comandos de despliegue o DB ejecutados en esta entrega. Checklist de ejecución: contrato 23.
