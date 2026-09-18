import { Router, Response } from 'express';
import { authMiddleware, AuthRequest } from '../middleware/authMiddleware';
import { requireFeature } from '../middleware/entitlementMiddleware';

const router = Router();

// POST /project/import — Blocked on Free Trial (HTTP 403)
router.post('/import', authMiddleware, requireFeature('import_enabled', 'BASIC'), async (req: AuthRequest, res: Response) => {
  return res.json({
    success: true,
    message: 'Project import authorized and processed successfully.'
  });
});

// POST /project/export — Blocked on Free Trial (HTTP 403)
router.post('/export', authMiddleware, requireFeature('export_enabled', 'BASIC'), async (req: AuthRequest, res: Response) => {
  return res.json({
    success: true,
    message: 'Project export authorized and processed successfully.'
  });
});

// POST /project/open-drawio — Blocked on Free Trial (HTTP 403)
router.post('/open-drawio', authMiddleware, requireFeature('drawio_enabled', 'BASIC'), async (req: AuthRequest, res: Response) => {
  return res.json({
    success: true,
    message: 'Draw.io generation/opening authorized and processed successfully.'
  });
});

export default router;
