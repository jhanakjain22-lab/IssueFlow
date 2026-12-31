
import type { Request, Response, NextFunction } from "express";
import type { ProjectRole } from "../generated/prisma/enums";
import jwt from "jsonwebtoken";

export interface ProjectAccess {
  projectId: string;
  ownerId: string;
  role: ProjectRole;
}

export interface IssueAccess extends ProjectAccess {
  issueId: string;
  title: string;
  creatorId: string;
  assigneeId: string | null;
  status: string;
}

export interface AuthRequest extends Request {
  userId?: string;
  projectAccess?: ProjectAccess;
  issueAccess?: IssueAccess;
}

export function authenticateToken(
  req: AuthRequest,
  res: Response,
  next: NextFunction
) {
  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith("Bearer ")
    ? authHeader.slice(7)
    : null;

  if (!token) {
    return res.status(401).json({
      message: "Authentication token required.",
    });
  }

  const jwtSecret = process.env.JWT_SECRET;

  if (!jwtSecret) {
    return res.status(500).json({
      message: "JWT_SECRET is not configured.",
    });
  }

  try {
    const decoded = jwt.verify(token, jwtSecret);

    if (
      typeof decoded === "string" ||
      typeof decoded.userId !== "string"
    ) {
      return res.status(401).json({
        message: "Invalid authentication token.",
      });
    }

    req.userId = decoded.userId;
    next();
  } catch {
    return res.status(401).json({
      message: "Invalid or expired token.",
    });
  }
}
