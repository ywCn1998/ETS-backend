import { Router } from "express";
import type { Request, Response } from "express";

import prisma from "../db.ts";

const router = Router();

router.get("/", async (req: Request, res: Response) => {
  const {
    search = "",
    sortBy = "name",
    order = "asc",
    modelId,
    page = "1",
    limit = "10",
  } = req.query as Record<string, string>;

  const validSortFields = ["name", "createdAt", "updatedAt"];
  const sortField = validSortFields.includes(sortBy) ? sortBy : "name";
  const sortOrder = order === "desc" ? "desc" : "asc";

  const pageNum = Math.max(1, parseInt(page) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit) || 10));
  const skip = (pageNum - 1) * limitNum;

  const where = {
    ...(modelId ? { modelId } : {}),
    OR: search ? [
      { name: { contains: search, mode: "insensitive" as const } },
      { longName: { contains: search, mode: "insensitive" as const } },
    ] : undefined,
  };

  try {
    // Run count and data fetch in parallel
    const [total, rooms] = await Promise.all([
      prisma.room.count({ where }),
      prisma.room.findMany({
        where,
        orderBy: { [sortField]: sortOrder },
        skip,
        take: limitNum,
        include: {
          assets: {
            select: {
              id: true,
              expressID: true,
              type: true,
              name: true,
              tag: true,
              properties: true,
            },
          },
        },
      }),
    ]);

    const totalPages = Math.ceil(total / limitNum);

    res.json({
      success: true,
      data: rooms,
      pagination: {
        total,
        totalPages,
        page: pageNum,
        limit: limitNum,
        hasNext: pageNum < totalPages,
        hasPrev: pageNum > 1,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, error: String(error) });
  }
});



router.get("/:id", async (req: Request, res: Response) => {
  try {
    const room = await prisma.room.findUnique({
      where: { id: req.params.id },
      include: { assets: true },
    });

    if (!room) return res.status(404).json({ success: false, error: "Room not found" });
    res.json({ success: true, data: room });
  } catch (error) {
    res.status(500).json({ success: false, error: String(error) });
  }
});

router.patch("/:id", async (req: Request, res: Response) => {
  const { name, longName, description } = req.body;

  const data: Record<string, any> = {};

  if (name !== undefined) data.name = name;
  if (longName !== undefined) data.longName = longName;
  if (description !== undefined) data.description = description;

  if (Object.keys(data).length === 0) {
    return res.status(400).json({
      success: false,
      error: "No valid fields provided for update",
    });
  }



  try {
    const updatedRoom = await prisma.room.update({
      where: { id: req.params.id },
      data,
    });

    res.json({
      success: true,
      data: updatedRoom,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: String(error),
    });
  }
});

export default router;