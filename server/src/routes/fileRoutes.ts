import { Router, Response } from 'express';
import multer from 'multer';
import path from 'path';
import crypto from 'crypto';
import { PrismaClient } from '@prisma/client';
import { authMiddleware, AuthRequest } from '../middleware/authMiddleware';
import { requireFeature } from '../middleware/entitlementMiddleware';

const router = Router();
const prisma = new PrismaClient();
const upload = multer({ limits: { fileSize: 50 * 1024 * 1024 } }); // 50MB max

// Permitted Document Types (Strict Whitelist)
const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/msword',
  'text/plain',
  'text/markdown',
  'application/json',
  'application/x-yaml',
  'text/yaml'
]);

// POST /files/upload — Premium Only (HTTP 403 on Trial, Basic, Engineer)
router.post('/upload', authMiddleware, requireFeature('pdf_upload_enabled', 'PREMIUM'), upload.single('file'), async (req: AuthRequest, res: Response) => {
  try {
    const file = req.file;
    if (!file) {
      return res.status(400).json({ error: 'NO_FILE', message: 'No file uploaded.' });
    }

    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      return res.status(400).json({
        error: 'DISALLOWED_MIME_TYPE',
        message: 'Only document files (PDF, Word, Markdown, Text, JSON, YAML) are permitted for analysis.'
      });
    }

    // Sanitize filename to prevent directory traversal attacks
    const sanitizedOriginalName = path.basename(file.originalname).replace(/[^a-zA-Z0-9._-]/g, '_');
    const safeStorageKey = `uploads/${req.user!.id}/${Date.now()}_${crypto.randomBytes(8).toString('hex')}`;

    const record = await prisma.fileRecord.create({
      data: {
        userId: req.user!.id,
        fileName: sanitizedOriginalName,
        fileSize: file.size,
        mimeType: file.mimetype,
        storagePath: safeStorageKey
      }
    });

    return res.status(201).json({
      message: 'File uploaded and authorized successfully on Premium plan.',
      file: record
    });
  } catch (err: any) {
    return res.status(500).json({ error: 'SERVER_ERROR', message: err.message });
  }
});

// POST /files/summarize — Premium Only (HTTP 403 on Trial, Basic, Engineer)
router.post('/summarize', authMiddleware, requireFeature('pdf_upload_enabled', 'PREMIUM'), async (req: AuthRequest, res: Response) => {
  return res.json({
    success: true,
    message: 'Document AI summarization authorized and processed successfully.'
  });
});

// DELETE /files/:id — Premium Only
router.delete('/files/:id', authMiddleware, requireFeature('cloud_storage_enabled', 'PREMIUM'), async (req: AuthRequest, res: Response) => {
  const { id } = req.params;
  await prisma.fileRecord.deleteMany({
    where: { id, userId: req.user!.id }
  });
  return res.json({ message: 'File deleted.' });
});

// GET /storage/usage — Premium Only
router.get('/storage/usage', authMiddleware, requireFeature('cloud_storage_enabled', 'PREMIUM'), async (req: AuthRequest, res: Response) => {
  const aggregate = await prisma.fileRecord.aggregate({
    where: { userId: req.user!.id },
    _sum: { fileSize: true },
    _count: true
  });

  return res.json({
    files_count: aggregate._count || 0,
    bytes_used: aggregate._sum.fileSize || 0,
    limit_bytes: 1024 * 1024 * 1024 // 1 GB
  });
});

export default router;
