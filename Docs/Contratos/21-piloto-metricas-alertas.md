# Piloto: métricas y alertas — segunda pareja

Fecha: 09/11/2026. Alcance: preparación y comprobaciones puntuales de las tareas tercera y cuarta de semanas 9/10.

## Métricas

Desde backend: `node scripts/resumir-metricas-piloto.cjs --self-check`. Para analizar evidencia real: `Get-Content -LiteralPath '<log del escenario autorizado>' | node scripts/resumir-metricas-piloto.cjs`.

Acepta líneas JSON y prefijos del logger Nest; ignora líneas no reconocidas y duraciones inválidas. Informa tamaño de muestra, p95 nearest-rank, máximo y advertencia de muestra escasa (menos de 20). Usa un archivo separado por consulta/escenario y tamaño de lote: el resumen agrega GET por resultado y Jobs por categoría, no identifica consultas individuales. No imprime líneas originales, IDs, filtros ni credenciales. Leer solo un recorte acotado del escenario, no todo el histórico de producción.

Self-check correcto: 20 muestras sintéticas de 1 a 20 ms producen p95=19 ms. Ese número verifica el cálculo y no mide el aplicativo. Jobs mide intentos, incluidos fallidos: no representa espera de cola ni latencia total de un lote. Para medición real conservar además inicio/fin del trabajo padre, volumen, versión, errores y concurrencia. No se fijan objetivos sin acuerdo ni se inventa una medición de PostgreSQL.

## Alertas y recuperación

`node scripts/verify-alertas-recuperacion-focused.cjs` usa JobsService y AlertasService compilados con persistencia simulada. Comprueba fallo reintentable sin alerta terminal, fallo al agotar intentos con TRABAJO_FALLIDO, repetición sin nueva publicación y rechazo de efecto con lease ajeno. Aserciones correctas. No acredita rollback, locks ni reinicio abrupto en PostgreSQL; el doble no simula esas garantías. Complementa el smoke anterior del worker/health sin repetir el procesamiento de 10.000 filas.

Aceptación pendiente en piloto: provocar fallo controlado sin afectar datos operativos, observar progreso/reintento y resultado válido, agotar intentos y comprobar alerta persistida, consultar/resolver como administrador, reiniciar worker bajo lease y verificar ausencia de duplicación. Repetir con interrupción real de dependencia y recuperación. Usar ambiente separado confirmado y responsables del contrato 20; no ejecutar scripts antiguos contra DATABASE_URL operativa.

No se cambiaron servicios, rutas, migraciones ni configuración del despliegue. Las dos tareas integrales siguen pendientes; se completaron dos subtareas técnicas explícitas en Plan 04. Próxima pareja: exportaciones reales y permisos con usuarios/ámbitos distintos, condicionadas al entorno y autenticación oficiales.
