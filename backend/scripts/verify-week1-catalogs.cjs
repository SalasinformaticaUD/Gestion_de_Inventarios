/* Auditoría de solo lectura: catálogo técnico declarado/usado y prefijos de índices aplicados. */
require('dotenv').config({ quiet: true });
const fs=require('node:fs');const path=require('node:path');const assert=require('node:assert/strict');const ts=require('typescript');const {PrismaClient}=require('@prisma/client');
const catalogo=require('../prisma/permissions.json');const conocidos=new Set(catalogo.map(p=>p.codigo));const usados=new Map();
assert.equal(conocidos.size,catalogo.length,'Permisos duplicados en el seed');
function registrar(valor,archivo){if(/^[A-Z][A-Z0-9_]+$/.test(valor))usados.set(valor,[...(usados.get(valor)||[]),path.relative(path.join(__dirname,'../src'),archivo)]);}
function recorrer(dir){for(const e of fs.readdirSync(dir,{withFileTypes:true})){const archivo=path.join(dir,e.name);if(e.isDirectory())recorrer(archivo);else if(e.name.endsWith('.ts')&&!e.name.endsWith('.spec.ts')){
 const source=ts.createSourceFile(archivo,fs.readFileSync(archivo,'utf8'),ts.ScriptTarget.Latest,true);
 function literales(n){if(ts.isStringLiteral(n)&&!(ts.isPropertyAssignment(n.parent)&&n.parent.name===n))registrar(n.text,archivo);ts.forEachChild(n,literales);}
 function visit(n){
  if(ts.isCallExpression(n)&&ts.isIdentifier(n.expression)&&n.expression.text==='RequierePermisos')for(const a of n.arguments)if(ts.isStringLiteral(a))registrar(a.text,archivo);
  if(ts.isPropertyAssignment(n)&&n.name.getText(source)==='permiso'&&ts.isStringLiteral(n.initializer))registrar(n.initializer.text,archivo);
  if(ts.isVariableDeclaration(n)&&/^PERMISOS_/.test(n.name.getText(source))&&n.initializer)literales(n.initializer);
  if(ts.isCallExpression(n)&&ts.isPropertyAccessExpression(n.expression)&&['has','includes'].includes(n.expression.name.text)&&/permisos$/.test(n.expression.expression.getText(source)))for(const a of n.arguments)if(ts.isStringLiteral(a))registrar(a.text,archivo);
  ts.forEachChild(n,visit);
 }visit(source);
}}}
async function main(){
 recorrer(path.join(__dirname,'../src'));
 const faltantes=[...usados.keys()].filter(p=>!conocidos.has(p));assert.deepEqual(faltantes,[],'Permisos literales utilizados que faltan en seed');
 if(process.argv.includes('--sin-db')) {
  console.log(JSON.stringify({permisosDefinidos:conocidos.size,permisosLiteralesUtilizados:usados.size,modo:'ESTATICO_SIN_DB',limite:'No verifica seed aplicado, índices físicos ni aprobación institucional.'}));
  return;
 }
 const prisma=new PrismaClient();try{
  const almacenados=await prisma.permisoAplicacion.findMany({select:{codigo:true}});const presentes=new Set(almacenados.map(p=>p.codigo));
  assert.deepEqual([...conocidos].filter(p=>!presentes.has(p)),[],'Permisos del seed ausentes de la base configurada');
  const indices=await prisma.$queryRaw`
   SELECT tabla.relname::text AS tabla, indice.relname::text AS nombre,
     array_agg(columna.attname::text ORDER BY claves.orden) AS columnas
   FROM pg_index info JOIN pg_class tabla ON tabla.oid=info.indrelid
   JOIN pg_class indice ON indice.oid=info.indexrelid JOIN pg_namespace esquema ON esquema.oid=tabla.relnamespace
   CROSS JOIN LATERAL unnest(info.indkey) WITH ORDINALITY claves(numero,orden)
   JOIN pg_attribute columna ON columna.attrelid=tabla.oid AND columna.attnum=claves.numero
   WHERE esquema.nspname=current_schema() AND info.indisvalid AND claves.orden<=info.indnkeyatts
   GROUP BY tabla.relname,indice.relname`;
  const requeridos=[['Elemento',['placaNormalizada']],['Elemento',['ubicacionActualId']],['AsignacionResponsable',['profesorResponsableId','vigenteHasta']],['Trabajo',['estado','creadoEn']],['Trabajo',['autorId','creadoEn']],['Notificacion',['destinatarioId','creadoEn']],['NotificacionLectura',['usuarioId','leidaEn']],['MovimientoBodega',['insumoId','creadoEn']]];
  for(const [tabla,columnas]of requeridos)assert(indices.some(i=>i.tabla===tabla&&columnas.every((c,j)=>i.columnas[j]===c)),`Falta índice válido con prefijo ${tabla}(${columnas})`);
  console.log(JSON.stringify({permisosDefinidos:conocidos.size,permisosLiteralesUtilizados:usados.size,permisosDelSeedPresentes:conocidos.size,prefijosDeIndicesComprobados:requeridos.length,modo:'SOLO_LECTURA',limite:'No valida aprobación institucional, asignaciones Cosmos ni rendimiento de consultas.'}));
 }finally{await prisma.$disconnect();}
}
main().catch(error=>{console.error(error.message);process.exitCode=1;});
