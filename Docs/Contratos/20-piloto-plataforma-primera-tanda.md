# Piloto Plataforma — primera tanda, semanas 9 y 10

## 1. Preparar ambiente y variables

Preparación local disponible: `node scripts/preflight-piloto.cjs` desde backend tras build. Usa solo variables explícitas del proceso, no carga .env ni imprime URLs/credenciales. Exige configuración de producción con auth, confirmación PILOT_ENVIRONMENT_CONFIRMED=true, DATABASE_URL de piloto distinta de OPERATIONAL_DATABASE_URL y STORAGE_ROOT absoluto sin superposición con OPERATIONAL_STORAGE_ROOT. Las variables OPERATIONAL_* solo se usan para comparación; no conectan a operación. No registrar sus valores en documentos ni Git.

El preflight no aprovisiona recursos ni verifica disponibilidad. Responsable operativo debe proporcionar destino separado, origen Frontend, issuer/audience/JWKS oficiales, almacenamiento y credenciales mediante el gestor seguro del despliegue. Revisar red/permisos y respaldo antes de migrate deploy/seed. Nunca ejecutar scripts de aceptación antiguos que puedan heredar DATABASE_URL operativa. Aceptación automatizada conserva TEST_DATABASE_URL exclusiva y TEST_DATABASE_CONFIRMED=true.

Ejecutado: self-check sintético de configuración correcta, incompleta, misma base y almacenamiento superpuesto. No se ha preparado/desplegado un ambiente real: faltan destinos y configuración Cosmos oficial confirmados. Casilla original permanece abierta con subtarea de preparación técnica completada.

## 2. Importaciones reales controladas con dueños funcionales

Procedimiento preparado, ejecución pendiente. Seleccionar un archivo pequeño autorizado por fuente ya implementada, responsable funcional y actor administrativo de piloto. Registrar identificador y SHA-256 del original, fuente/versión/opciones, cantidad esperada y correspondencias exactas aprobadas. Usar contratos 08/17 para mapeo, sin transformar identidad por aproximación.

1. Confirmar preflight y disponibilidad de API/worker/almacenamiento piloto; guardar evidencia de versión desplegada y migraciones.
2. Cargar original autorizado en POST /api/v1/archivos, tipo IMPORTACION. Registrar archivoId y hash devueltos.
3. POST /api/v1/importaciones con archivoId, fuente y opciones del contrato; registrar importacionId.
4. Procesar, consultar Jobs y revisar staging. Conservar clasificaciones y motivos; confirmar solo LISTA aprobadas por el dueño funcional.
5. Consolidar una selección pequeña; registrar trabajo y resultados por fila. Para profesores, comprobar borrador y publicación completa explícita; no confundir consolidación con publicación.
6. Repetir solicitud con la misma clave cuando el contrato la admite y comprobar que no duplica efectos. Revisar procedencia y valores con el responsable.
7. Registrar conformidad o hallazgos y detener siguiente lote ante diferencias. No borrar registros para simular reversión; aplicar el procedimiento de recuperación acordado.

Evidencia requerida: fuente, archivoId/hash, lote/trabajos, filas confirmadas/omitidas/fallidas, IDs consolidados, actor, fecha y aceptación del dueño. No se cargan datos reales ni se firma conformidad sin participante y entorno confirmados. No existe evidencia de ejecución de esta tarea en esta tanda.

Siguiente tanda tras estas dos tareas: mediciones p95/trabajos masivos y validación de alertas/recuperación, según Plan 04. No iniciada aquí.
