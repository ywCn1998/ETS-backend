import { Router } from "express";
import type { Request, Response } from "express";
import prisma from "../db.ts";

const router = Router();

interface RoomInput {
  expressID: number;
  name: string;
  longName?: string | null;
  description?: string | null;
  attributes: Record<string, any>;
}

interface AssetInput {
  expressID: number;
  type: string;
  name: string;
  description?: string | null;
  tag?: string | null;
  attributes: Record<string, any>;
  roomId?: number | null;
}

interface SyncBody {
  fileName: string;
  rooms: RoomInput[];
  assets: AssetInput[];
  roomAssetMap: Record<number, number[]>;
}


router.post("/", async (req: Request, res: Response) => {
  const { fileName, rooms, assets, roomAssetMap }: SyncBody = req.body;

  try {
    const ifcModel = await prisma.iFCModel.upsert({
      where: { id: fileName },
      update: { fileName, uploadedAt: new Date() },
      create: { id: fileName, fileName, uploadedAt: new Date() },
    });

    await prisma.asset.deleteMany({ where: {} });
    await prisma.room.deleteMany({ where: {} });

    const createdRooms = await Promise.all(
      rooms.map((room) =>
        prisma.room.create({
          data: {
            expressID: room.expressID,
            name: room.name,
            longName: room.longName ?? null,
            description: room.description ?? null,
            properties: room.attributes ?? {},
            modelId: ifcModel.id,
          },
        })
      )
    );

    const expressIDToRoomId = new Map<number, string>();
    createdRooms.forEach((room) => {
      expressIDToRoomId.set(room.expressID, room.id);
    });

    const assetToRoomId = new Map<number, string>();
    for (const [roomExpressID, assetExpressIDs] of Object.entries(roomAssetMap)) {
      const roomDbId = expressIDToRoomId.get(Number(roomExpressID));
      if (!roomDbId) {
        console.log(`No room found for expressID ${roomExpressID}`);
        console.log(`Available room expressIDs:`, [...expressIDToRoomId.keys()]);
        continue;
      }
      for (const assetExpressID of assetExpressIDs) {
        assetToRoomId.set(Number(assetExpressID), roomDbId); // ← also cast here
      }
    }

    // 4. Create assets
    const createdAssets = await Promise.all(
      assets.map((asset) =>
        prisma.asset.create({
          data: {
            expressID: asset.expressID,
            type: asset.type,
            name: asset.name,
            description: asset.description ?? null,
            tag: asset.tag ?? null,
            properties: asset.attributes ?? {},
            modelId: ifcModel.id,
            roomId: assetToRoomId.get(Number(asset.expressID)) ?? null,
          },
        })
      )
    );

    // 5. Log sync
    await prisma.syncLog.create({
      data: {
        modelId: ifcModel.id,
        syncedAt: new Date(),
        status: "success",
        summary: {
          roomCount: createdRooms.length,
          assetCount: createdAssets.length,
        },
      },
    });

    res.json({
      success: true,
      modelId: ifcModel.id,
      roomCount: createdRooms.length,
      assetCount: createdAssets.length,
    });
  } catch (error) {
    console.error("Sync error:", error);

    await prisma.syncLog.create({
      data: {
        modelId: fileName,
        syncedAt: new Date(),
        status: "failed",
        summary: { error: String(error) },
      },
    }).catch(() => { });

    res.status(500).json({ success: false, error: String(error) });
  }
});

export default router;