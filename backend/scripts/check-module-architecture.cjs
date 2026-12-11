/* Verificación estática de la arquitectura completa: resolución TS, superficie pública y DAG de ejecución. */
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const root = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const src = path.join(root, 'src');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'architecture.modules.json'), 'utf8'));
if (manifest.version !== 1) throw new Error('Versión de arquitectura no admitida');
const config = ts.readConfigFile(path.join(root, 'tsconfig.json'), ts.sys.readFile);
if (config.error) throw new Error(ts.flattenDiagnosticMessageText(config.error.messageText, '\n'));
const options = ts.parseJsonConfigFileContent(config.config, ts.sys, root).options;
const violations = new Set();
const graph = new Map();
const normalize = file => path.resolve(file).replaceAll('\\', '/');
const sourceRoot = normalize(src) + '/';
const label = file => normalize(file).slice(sourceRoot.length);
const domainOf = file => /^modules\/([^/]+)\//.exec(label(file))?.[1];
const relativeDomain = file => label(file).split('/').slice(2).join('/');
const files = [];
function collect(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) collect(file);
    else if (entry.name.endsWith('.ts') && !entry.name.endsWith('.d.ts') && !entry.name.endsWith('.spec.ts')) files.push(normalize(file));
  }
}
collect(src);
for (const file of files) graph.set(file, new Set());
function fail(file, message) { violations.add(`${label(file)}: ${message}`); }
function dependency(file, specifier, runtime, importedValues) {
  const resolved = ts.resolveModuleName(specifier, file, options, ts.sys).resolvedModule?.resolvedFileName;
  if (!resolved) {
    if (specifier.startsWith('.') || specifier.startsWith('/') || Object.keys(options.paths || {}).some(alias => specifier.startsWith(alias.split('*')[0]))) fail(file, `dependencia local no resuelta: ${specifier}`);
    return;
  }
  const target = normalize(resolved);
  if (!target.startsWith(sourceRoot)) return;
  if (runtime && graph.has(target)) graph.get(file).add(target);
  const owner = domainOf(file); const other = domainOf(target);
  if (!other) return;
  if (!manifest.domains[other]) { fail(file, `dominio sin declaración de arquitectura: ${other}`); return; }
  if (/^(platform|prisma)\//.test(label(file))) { fail(file, `infraestructura depende de dominio ${other}`); return; }
  if (owner === other) return;
  const entry = manifest.domains[other];
  if (relativeDomain(target) === entry.module && (label(file) === 'app.module.ts' || manifest.compositionImports.some(edge => edge.from === label(file) && edge.to === label(target)))) return;
  const permitted = entry.contracts[relativeDomain(target)];
  if (!permitted) { fail(file, `acceso privado a ${label(target)} (usar contrato público)`); return; }
  if (runtime && (!importedValues || importedValues.some(name => !permitted.includes(name)))) fail(file, `importación de valores no publicados desde ${label(target)}`);
}
for (const file of files) {
  const source = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
  const owner = domainOf(file);
  if (owner && !manifest.domains[owner]) fail(file, `dominio sin declaración de arquitectura: ${owner}`);
  function visit(node) {
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
      const clause = node.importClause;
      const bindings = clause?.namedBindings;
      const named = bindings && ts.isNamedImports(bindings) ? bindings.elements.filter(e => !e.isTypeOnly).map(e => (e.propertyName || e.name).text) : null;
      const runtime = !clause || (!clause.isTypeOnly && (Boolean(clause.name) || !named || named.length > 0));
      dependency(file, node.moduleSpecifier.text, runtime, clause?.name ? null : named);
    } else if (ts.isExportDeclaration(node) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) {
      const named = node.exportClause && ts.isNamedExports(node.exportClause) ? node.exportClause.elements.filter(e => !e.isTypeOnly).map(e => (e.propertyName || e.name).text) : null;
      dependency(file, node.moduleSpecifier.text, !node.isTypeOnly && (!named || named.length > 0), named);
    } else if (ts.isImportEqualsDeclaration(node) && ts.isExternalModuleReference(node.moduleReference) && node.moduleReference.expression && ts.isStringLiteral(node.moduleReference.expression)) {
      dependency(file, node.moduleReference.expression.text, !node.isTypeOnly, null);
    } else if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument) && ts.isStringLiteral(node.argument.literal)) {
      dependency(file, node.argument.literal.text, false, []);
    } else if (ts.isCallExpression(node)) {
      const callee = node.expression;
      const loader = callee.kind === ts.SyntaxKind.ImportKeyword || (ts.isIdentifier(callee) && callee.text === 'require') || (ts.isPropertyAccessExpression(callee) && callee.expression.getText(source) === 'require' && callee.name.text === 'resolve');
      if (loader) {
        if (node.arguments.length === 1 && ts.isStringLiteral(node.arguments[0])) dependency(file, node.arguments[0].text, true, null);
        else fail(file, 'carga dinámica no estática; impide verificar límites y ciclos');
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
}
// El grafo de ejecución incluye contratos con valores y omite dependencias exclusivamente de tipos.
const status = new Map(); const stack = [];
function walk(file) {
  status.set(file, 1); stack.push(file);
  for (const next of graph.get(file)) {
    if (status.get(next) === 1) violations.add('Ciclo de ejecución: ' + [...stack.slice(stack.indexOf(next)), next].map(label).join(' -> '));
    else if (!status.has(next)) walk(next);
  }
  stack.pop(); status.set(file, 2);
}
for (const file of graph.keys()) if (!status.has(file)) walk(file);
// La superficie NestJS de cada dominio coincide exactamente con los tokens publicados.
for (const [name, entry] of Object.entries(manifest.domains)) {
  const file = path.join(src, 'modules', name, entry.module);
  if (!fs.existsSync(file)) { violations.add(`Falta módulo declarado: ${name}`); continue; }
  const source = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
  let exports;
  function find(node) {
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'Module' && node.arguments[0] && ts.isObjectLiteralExpression(node.arguments[0])) {
      const property = node.arguments[0].properties.find(p => ts.isPropertyAssignment(p) && p.name.getText(source) === 'exports');
      exports = property && ts.isArrayLiteralExpression(property.initializer) ? property.initializer.elements.map(e => e.getText(source)) : [];
    }
    ts.forEachChild(node, find);
  }
  find(source);
  if (!exports || JSON.stringify([...exports].sort()) !== JSON.stringify([...entry.exports].sort())) violations.add(`${name}: exports NestJS distintos de la superficie pública declarada`);
}
if (violations.size) { console.error([...violations].join('\n')); process.exitCode = 1; }
else console.log(`Arquitectura modular verificada: ${graph.size} archivos, ${Object.keys(manifest.domains).length} dominios, sin ciclos de ejecución ni accesos privados.`);
