import type { Prisma } from '@prisma/client';
import { prisma } from '../db.js';

interface AuditEntry {
  actorUserId: string | null;
  action: string;
  targetType: string;
  targetId: string;
  metadata?: Prisma.InputJsonValue;
}

// Immutable by convention: this module only ever inserts, never updates or
// deletes a row. See the guide's Part 7.14 - every sensitive action
// (status change, document verification) must be traceable to who did it
// and when, for both security review and compliance audit.
export function recordAuditLog(entry: AuditEntry) {
  return prisma.auditLog.create({
    data: {
      actorUserId: entry.actorUserId,
      action: entry.action,
      targetType: entry.targetType,
      targetId: entry.targetId,
      metadata: entry.metadata ?? undefined,
    },
  });
}
