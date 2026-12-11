const { existsSync, readdirSync, readFileSync } = require('node:fs');
const { join, relative, resolve, sep } = require('node:path');
const ts = require('typescript');

const root = resolve(process.argv[2] || resolve(__dirname, '../src/modules'));
const violations = [];
const manifestPath = resolve(root, '../../architecture.modules.json');
const architecture = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : null;

function visit(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) visit(path);
    else if (entry.name.endsWith('.ts')) check(path);
  }
}

function check(path) {
  const ownModule = relative(root, path).split(sep)[0];
  const source = ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true);
  function checkSpecifier(specifier, typeOnly, kind) {
    if (!specifier.startsWith('.')) {
      if (specifier.includes('/modules/')) violations.push(`${relative(root, path)} usa una ruta de módulo no relativa: ${specifier}`);
      return;
    }
    const target = resolve(path, '..', specifier);
    const parts = relative(root, target).split(sep);
    if (parts[0] === '..' || parts[0] === ownModule) return;
    const from = 'modules/' + relative(root, path).split(sep).join('/');
    const to = 'modules/' + relative(root, target).split(sep).join('/').replace(/\.(ts|js)$/, '') + '.ts';
    if (architecture?.compositionImports.some(edge => edge.from === from && edge.to === to)) return;
    if (!architecture && ownModule === 'modulos-paralelos' && parts[0] === 'activos' &&
        parts[1] === 'activos.module' && relative(root, path) === join('modulos-paralelos', 'modulos-paralelos.module.ts')) return;
    if (parts[1] !== 'contracts') {
      violations.push(`${relative(root, path)} importa detalles internos de ${parts[0]}: ${specifier}`);
    } else if (!typeOnly && kind !== 'approved-contract-value') {
      violations.push(`${relative(root, path)} debe usar import type para contrato de ${parts[0]}: ${specifier}`);
    }
  }

  function visit(node) {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
      const specifier = node.moduleSpecifier;
      if (specifier && ts.isStringLiteral(specifier)) {
        const imports = ts.isImportDeclaration(node) ? node.importClause?.namedBindings : undefined;
        const targetParts = relative(root, resolve(path, '..', specifier.text)).split(sep);
        const values = architecture ? (architecture.domains[targetParts[0]]?.contracts[targetParts.slice(1).join('/').replace(/\.(ts|js)$/, '') + '.ts'] || []) : ['ACTIVOS_API', 'EstadoResponsabilidad', 'EstadoUbicacion'];
        const approvedValue = imports && ts.isNamedImports(imports) && imports.elements.every((entry) =>
          entry.isTypeOnly || values.includes((entry.propertyName || entry.name).text));
        checkSpecifier(specifier.text, ts.isImportDeclaration(node) ? !!node.importClause?.isTypeOnly : node.isTypeOnly,
          approvedValue ? 'approved-contract-value' : 'static');
      }
    } else if (ts.isCallExpression(node) && node.arguments.length === 1 && ts.isStringLiteral(node.arguments[0])) {
      const expression = node.expression;
      if (expression.kind === ts.SyntaxKind.ImportKeyword ||
          (ts.isIdentifier(expression) && expression.text === 'require') ||
          (ts.isPropertyAccessExpression(expression) && expression.expression.getText(source) === 'require' && expression.name.text === 'resolve')) {
        checkSpecifier(node.arguments[0].text, false, 'dynamic');
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
}

visit(root);
if (violations.length > 0) {
  console.error(violations.join('\n'));
  process.exitCode = 1;
} else {
  console.log('Límites entre módulos verificados');
}
