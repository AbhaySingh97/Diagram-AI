import { Request } from 'express';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export interface AuditLogOptions {
  userId?: string | null;
  action: string;
  resource: string;
  resourceId?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  metadata?: Record<string, any> | null;
}

/**
 * Enterprise Audit Service: records immutable audit events for compliance, security, and tracking.
 */
export async function logAuditEvent(options: AuditLogOptions): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        userId: options.userId || null,
        action: options.action,
        resource: options.resource,
        resourceId: options.resourceId || null,
        ipAddress: options.ipAddress || null,
        userAgent: options.userAgent || null,
        metadataJson: options.metadata ? JSON.stringify(options.metadata) : null
      }
    });
  } catch (err) {
    // Audit logging should not crash business operations, but log warning
    console.error('[AuditService] Failed to record audit log:', err);
  }
}

/**
 * Express helper to extract IP and user agent automatically
 */
export async function logRequestAudit(
  req: Request & { user?: { id: string } },
  action: string,
  resource: string,
  resourceId?: string | null,
  metadata?: Record<string, any>
): Promise<void> {
  const ipAddress = (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress || null;
  const userAgent = req.headers['user-agent'] || null;
  const userId = req.user?.id || null;

  await logAuditEvent({
    userId,
    action,
    resource,
    resourceId,
    ipAddress,
    userAgent,
    metadata
  });
}
