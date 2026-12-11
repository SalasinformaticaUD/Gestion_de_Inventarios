const { createHash } = require('node:crypto');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

function postgresTool(name) {
  const base = path.join(process.env.ProgramFiles || 'C:\\Program Files', 'PostgreSQL');
  if (fs.existsSync(base)) for (const version of fs.readdirSync(base).sort().reverse()) {
    const candidate = path.join(base, version, 'bin', `${name}.exe`);
    if (fs.existsSync(candidate)) return candidate;
  }
  return name;
}
function run(command, args, env) {
  const result = spawnSync(command, args, { env, encoding: 'utf8', windowsHide: true, cwd: path.join(__dirname, '..'), maxBuffer: 8 * 1024 * 1024 });
  if (result.status !== 0) throw new Error(result.stderr || result.stdout || `Falló ${path.basename(command)}`);
  return result.stdout;
}
function postgresEnv(value) {
  const url = new URL(value);
  if (!['postgres:', 'postgresql:'].includes(url.protocol)) throw new Error('Se requiere PostgreSQL');
  return { ...process.env, PGHOST: url.hostname, PGPORT: url.port || '5432', PGUSER: decodeURIComponent(url.username),
    PGPASSWORD: decodeURIComponent(url.password), PGDATABASE: decodeURIComponent(url.pathname.slice(1)),
    ...(url.searchParams.has('sslmode') ? { PGSSLMODE: url.searchParams.get('sslmode') } : {}) };
}
function schemaValido(schema) {
  if (typeof schema !== 'string' || !/^[A-Za-z_][A-Za-z0-9_]{0,62}$/.test(schema)) throw new Error('Esquema inválido');
  return schema;
}
function exigirDentro(root, target) {
  const rel = path.relative(path.resolve(root), path.resolve(target));
  if (!rel || rel === '..' || rel.startsWith(`..${path.sep}`) || path.isAbsolute(rel)) throw new Error('Ruta fuera del directorio previsto');
}
function rutaSegura(root, logical) {
  if (typeof logical !== 'string' || !logical || path.isAbsolute(logical) || path.win32.isAbsolute(logical) || logical.includes(':') || logical.includes('\0')) throw new Error('Ruta lógica inválida');
  const partes = logical.split(/[\\/]/);
  if (partes.some(p => !p || p === '.' || p === '..')) throw new Error('Ruta lógica inválida');
  const absolute = path.resolve(root, ...partes);
  exigirDentro(root, absolute);
  let actual = path.resolve(root);
  for (const parte of ['', ...partes]) {
    if (parte) actual = path.join(actual, parte);
    if (fs.existsSync(actual) && fs.lstatSync(actual).isSymbolicLink()) throw new Error('No se admiten enlaces en el respaldo');
  }
  return absolute;
}
function sha256(contenido) { return createHash('sha256').update(contenido).digest('hex'); }
function leerRegular(file) {
  const stat = fs.lstatSync(file);
  if (!stat.isFile() || stat.isSymbolicLink()) throw new Error('El respaldo requiere archivos regulares');
  return fs.readFileSync(file);
}
function verificarRespaldo(directory) {
  const root = path.resolve(directory);
  const manifest = JSON.parse(leerRegular(rutaSegura(root, 'manifest.json')).toString('utf8'));
  if (manifest.formatVersion !== 1 || !Array.isArray(manifest.files) || !/^[a-f0-9]{64}$/.test(manifest.databaseSha256)) throw new Error('Manifiesto no compatible');
  schemaValido(manifest.schema);
  const dump = rutaSegura(root, 'database.dump');
  if (sha256(leerRegular(dump)) !== manifest.databaseSha256) throw new Error('Huella del respaldo PostgreSQL incorrecta');
  const rutas = new Set(); const ids = new Set();
  for (const file of manifest.files) {
    if (typeof file.id !== 'string' || ids.has(file.id) || typeof file.rutaLogica !== 'string' || rutas.has(file.rutaLogica.replaceAll('\\', '/').toLowerCase()) || !Number.isSafeInteger(file.tamanoBytes) || file.tamanoBytes < 0 || !/^[a-f0-9]{64}$/.test(file.sha256)) throw new Error('Entrada de archivo inválida o repetida');
    ids.add(file.id); rutas.add(file.rutaLogica.replaceAll('\\', '/').toLowerCase());
    const data = leerRegular(rutaSegura(path.join(root, 'storage'), file.rutaLogica));
    if (data.length !== file.tamanoBytes || sha256(data) !== file.sha256) throw new Error('Archivo de respaldo ausente o incongruente');
  }
  return { manifest, dump, root };
}
module.exports = { postgresTool, run, postgresEnv, schemaValido, exigirDentro, rutaSegura, sha256, leerRegular, verificarRespaldo };
