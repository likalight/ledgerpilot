import { db } from "./db";

type AuditInput = {
  businessId: string;
  actorType: "user" | "ai" | "system";
  actorId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  before?: unknown;
  after?: unknown;
  reason?: string | null;
};

export async function logAudit(input: AuditInput) {
  await db.auditLog.create({
    data: {
      businessId: input.businessId,
      actorType: input.actorType,
      actorId: input.actorId ?? null,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      beforeJson: input.before ? JSON.stringify(input.before) : null,
      afterJson: input.after ? JSON.stringify(input.after) : null,
      reason: input.reason ?? null,
    },
  });
}
