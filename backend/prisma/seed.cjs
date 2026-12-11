require('dotenv').config({ path: require('node:path').join(__dirname, '../.env') });
const { PrismaClient } = require('@prisma/client');
const permissions = require('./permissions.json');

async function main() {
  const prisma = new PrismaClient();
  try {
    await prisma.$transaction(permissions.map(({ codigo, descripcion }) =>
      prisma.permisoAplicacion.upsert({
        where: { codigo },
        update: { descripcion },
        create: { codigo, descripcion },
      }),
    ));
    console.log(`Permisos técnicos sincronizados: ${permissions.length}`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => { console.error(error.message); process.exitCode = 1; });
