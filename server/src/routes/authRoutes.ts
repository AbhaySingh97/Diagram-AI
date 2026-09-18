import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { PrismaClient } from '@prisma/client';
import { env } from '../config/env';
import { evaluateUserEntitlement } from '../services/entitlementService';

const router = Router();
const prisma = new PrismaClient();

// POST /auth/register
router.post('/register', async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;
    if (!email || !password || password.length < 6) {
      return res.status(400).json({
        error: 'INVALID_INPUT',
        message: 'Valid email and password (at least 6 characters) are required.'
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
    const verificationToken = Math.random().toString(36).substring(2, 10);

    // Create User + 24 Hour Free Trial Record atomically
    const now = new Date();
    const trialExpiresAt = new Date(now.getTime() + 24 * 60 * 60 * 1000); // Exactly 24 hours

    const user = await prisma.user.create({
      data: {
        email: normalizedEmail,
        passwordHash,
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

    return res.status(201).json({
      message: 'Registration successful. 24-hour Free Trial activated.',
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        isEmailVerified: user.isEmailVerified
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

// POST /auth/login
router.post('/login', async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'INVALID_INPUT', message: 'Email and password required.' });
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

    return res.json({
      message: 'Login successful.',
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        isEmailVerified: user.isEmailVerified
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

// POST /auth/verify-email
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

    return res.json({ message: 'Email successfully verified.' });
  } catch (err: any) {
    return res.status(500).json({ error: 'SERVER_ERROR', message: err.message });
  }
});

// POST /auth/refresh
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
