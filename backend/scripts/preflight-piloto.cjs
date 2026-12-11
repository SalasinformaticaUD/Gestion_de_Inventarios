// Solo valida configuración explícita. No carga .env ni conecta servicios.
const path = require('node:path');
const { validateEnvironment } = require('../dist/config/environment');

function revisar(env) {
  const fallos = [];
  try { validateEnvironment({ ...env, NODE_ENV: 'production' }); }
  catch { fallos.push('CONFIGURACION_APLICACION_INVALIDA'); }
  if (env.PILOT_ENVIRONMENT_CONFIRMED !== 'true') fallos.push('DESTINO_PILOTO_NO_CONFIRMADO');
  try {
    const destino = new URL(env.DATABASE_URL);
    const operativo = new URL(env.OPERATIONAL_DATABASE_URL);
    if (!/^postgres(ql)?:$/.test(destino.protocol) || destino.host === operativo.host && destino.pathname === operativo.pathname) fallos.push('BASE_PILOTO_NO_SEPARADA');
  } catch { fallos.push('FALTAN_URLS_PILOTO_Y_OPERACION'); }
  if (!env.STORAGE_ROOT || !path.isAbsolute(env.STORAGE_ROOT) || !env.OPERATIONAL_STORAGE_ROOT || !path.isAbsolute(env.OPERATIONAL_STORAGE_ROOT)) fallos.push('FALTAN_RUTAS_ABSOLUTAS_STORAGE');
  else {
    const a = path.resolve(env.STORAGE_ROOT).toLowerCase(), b = path.resolve(env.OPERATIONAL_STORAGE_ROOT).toLowerCase();
    const dentro = (x, y) => x === y || x.startsWith(y + path.sep);
    if (dentro(a,b) || dentro(b,a)) fallos.push('STORAGE_PILOTO_SUPERPUESTO');
  }
  return { listoConfiguracion: fallos.length === 0, fallos, alcance: 'Configuración solamente; no acredita conexión, permisos, respaldo, Cosmos ni despliegue.' };
}
module.exports = { revisar };
if (require.main === module) {
  if (process.argv.includes('--self-check')) {
    const assert = require('node:assert/strict');
    const env = { DATABASE_URL: 'postgresql://control:control@localhost/inventarios_piloto', OPERATIONAL_DATABASE_URL: 'postgresql://control:control@localhost/inventarios_operacion', PILOT_ENVIRONMENT_CONFIRMED: 'true', STORAGE_ROOT: path.resolve('control-piloto'), OPERATIONAL_STORAGE_ROOT: path.resolve('control-operacion'), COSMOS_AUTH_REQUIRED: 'true', COSMOS_JWT_ISSUER: 'https://cosmos.example', COSMOS_JWT_AUDIENCE: 'inventarios', COSMOS_JWT_JWKS_URL: 'https://cosmos.example/jwks', FRONTEND_URL: 'https://inventarios.example' };
    assert.equal(revisar(env).listoConfiguracion, true);
    assert.equal(revisar({}).listoConfiguracion, false);
    assert.ok(revisar({ ...env, DATABASE_URL: env.OPERATIONAL_DATABASE_URL }).fallos.includes('BASE_PILOTO_NO_SEPARADA'));
    assert.ok(revisar({ ...env, STORAGE_ROOT: env.OPERATIONAL_STORAGE_ROOT }).fallos.includes('STORAGE_PILOTO_SUPERPUESTO'));
    console.log('Preflight: configuración sintética válida e inválida comprobada; sin conexiones ni escrituras.');
  } else {
    const resultado = revisar(process.env);
    console.log(JSON.stringify(resultado));
    if (!resultado.listoConfiguracion) process.exitCode = 1;
  }
}
