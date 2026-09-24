import { PrismaClient } from '@prisma/client';

// Single shared Prisma client instance - Phase 1 foundation.
export const prisma = new PrismaClient();
