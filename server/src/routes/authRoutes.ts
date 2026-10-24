import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { PrismaClient } from '@prisma/client';
import { env } from '../config/env';
import { evaluateUserEntitlement } from '../services/entitlementService';
import { authMiddleware, AuthRequest } from '../middleware/authMiddleware';
import { logRequestAudit } from '../services/auditService';
import { authRateLimiter } from '../middleware/rateLimitMiddleware';
import { sendWelcomeTrialEmail, sendPasswordResetEmail } from '../services/emailService';

const router = Router();
const prisma = new PrismaClient();

// ============================================================================
// POST /auth/register - Email & Password Registration + 24-hr Free Trial
// ============================================================================
router.post('/register', authRateLimiter, async (req: Request, res: Response) => {
  try {
    const { email, password, name } = req.body;
    if (!email || !password || password.length < 8) {
      return res.status(400).json({
        error: 'INVALID_INPUT',
        message: 'Valid email and a secure password (at least 8 characters) are required.'
      });
    }

    const normalizedEmail = email.toLowerCase().trim();

    // Anti-Abuse: Check if email already exists
    const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (existing) {
      return res.status(409).json({
        error: 'EMAIL_EXISTS',
        message: 'A user account with this email address already exists.'
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const verificationToken = crypto.randomBytes(16).toString('hex');

    // Create User + 24 Hour Free Trial Record atomically
    const now = new Date();
    const trialExpiresAt = new Date(now.getTime() + 24 * 60 * 60 * 1000); // Exactly 24 hours

    const user = await prisma.user.create({
      data: {
        email: normalizedEmail,
        passwordHash,
        name: name ? name.trim() : normalizedEmail.split('@')[0],
        emailVerificationToken: verificationToken,
        isEmailVerified: false,
        trialRecord: {
          create: {
            trialStartedAt: now,
            trialExpiresAt,
            trialUsed: true
          }
        },
        subscription: {
          create: {
            plan: 'TRIAL',
            status: 'ACTIVE',
            startDate: now,
            expiryDate: trialExpiresAt
          }
        }
      },
      include: {
        trialRecord: true,
        subscription: true
      }
    });

    const accessToken = jwt.sign(
      { id: user.id, email: user.email, role: user.role },
      env.JWT_SECRET,
      { expiresIn: '15m' }
    );

    const refreshToken = jwt.sign(
      { id: user.id, email: user.email },
      env.JWT_REFRESH_SECRET,
      { expiresIn: '7d' }
    );

    const entitlement = evaluateUserEntitlement(user.subscription, user.trialRecord);

    await logRequestAudit(
      req as any,
      'USER_REGISTER',
      'User',
      user.id,
      { email: user.email, plan: 'TRIAL', trialExpiresAt }
    );

    // Dispatch welcome email asynchronously without blocking HTTP response
    sendWelcomeTrialEmail({
      to: user.email,
      name: user.name,
      trialExpiresAt
    }).catch(err => console.error('[AuthRoutes] Welcome email error:', err));

    return res.status(201).json({
      message: 'Registration successful! 24-hour Free Trial activated.',
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        avatarUrl: user.avatarUrl,
        role: user.role,
        isEmailVerified: user.isEmailVerified,
        createdAt: user.createdAt
      },
      accessToken,
      refreshToken,
      entitlement
    });
  } catch (err: any) {
    console.error('Registration Error:', err);
    return res.status(500).json({ error: 'SERVER_ERROR', message: err.message || 'Registration failed.' });
  }
});

// ============================================================================
// POST /auth/login - Email & Password Sign In
// ============================================================================
router.post('/login', authRateLimiter, async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'INVALID_INPUT', message: 'Email and password are required.' });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      include: {
        subscription: true,
        trialRecord: true
      }
    });

    if (!user) {
      return res.status(401).json({ error: 'INVALID_CREDENTIALS', message: 'Invalid email or password.' });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: 'INVALID_CREDENTIALS', message: 'Invalid email or password.' });
    }

    const accessToken = jwt.sign(
      { id: user.id, email: user.email, role: user.role },
      env.JWT_SECRET,
      { expiresIn: '15m' }
    );

    const refreshToken = jwt.sign(
      { id: user.id, email: user.email },
      env.JWT_REFRESH_SECRET,
      { expiresIn: '7d' }
    );

    const entitlement = evaluateUserEntitlement(user.subscription, user.trialRecord);

    await logRequestAudit(
      req as any,
      'AUTH_LOGIN',
      'User',
      user.id,
      { email: user.email }
    );

    return res.json({
      message: 'Login successful.',
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        avatarUrl: user.avatarUrl,
        role: user.role,
        isEmailVerified: user.isEmailVerified,
        createdAt: user.createdAt
      },
      accessToken,
      refreshToken,
      entitlement
    });
  } catch (err: any) {
    console.error('Login Error:', err);
    return res.status(500).json({ error: 'SERVER_ERROR', message: err.message || 'Login failed.' });
  }
});

