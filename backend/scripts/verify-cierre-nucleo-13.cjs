const {spawnSync}=require('node:child_process');
const scripts=require('../package.json').scripts;
const seleccion=['verify:grupos-catalogo','verify:ubicaciones-tipo','verify:lai-historico','verify:oficiales-delegados','verify:bajas-historicas'];
const rutas=[...new Set(seleccion.flatMap(k=>scripts[k].match(/[A-Za-z0-9_./-]+\.ts/g)||[]).concat(['src/modules/activos/lai/lai-sin-placa.spec.ts','test/activos/ejemplos-historicos.e2e-spec.ts']))].sort();
for(const [nombre,archivos] of [['unitarias',rutas.filter(p=>p.startsWith('src/'))],['HTTP y servicios ficticios',rutas.filter(p=>p.startsWith('test/'))]]){
 console.log(`${nombre}: ${archivos.length} archivos únicos (sin sumar suites repetidas)`);
 const args=['--experimental-vm-modules',require.resolve('jest/bin/jest'),...(nombre==='unitarias'?[]:['--config','./test/jest-e2e.json']),'--runInBand','--runTestsByPath',...archivos];
 const r=spawnSync(process.execPath,args,{stdio:'inherit',env:process.env});if(r.status!==0)process.exit(r.status||1);
}
