// Local-dev convenience only - creates one internal OPS_ADMIN user so you
// can actually log in and exercise the PATCH /merchants/:id/status endpoint
// without hand-crafting a database row. Never run against anything but a
// local/dev database.
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const email = 'ops-admin@openpapg.local';
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    console.log(`Seed user already exists: ${email}`);
    return;
  }

  const passwordHash = await bcrypt.hash('ChangeMe123!', 12);
  await prisma.user.create({
    data: { email, passwordHash, role: 'OPS_ADMIN', merchantId: null },
  });

  console.log(`Seeded OPS_ADMIN user: ${email} / ChangeMe123! (change this immediately in any shared environment)`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
