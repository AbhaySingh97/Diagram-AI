import { Response, NextFunction } from 'express';
import { PrismaClient } from '@prisma/client';
import { AuthRequest } from './authMiddleware';
import { evaluateUserEntitlement, isProviderAllowed, isFeatureAllowed, PlanEntitlements } from '../services/entitlementService';

const prisma = new PrismaClient();

export async function attachUserEntitlement(req: AuthRequest, res: Response, next: NextFunction) {
  if (!req.user) {
    return res.status(401).json({ error: 'UNAUTHORIZED', message: 'Authentication required.' });
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      include: { subscription: true, trialRecord: true }
    });

    if (!user) {
      return res.status(404).json({ error: 'USER_NOT_FOUND', message: 'User record not found.' });
    }

    const entitlement = evaluateUserEntitlement(user.subscription, user.trialRecord);
    (req as any).entitlement = entitlement;
    return next();
  } catch (err: any) {
    console.error('Entitlement resolution error:', err);
    return res.status(500).json({ error: 'SERVER_ERROR', message: 'Failed to resolve user entitlement.' });
  }
}

export function requireFeature(feature: keyof PlanEntitlements, requiredPlan: string = 'BASIC') {
  return [
    attachUserEntitlement,
    (req: AuthRequest, res: Response, next: NextFunction) => {
      const entitlement = (req as any).entitlement;
      if (!entitlement || !entitlement.is_active) {
        return res.status(403).json({
          error: 'FEATURE_NOT_AVAILABLE',
          message: entitlement?.reason || 'Your plan has expired or is inactive.',
          required_plan: requiredPlan
        });
      }

      if (!isFeatureAllowed(entitlement, feature)) {
        return res.status(403).json({
          error: 'FEATURE_NOT_AVAILABLE',
          message: `The feature '${String(feature)}' is not available on your current plan (${entitlement.plan}).`,
          required_plan: requiredPlan
        });
      }

      return next();
    }
  ];
}

export function requireProviderAccess() {
  return [
    attachUserEntitlement,
    (req: AuthRequest, res: Response, next: NextFunction) => {
      const entitlement = (req as any).entitlement;
      const requestedProvider = (req.body?.provider || req.query?.provider || 'groq').toString().toLowerCase();

      if (!entitlement || !entitlement.is_active) {
        return res.status(403).json({
          error: 'FEATURE_NOT_AVAILABLE',
          message: entitlement?.reason || 'Plan expired or trial inactive.',
          required_plan: 'BASIC'
        });
      }

      if (!isProviderAllowed(entitlement, requestedProvider)) {
        let requiredPlan = 'BASIC';
        if (requestedProvider === 'lmstudio' || requestedProvider === 'ollama') {
          requiredPlan = 'ENGINEER';
        }
        return res.status(403).json({
          error: 'FEATURE_NOT_AVAILABLE',
          message: `The AI provider '${requestedProvider}' is not permitted on your current plan (${entitlement.plan}).`,
          required_plan: requiredPlan
        });
      }

      return next();
    }
  ];
}
