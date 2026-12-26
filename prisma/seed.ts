// Demo data for a LOCAL or CI database only - never run it against anything
// shared. All values are neutral placeholders (example.com addresses, a
// made-up business, a format-only PAN). Safe to run more than once: rows
// that already exist are left alone.
//
// Creates:
//   - one OPS_ADMIN login            ops-admin@example.com / ChangeMe123!
//   - one SUPPORT_AGENT login        support@example.com / ChangeMe123!
//   - one ACTIVE demo merchant ("Demo Store") with verified KYC documents
//     and a MERCHANT_ADMIN login     demo-merchant@example.com / DemoMerchant123!
// No API key is seeded: keys are random and shown once, so a client creates
// its own with POST /merchants/:id/api-keys after logging in.
import { PrismaClient, type UserRole } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const DEMO_PASSWORD_STAFF = 'ChangeMe123!';
const DEMO_PASSWORD_MERCHANT = 'DemoMerchant123!';
const DEMO_MERCHANT_PAN = 'DEMOS0001A'; // format-valid placeholder, not a real PAN

async function ensureUser(email: string, password: string, role: UserRole, merchantId: string | null) {
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    console.log(`exists: ${role} ${email}`);
    return existing;
  }
  const user = await prisma.user.create({
    data: { email, passwordHash: await bcrypt.hash(password, 12), role, merchantId },
  });
  console.log(`created: ${role} ${email}`);
  return user;
}

async function ensureDemoMerchant() {
  const existing = await prisma.merchant.findUnique({ where: { panNumber: DEMO_MERCHANT_PAN } });
  if (existing) {
    console.log(`exists: demo merchant ${existing.id}`);
    return existing;
  }
  const merchant = await prisma.merchant.create({
    data: {
      name: 'Demo Store',
      panNumber: DEMO_MERCHANT_PAN,
      status: 'ACTIVE',
      documents: {
        create: [
          { type: 'PAN', fileReference: 'demo://pan.pdf', status: 'VERIFIED', reviewedAt: new Date() },
          { type: 'BANK_PROOF', fileReference: 'demo://bank-proof.pdf', status: 'VERIFIED', reviewedAt: new Date() },
        ],
      },
    },
  });
  console.log(`created: demo merchant ${merchant.id} (ACTIVE)`);
  return merchant;
}

async function main() {
  await ensureUser('ops-admin@example.com', DEMO_PASSWORD_STAFF, 'OPS_ADMIN', null);
  await ensureUser('support@example.com', DEMO_PASSWORD_STAFF, 'SUPPORT_AGENT', null);
  const merchant = await ensureDemoMerchant();
  await ensureUser('demo-merchant@example.com', DEMO_PASSWORD_MERCHANT, 'MERCHANT_ADMIN', merchant.id);
  console.log('Seed done. These are demo logins: change them in any shared environment.');
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
