import { Router } from "express";
import prisma from "../lib/prisma";
import {
  authenticateToken,
  type AuthRequest,
} from "../middleware/auth";

const router = Router();
// Get all notifications for logged-in user
router.get("/", authenticateToken, async (req: AuthRequest   , res) => {
  try {
    const userId = (req as AuthRequest).userId;

if (!userId) {
  return res.status(401).json({
    success: false,
    message: "Unauthorized",
  });
}

    const notifications = await prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
    });

    res.status(200).json({
      success: true,
      count: notifications.length,
      notifications,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch notifications",
    });
  }
});

// Get unread notification count
router.get("/unread-count", authenticateToken, async (req: AuthRequest, res) => {
  try {
    const userId = (req as AuthRequest).userId;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized",
      });
    }

    const count = await prisma.notification.count({
      where: {
        userId,
        isRead: false,
      },
    });

    res.status(200).json({ success: true, count });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch unread count",
    });
  }
});

// Mark one notification as read
router.patch("/:id/read", authenticateToken, async (req: AuthRequest, res) => {
  try {
    const userId = (req as AuthRequest).userId;
    const id = req.params.id;

if (typeof id !== "string") {
  return res.status(400).json({
    success: false,
    message: "Invalid notification ID",
  });
}

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized",
      });
    }

    const notification = await prisma.notification.updateMany({
      where: { id , userId },
      data: { isRead: true },
    });

    if (notification.count === 0) {
      return res.status(404).json({
        success: false,
        message: "Notification not found",
      });
    }

    res.status(200).json({
      success: true,
      message: "Notification marked as read",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to update notification",
    });
  }
});

// Mark all notifications as read
router.patch("/read-all", authenticateToken, async (req: AuthRequest, res) => {
  try {
    const userId = (req as AuthRequest).userId;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized",
      });
    }     

    await prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true },
    });

    res.status(200).json({
      success: true,
      message: "All notifications marked as read",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to update notifications",
    });
  }
});

export default router;