// ============================================================================
// POST /auth/google-sync - Google SSO Synchronization & Provisioning
// ============================================================================
router.post('/google-sync', authRateLimiter, async (req: Request, res: Response) => {
  try {
    const { email, name, avatarUrl, idToken } = req.body;
    if (!email) {
      return res.status(400).json({ error: 'INVALID_INPUT', message: 'Google account email required.' });
    }

    const normalizedEmail = email.toLowerCase().trim();

    // Verify Google ID token in non-test mode to prevent arbitrary email impersonation
    if (process.env.NODE_ENV !== 'test') {
      if (!idToken) {
        return res.status(401).json({
          error: 'UNAUTHORIZED',
          message: 'Valid Google ID Token is required for synchronization.'
        });
      }

      try {
        const verifyRes = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`);
        if (!verifyRes.ok) {
          return res.status(401).json({
            error: 'INVALID_TOKEN',
            message: 'Google ID token verification failed or expired.'
          });
        }
        const tokenInfo: any = await verifyRes.json();
        if (tokenInfo.email?.toLowerCase().trim() !== normalizedEmail) {
          return res.status(401).json({
            error: 'IDENTITY_MISMATCH',
            message: 'Token identity does not match claimed email address.'
          });
        }
      } catch (verifyErr: any) {
        return res.status(500).json({
          error: 'VERIFICATION_UNAVAILABLE',
          message: 'Unable to reach Google OAuth provider to verify identity.'
        });
      }
    }
    let user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      include: {
        subscription: true,
        trialRecord: true
      }
    });

    const now = new Date();
    if (!user) {
      // Auto-provision user account with 24-hr trial
      const trialExpiresAt = new Date(now.getTime() + 24 * 60 * 60 * 1000);
      const dummyPasswordHash = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10);

      user = await prisma.user.create({
        data: {
          email: normalizedEmail,
          passwordHash: dummyPasswordHash,
          name: name || normalizedEmail.split('@')[0],
          avatarUrl: avatarUrl || null,
          isEmailVerified: true, // Google already verified this email
          trialRecord: {
            create: {
              trialStartedAt: now,
              trialExpiresAt,
              trialUsed: true
            }
          },
          subscription: {
            create: {
              plan: 'TRIAL',
              status: 'ACTIVE',
              startDate: now,
              expiryDate: trialExpiresAt
            }
          }
        },
        include: {
          trialRecord: true,
          subscription: true
        }
      });
    } else {
      // Update profile info if changed
      if ((name && name !== user.name) || (avatarUrl && avatarUrl !== user.avatarUrl) || !user.isEmailVerified) {
        user = await prisma.user.update({
          where: { id: user.id },
          data: {
            name: name || user.name,
            avatarUrl: avatarUrl || user.avatarUrl,
            isEmailVerified: true
          },
          include: {
            subscription: true,
            trialRecord: true
          }
        });
      }
    }

    const accessToken = jwt.sign(
      { id: user.id, email: user.email, role: user.role },
      env.JWT_SECRET,
      { expiresIn: '15m' }
    );

    const refreshToken = jwt.sign(
      { id: user.id, email: user.email },
      env.JWT_REFRESH_SECRET,
      { expiresIn: '7d' }
    );

    const entitlement = evaluateUserEntitlement(user.subscription, user.trialRecord);

    await logRequestAudit(
      req as any,
      'AUTH_GOOGLE_LOGIN',
      'User',
      user.id,
      { email: user.email, name: user.name }
    );

    return res.json({
      message: 'Google login authenticated successfully.',
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        avatarUrl: user.avatarUrl,
        role: user.role,
        isEmailVerified: user.isEmailVerified,
        createdAt: user.createdAt
      },
      accessToken,
      refreshToken,
      entitlement
    });
  } catch (err: any) {
    console.error('Google Sync Error:', err);
    return res.status(500).json({ error: 'SERVER_ERROR', message: err.message || 'Google sync failed.' });
  }
});

// ============================================================================
// GET /auth/me - Current User Profile, Subscription, and Entitlement
// ============================================================================
router.get('/me', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      include: {
        subscription: true,
        trialRecord: true
      }
    });

    if (!user) {
      return res.status(404).json({ error: 'NOT_FOUND', message: 'User not found.' });
    }

    const entitlement = evaluateUserEntitlement(user.subscription, user.trialRecord);

    return res.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        avatarUrl: user.avatarUrl,
        role: user.role,
        isEmailVerified: user.isEmailVerified,
        createdAt: user.createdAt
      },
      subscription: user.subscription,
      trialRecord: user.trialRecord,
      entitlement
    });
  } catch (err: any) {
    return res.status(500).json({ error: 'SERVER_ERROR', message: err.message });
  }
});

// ============================================================================
// POST /auth/update-profile - Update Display Name & Avatar
// ============================================================================
router.post('/update-profile', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { name, avatarUrl } = req.body;
    const userId = req.user!.id;

    const updated = await prisma.user.update({
      where: { id: userId },
      data: {
        ...(name !== undefined ? { name: name.trim() } : {}),
        ...(avatarUrl !== undefined ? { avatarUrl: avatarUrl.trim() } : {})
      },
      select: {
        id: true,
        email: true,
        name: true,
        avatarUrl: true,
        role: true,
        isEmailVerified: true,
        createdAt: true
      }
    });

    await logRequestAudit(
      req as any,
      'USER_PROFILE_UPDATE',
      'User',
      userId,
      { name: updated.name, avatarUrl: updated.avatarUrl }
    );

    return res.json({
      message: 'Profile updated successfully.',
      user: updated
    });
  } catch (err: any) {
    return res.status(500).json({ error: 'SERVER_ERROR', message: err.message });
  }
});

// ============================================================================
// POST /auth/change-password - Change Account Password
// ============================================================================
router.post('/change-password', authMiddleware, authRateLimiter, async (req: AuthRequest, res: Response) => {
  try {
    const { oldPassword, newPassword } = req.body;
    if (!oldPassword || !newPassword || newPassword.length < 8) {
      return res.status(400).json({
        error: 'INVALID_INPUT',
        message: 'Current password and a secure new password (min 8 characters) are required.'
      });
    }

    const userId = req.user!.id;
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      return res.status(404).json({ error: 'NOT_FOUND', message: 'User not found.' });
    }

    const valid = await bcrypt.compare(oldPassword, user.passwordHash);
    if (!valid) {
      return res.status(400).json({ error: 'INVALID_CREDENTIALS', message: 'Incorrect current password.' });
    }

    const newPasswordHash = await bcrypt.hash(newPassword, 10);
    await prisma.user.update({
      where: { id: userId },
      data: { passwordHash: newPasswordHash }
    });

    await logRequestAudit(
      req as any,
      'PASSWORD_CHANGE',
      'User',
      userId,
      { email: user.email }
    );

    return res.json({ message: 'Password successfully changed.' });
  } catch (err: any) {
    return res.status(500).json({ error: 'SERVER_ERROR', message: err.message });
  }
});

// ============================================================================
// POST /auth/forgot-password - Request Password Reset Token
// ============================================================================
router.post('/forgot-password', authRateLimiter, async (req: Request, res: Response) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ error: 'INVALID_INPUT', message: 'Email address is required.' });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const user = await prisma.user.findUnique({ where: { email: normalizedEmail } });

    if (!user) {
      // Security: do not leak whether email exists
      return res.json({
        message: 'If an account exists with this email, password reset instructions have been generated.'
      });
    }

    const resetToken = crypto.randomBytes(24).toString('hex');
    const resetExpires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    await prisma.user.update({
      where: { id: user.id },
      data: {
        resetPasswordToken: resetToken,
        resetPasswordExpires: resetExpires
      }
    });

    await logRequestAudit(
      req as any,
      'PASSWORD_RESET_REQUESTED',
      'User',
      user.id,
      { email: user.email }
    );

    // Dispatch password reset email with secure token link
    sendPasswordResetEmail({
      to: user.email,
      name: user.name,
      resetToken
    }).catch(err => console.error('[AuthRoutes] Password reset email error:', err));

    const isTest = process.env.NODE_ENV === 'test';

    return res.json({
      message: 'If an account exists with this email, password reset instructions have been generated.',
      // Security: Do NOT leak reset token in production responses
      ...(isTest ? { resetToken } : {})
    });
  } catch (err: any) {
    return res.status(500).json({ error: 'SERVER_ERROR', message: err.message });
  }
});

// ============================================================================
// POST /auth/reset-password - Reset Password using Token
// ============================================================================
router.post('/reset-password', authRateLimiter, async (req: Request, res: Response) => {
  try {
    const { email, token, newPassword } = req.body;
    if (!email || !token || !newPassword || newPassword.length < 8) {
      return res.status(400).json({
        error: 'INVALID_INPUT',
        message: 'Email, valid token, and secure new password (min 8 characters) are required.'
      });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const user = await prisma.user.findUnique({ where: { email: normalizedEmail } });

    if (
      !user ||
      !user.resetPasswordToken ||
      user.resetPasswordToken !== token ||
      !user.resetPasswordExpires ||
      user.resetPasswordExpires < new Date()
    ) {
      return res.status(400).json({
        error: 'INVALID_OR_EXPIRED_TOKEN',
        message: 'Password reset token is invalid or has expired.'
      });
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);
    await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash,
        resetPasswordToken: null,
        resetPasswordExpires: null
      }
    });

    await logRequestAudit(
      req as any,
      'PASSWORD_RESET_COMPLETED',
      'User',
      user.id,
      { email: user.email }
    );

    return res.json({ message: 'Password has been successfully reset. You may now log in.' });
  } catch (err: any) {
    return res.status(500).json({ error: 'SERVER_ERROR', message: err.message });
  }
});

// ============================================================================
// GET /auth/audit-logs - Real-time User Security & Activity Logs
// ============================================================================
router.get('/audit-logs', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const logs = await prisma.auditLog.findMany({
      where: { userId: req.user!.id },
      orderBy: { createdAt: 'desc' },
      take: 50,
      select: {
        id: true,
        action: true,
        resource: true,
        resourceId: true,
        ipAddress: true,
        userAgent: true,
        metadataJson: true,
        createdAt: true
      }
    });

    return res.json(logs);
  } catch (err: any) {
    return res.status(500).json({ error: 'SERVER_ERROR', message: err.message });
  }
});

// ============================================================================
// POST /auth/verify-email
// ============================================================================
router.post('/verify-email', async (req: Request, res: Response) => {
  try {
    const { email, token } = req.body;
    if (!email || !token) {
      return res.status(400).json({ error: 'INVALID_INPUT', message: 'Email and token required.' });
    }

    const user = await prisma.user.findUnique({ where: { email: email.toLowerCase().trim() } });
    if (!user || user.emailVerificationToken !== token) {
      return res.status(400).json({ error: 'INVALID_TOKEN', message: 'Invalid verification token.' });
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { isEmailVerified: true, emailVerificationToken: null }
    });

    await logRequestAudit(req as any, 'EMAIL_VERIFIED', 'User', user.id, { email: user.email });

    return res.json({ message: 'Email successfully verified.' });
  } catch (err: any) {
    return res.status(500).json({ error: 'SERVER_ERROR', message: err.message });
  }
});

// ============================================================================
// POST /auth/refresh
// ============================================================================
router.post('/refresh', async (req: Request, res: Response) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) {
      return res.status(400).json({ error: 'MISSING_TOKEN', message: 'Refresh token required.' });
    }

    const payload = jwt.verify(refreshToken, env.JWT_REFRESH_SECRET) as { id: string; email: string };
    const user = await prisma.user.findUnique({
      where: { id: payload.id },
      include: { subscription: true, trialRecord: true }
    });

    if (!user) {
      return res.status(401).json({ error: 'INVALID_USER', message: 'User no longer exists.' });
    }

    const newAccessToken = jwt.sign(
      { id: user.id, email: user.email, role: user.role },
      env.JWT_SECRET,
      { expiresIn: '15m' }
    );

    const entitlement = evaluateUserEntitlement(user.subscription, user.trialRecord);

    return res.json({
      accessToken: newAccessToken,
      entitlement
    });
  } catch (err: any) {
    return res.status(401).json({ error: 'INVALID_REFRESH_TOKEN', message: 'Refresh token expired or invalid.' });
  }
});

export default router;
