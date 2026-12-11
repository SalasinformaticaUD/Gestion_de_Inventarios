import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

describe('límite de importaciones entre módulos', () => {
  const script = resolve(__dirname, '../../scripts/check-module-boundaries.cjs');
  let root: string;

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'inventarios-boundaries-'));
    mkdirSync(join(root, 'a'));
    mkdirSync(join(root, 'b', 'contracts'), { recursive: true });
  });
  afterEach(() => rmSync(root, { recursive: true, force: true }));

  function check(source: string): number | null {
    writeFileSync(join(root, 'a', 'test.ts'), source);
    return spawnSync(process.execPath, [script, root], { encoding: 'utf8' }).status;
  }

  it('admite contratos de tipos y rechaza imports de detalles internos', () => {
    expect(check("import type { Api } from '../b/contracts/api';")).toBe(0);
    expect(check("import { Repo } from '../b/private';")).toBe(1);
    expect(check("const repo = import('../b/private');")).toBe(1);
    expect(check("const repo = require('../b/private');")).toBe(1);
  });
});
