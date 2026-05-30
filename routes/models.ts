import { Router } from "express";
import type { Request, Response } from "express";

import prisma from "../db.ts";

const router = Router();

// GET /api/models
router.get("/", async (_req: Request, res: Response) => {
  try {
    const models = await prisma.iFCModel.findMany({
      include: {
        _count: { select: { rooms: true, assets: true } },
        syncLogs: { orderBy: { syncedAt: "desc" }, take: 1 },
      },
      orderBy: { uploadedAt: "desc" },
    });
    res.json({ success: true, data: models });
  } catch (error) {
    res.status(500).json({ success: false, error: String(error) });
  }
});

export default router;