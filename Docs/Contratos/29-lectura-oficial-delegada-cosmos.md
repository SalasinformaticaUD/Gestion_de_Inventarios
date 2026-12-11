# 29 — Lectura oficial delegada y comprobación de estado Cosmos

11/11/2026. Métricas conservadas: 30/32 implementación, 9/32 aceptación suficiente. Entregable 09 sigue parcial.

## Lectura oficial por aula

GET /api/v1/inventarios-profesores/consulta/:id/filas?pagina=1&tamano=25 exige INVENTARIO_CONSULTAR; máximo100, página válida, orden numeroFila+id. Respuesta: inventario (id/profesor/version/fechas/vigencia), items, total autorizado, pagina, tamano, originalDisponible. No sustituye ni amplía gestión/publicación/conciliación existentes.

Ámbito aplicado en SQL antes de COUNT/LIMIT/OFFSET, en RepeatableRead: placa normalizada no nula que identifica exactamente un Elemento en toda la base, incluso inactivos, y ubicación actual dentro del aula autorizada. Placa reutilizada, null, ausente o ubicación indeterminada se ocultan al delegado. No vincula por descripción ni nombre. Sin filas visibles devuelve404. Administrador y aulas=* con permiso consulta conservan visión global. Versiones anteriores consultables, nunca se editan.

GET /api/v1/inventarios-profesores/consulta/:id/original/descarga comprueba nuevamente ámbito y pasa por Storage.leer. La política genérica IMPORTACION aplica las mismas restricciones a archivos vinculados a inventarios publicados, incluso para autor del archivo: no permite eludirlas con /archivos. Revalida todas las filas de todas las versiones que enlazan ese original. Mixtos o indeterminados quedan para global.

Seguridad adicional: todos los registros extraídos en staging deben estar representados mediante datosFuente.registroId en una publicación enlazada al mismo archivo. Sin esa prueba conservadora, el delegado puede leer filas autorizadas pero no el binario completo. Incluye originales legacy sin trazabilidad o archivos con registros excluidos: solo global. Esto evita asumir que filas publicadas equivalen a todo el contenido XLSX. Los encabezados u otras filas no representadas también impiden acreditar cobertura; no se inventa que carecen de datos sensibles. No expone datosFuente completo al delegado. Si se desea distinguir encabezados/hojas auxiliares de forma más fina, hace falta una prueba de cobertura documental aprobada, no desactivar el control.

## Cosmos: fuente oficial localizada y límite real

Repositorio confirmado por usuario: C:/Users/ACER/Documents/Software Monitorias. auth.controller.ts GET auth/me usa AuthenticationGuard, que verifica token y llama AuthService.findAuthenticatedUser; este consulta estado ACTIVA y roles/permisos actuales. No es un endpoint inventado ni se modifica Cosmos.

COSMOS_AUTH_ME_URL configura la URL completa real de /auth/me (no se presupone prefijo). CosmosJwtService conserva verificación JWKS/issuer/audience y, si está configurada, llama luego al endpoint oficial con Bearer y timeout5s, sin redirects ni caché. 401/403 rechazan, red/servidor503 rechazan, identidad discordante rechaza. Permisos efectivos se intersectan con JWT; administrador requiere seguir autorizado. No guarda ni registra tokens. Sin variable permanece compatibilidad JWKS anterior: NO acredita usuario activo. Configurar no demuestra integración real.

Límites comprobados: Cosmos actual firma/verifica HMAC con secreto y devuelve permisos/roles/modulos, sin aulas/bodegas. Inventarios espera JWKS y ámbito en JWT. No se desactiva validación ni se copia secreto; se requiere contrato compatible de emisión/ámbitos para operación integrada. /auth/me acredita cuenta activa y permisos actuales por token, NO una lista de revocación de sesiones/jti. No se encontró consulta servicio-a-servicio por autorId que permita revalidar un trabajo sin almacenar Bearer: integraciones existentes son específicas de Monitores. Por tanto Jobs no cambia y pérdida de acceso entre encolado/ejecución sigue sin cubrir. Pieza requerida: consulta oficial autenticada por identidad con estado y permisos/ámbitos efectivos para Inventarios, más regla de cancelar/rechazar trabajo. No se simula cumplimiento ni se persiste token en Trabajo.

## RF-079 — decisión aprobada cerrada

Consulta y resolución del pendiente dentro del recorrido de migración: exclusivamente administrador global. Importaciones, alertas y confirmación conservan sus guards; servicio confirmar comprueba administrador aun si guard desactivado. Perfil con aula destino o aulas=* sin administrador no obtiene ese recorrido. No se altera la lectura genérica de inventario global ya existente. No queda abierta una delegación de RF-079; las notas históricas que la preguntaban quedan superadas por esta decisión. Alta manual conserva ubicación obligatoria.

## Verificaciones

34 unitarias aprobadas en cuatro suites: cosmos-estado.service.spec.ts (4 nuevas), consulta-oficial-delegada.spec.ts (10 nuevas), política Storage (2 existentes) y RF-079 (18 existentes). Seis HTTP nuevas oficiales-delegados.e2e-spec.ts y seis HTTP RF-079 aprobadas: config pública/guards/filtro reales, criptografía JWT y persistencia sustituidos. Casos dentro/fuera aula, mixto, página, descarga y permisos; test de política simula cambio de ámbito y rechazo del binario. Usuario activo/rechazado/permiso retirado se prueban con fetch sustituido, no contra Cosmos vivo ni trabajo ejecutado.

Tipos, lint completo y build aprobados. Sin migraciones ni dependencias nuevas. Falta ejecutar SQL/política con PostgreSQL exclusivo y aceptación de originales reales, cambios concurrentes, sesión Cosmos/JWKS compatible y Jobs revocados. Ninguna de estas simulaciones suma aceptación suficiente.

Comando focal: npm run verify:oficiales-delegados (incluye oficiales y RF-079 HTTP). Las comprobaciones de usuario revocado en Job siguen pendientes de contrato, no existe un test que las acredite.

## Contraste posterior de tokens

Frontend cosmosSession.ts envía tokenAcceso opaco como Bearer, no verifica emisor por sí mismo. El login oficial HMAC actual no cumple JWKS/issuer/audience esperado por Inventarios; la llamada /auth/me está después de esa validación y no corrige la incompatibilidad. Tampoco actualiza aulas ausentes de la respuesta oficial. Se mantiene parcial; no se acredita cuenta/ámbito revocado en Job. Reejecutados verify:oficiales-delegados y verify:ubicaciones-tipo con éxito; DB exclusiva ausente. Véase continuidad 11/11 para pruebas y siguiente contrato requerido.


## Modo oficial implementado al cierre del Informe13

COSMOS_AUTH_MODE=ME permite autenticar directamente mediante /auth/me, sin exigir JWKS incompatible previamente; véase contrato31. Esto supera el bloqueo de consumidor HMAC descrito antes, pero no aporta ámbitos ausentes del proveedor ni consulta por autor para Jobs. Probado con HTTP sustituido; no aceptación Cosmos real. JWKS conserva comportamiento previo si no se selecciona ME.

