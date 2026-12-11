require('dotenv').config();
const { existsSync, mkdirSync, mkdtempSync, readdirSync } = require('node:fs');
const { join } = require('node:path');
const { spawnSync } = require('node:child_process');

const parsed = new URL(process.env.DATABASE_URL);
const base = join(process.env.ProgramFiles || 'C:\\Program Files', 'PostgreSQL');
let pgDump = 'pg_dump';
if (existsSync(base)) {
  for (const version of readdirSync(base).sort().reverse()) {
    const candidate = join(base, version, 'bin', 'pg_dump.exe');
    if (existsSync(candidate)) { pgDump = candidate; break; }
  }
}
const outputRoot = join(__dirname, '..', '.temp');
mkdirSync(outputRoot, { recursive: true, mode: 0o700 });
const directory = mkdtempSync(join(outputRoot, 'database-backup-'));
const backupPath = join(directory, 'gestion_de_inventarios.dump');
const env = {
  ...process.env,
  PGHOST: parsed.hostname, PGPORT: parsed.port || '5432',
  PGUSER: decodeURIComponent(parsed.username), PGPASSWORD: decodeURIComponent(parsed.password),
  PGDATABASE: parsed.pathname.slice(1),
};
const result = spawnSync(pgDump, ['--format=custom', '--no-owner', '--no-privileges', '--file', backupPath], {
  cwd: process.cwd(), env, encoding: 'utf8',
});
if (result.status !== 0) {
  console.error(result.stderr || result.stdout || 'Falló pg_dump');
  process.exitCode = 1;
} else {
  console.log(`Respaldo creado: ${backupPath}`);
}
