import { Router } from "express";
import type { Response } from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import type { AuthRequest } from "../middlewares/auth.ts";

const router = Router();

// ── Storage config ─────────────────────────────────────
const UPLOAD_DIR = path.join(process.cwd(), "uploads");
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
    filename: (_req, file, cb) => {
        const timestamp = Date.now();
        const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, "_");
        cb(null, `${timestamp}-${safeName}`);
    },
});

const upload = multer({
    storage,
    limits: { fileSize: 500 * 1024 * 1024 }, // 500MB max
    fileFilter: (_req, file, cb) => {
        if (path.extname(file.originalname).toLowerCase() === ".ifc") {
            cb(null, true);
        } else {
            cb(new Error("Only .ifc files are allowed"));
        }
    },
});


const uploadMiddleware = upload.single("file") as any;

router.post(
    "/upload",
    uploadMiddleware,
    async (req: AuthRequest, res: Response) => {
        if (!req.file) {
            return res.status(400).json({ success: false, error: "No file uploaded" });
        }

        res.status(201).json({
            success: true,
            data: {
                fileName: req.file.originalname,
                storedName: req.file.filename,
                size: req.file.size,
                uploadedAt: new Date(),
                path: `/api/files/${req.file.filename}`,
            },
        });
    }
);

// ── GET /api/files ─────────────────────────────────────
router.get("/", async (_req: AuthRequest, res: Response) => {
    try {
        const files = fs.readdirSync(UPLOAD_DIR);

        const fileList = files
            .filter((f) => f.endsWith(".ifc"))
            .map((fileName) => {
                const filePath = path.join(UPLOAD_DIR, fileName);
                const stats = fs.statSync(filePath);

                // Extract original name (remove timestamp prefix)
                const originalName = fileName.replace(/^\d+-/, "");

                return {
                    fileName,
                    originalName,
                    size: stats.size,
                    uploadedAt: stats.birthtime,
                    path: `/api/files/${fileName}`,
                };
            })
            .sort((a, b) =>
                new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime()
            );

        res.json({ success: true, data: fileList });
    } catch (error) {
        res.status(500).json({ success: false, error: String(error) });
    }
});

// ── GET /api/files/:fileName ───────────────────────────
router.get("/:fileName", (req: AuthRequest, res: Response) => {
    const { fileName } = req.params;

    // Prevent path traversal attacks
    const safeName = path.basename(fileName);
    const filePath = path.join(UPLOAD_DIR, safeName);

    if (!fs.existsSync(filePath)) {
        return res.status(404).json({ success: false, error: "File not found" });
    }

    res.download(filePath, safeName.replace(/^\d+-/, ""));
});

// ── DELETE /api/files/:fileName ────────────────────────
router.delete("/:fileName", (req: AuthRequest, res: Response) => {
    const { fileName } = req.params;
    const safeName = path.basename(fileName);
    const filePath = path.join(UPLOAD_DIR, safeName);

    if (!fs.existsSync(filePath)) {
        return res.status(404).json({ success: false, error: "File not found" });
    }

    fs.unlinkSync(filePath);
    res.json({ success: true, message: "File deleted" });
});

// ── GET /api/files/check/:originalName ─────────────────
router.get("/check/:originalName", (req: AuthRequest, res: Response) => {
    const { originalName } = req.params;
    const safeName = originalName.replace(/[^a-zA-Z0-9._-]/g, "_");

    const files = fs.readdirSync(UPLOAD_DIR);
    const exists = files.some((f) => f.endsWith(`-${safeName}`));

    res.json({ success: true, exists, fileName: originalName });
});

export default router;