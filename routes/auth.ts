import { Router } from "express";
import type { Request, Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import type { SignOptions } from "jsonwebtoken";
import prisma from "../db.ts";

const router = Router();

const generateToken = (userId: string, username: string): string => {
    const options: SignOptions = {
        expiresIn: (process.env.JWT_EXPIRES_IN || "7d") as SignOptions["expiresIn"],
    };

    return jwt.sign(
        { userId, username },
        process.env.JWT_SECRET!,
        options
    );
};


// ── POST /api/auth/signup ──────────────────────────────
router.post("/signup", async (req: Request, res: Response) => {
    const { username, email, password } = req.body;

    // Validate
    if (!username || !email || !password) {
        return res.status(400).json({
            success: false,
            error: "Username, email and password are required",
        });
    }

    if (password.length < 6) {
        return res.status(400).json({
            success: false,
            error: "Password must be at least 6 characters",
        });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
        return res.status(400).json({
            success: false,
            error: "Invalid email format",
        });
    }

    try {
        // Check if user exists
        const existing = await prisma.user.findFirst({
            where: {
                OR: [{ email }, { username }],
            },
        });

        if (existing) {
            return res.status(409).json({
                success: false,
                error: existing.email === email
                    ? "Email already in use"
                    : "Username already taken",
            });
        }

        // Hash password
        const hashedPassword = await bcrypt.hash(password, 12);

        // Create user
        const user = await prisma.user.create({
            data: { username, email, password: hashedPassword },
            select: { id: true, username: true, email: true, createdAt: true },
        });

        const token = generateToken(user.id, user.username);

        res.status(201).json({
            success: true,
            data: { user, token },
        });
    } catch (error) {
        res.status(500).json({ success: false, error: String(error) });
    }
});

// ── POST /api/auth/login ───────────────────────────────
router.post("/login", async (req: Request, res: Response) => {
    const { username, password } = req.body;
    if (!username || !password) {
        return res.status(400).json({
            success: false,
            error: "Username and password are required",
        });
    }

    try {
        // Find user
        const user = await prisma.user.findUnique({ where: { username } });

        if (!user) {
            return res.status(401).json({
                success: false,
                error: "Invalid username or password",
            });
        }

        // Check password
        const isValid = await bcrypt.compare(password, user.password);
        if (!isValid) {
            return res.status(401).json({
                success: false,
                error: "Invalid username or password",
            });
        }

        const token = generateToken(user.id, user.username);

        res.json({
            success: true,
            data: {
                user: {
                    id: user.id,
                    username: user.username,
                    email: user.email,
                    createdAt: user.createdAt,
                },
                token,
            },
        });
    } catch (error) {
        res.status(500).json({ success: false, error: String(error) });
    }
});

// ── GET /api/auth/me ───────────────────────────────────
router.get("/me", async (req: Request, res: Response) => {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith("Bearer ")) {
        return res.status(401).json({ success: false, error: "No token" });
    }

    try {
        const token = authHeader.split(" ")[1];
        const decoded = jwt.verify(token, process.env.JWT_SECRET!) as { userId: string };
        const user = await prisma.user.findUnique({
            where: { id: decoded.userId },
            select: { id: true, username: true, email: true, createdAt: true },
        });

        if (!user) return res.status(404).json({ success: false, error: "User not found" });
        res.json({ success: true, data: user });
    } catch {
        res.status(401).json({ success: false, error: "Invalid token" });
    }
});

// ── POST /api/auth/logout ──────────────────────────────
router.post("/logout", (_req: Request, res: Response) => {
    // JWT is stateless — client just deletes the token
    res.json({ success: true, message: "Logged out successfully" });
});

export default router;