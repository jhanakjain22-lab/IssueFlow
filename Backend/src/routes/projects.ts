
import { Router } from "express";
import prisma from "../lib/prisma";
import { authenticateToken } from "../middleware/auth";
import type { AuthRequest } from "../middleware/auth";
import { requireProjectRole } from "../middleware/projectRole";
import { isAssignableProjectRole } from "../lib/permissions";

const router = Router();

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "P2002"
  );
}

// Create a project
router.post("/", authenticateToken, async (req: AuthRequest, res) => {
  try {
    const { name, description } = (req.body ?? {});

    if (typeof name !== "string" || !name.trim()) {
      return res.status(400).json({
        message: "Project name is required.",
      });
    }

    const project = await prisma.project.create({
      data: {
        name: name.trim(),
        description:
          typeof description === "string"
            ? description.trim() || null
            : null,
        ownerId: req.userId!,
        members: {
          create: {
            userId: req.userId!,
            role: "OWNER",
          },
        },
      },
    });

    return res.status(201).json({
      message: "Project created successfully.",
      project,
    });
  } catch (error) {
    console.error("Create project error:", error);
    return res.status(500).json({
      message: "Failed to create project.",
    });
  }
});

// Get projects belonging to the logged-in user
router.get("/", authenticateToken, async (req: AuthRequest, res) => {
  try {
    const projects = await prisma.project.findMany({
      where: {
        OR: [
          { ownerId: req.userId! },
          {
            members: {
              some: {
                userId: req.userId!,
              },
            },
          },
        ],
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return res.status(200).json({ projects });
  } catch (error) {
    console.error("Get projects error:", error);
    return res.status(500).json({
      message: "Failed to fetch projects.",
    });
  }
});

router.get(
  "/:id",
  authenticateToken,
  requireProjectRole("OWNER", "ADMIN", "MEMBER"),
  async (req: AuthRequest, res) => {
    try {
      const project = await prisma.project.findUnique({
        where: { id: req.projectAccess!.projectId },
        include: {
          members: {
            include: {
              user: {
                select: {
                  id: true,
                  name: true,
                  email: true,
                },
              },
            },
          },
          issues: true,
        },
      });

      if (!project) {
        return res.status(404).json({
          message: "Project not found or access denied.",
        });
      }

      return res.status(200).json({ project });
    } catch (error) {
      console.error("Get project error:", error);
      return res.status(500).json({
        message: "Failed to fetch project.",
      });
    }
  }
);

router.patch(
  "/:id",
  authenticateToken,
  requireProjectRole("OWNER"),
  async (req: AuthRequest, res) => {
    try {
      const { name, description } = (req.body ?? {});

      if (
        name !== undefined &&
        (typeof name !== "string" || !name.trim())
      ) {
        return res.status(400).json({
          message: "Project name cannot be empty.",
        });
      }

      if (
        description !== undefined &&
        description !== null &&
        typeof description !== "string"
      ) {
        return res.status(400).json({
          message: "Description must be a string or null.",
        });
      }

      if (name === undefined && description === undefined) {
        return res.status(400).json({
          message: "Provide a name or description to update.",
        });
      }

      const updatedProject = await prisma.project.update({
        where: { id: req.projectAccess!.projectId },
        data: {
          ...(name !== undefined && { name: name.trim() }),
          ...(description !== undefined && {
            description:
              typeof description === "string"
                ? description.trim() || null
                : null,
          }),
        },
      });

      return res.status(200).json({
        message: "Project updated successfully.",
        project: updatedProject,
      });
    } catch (error) {
      console.error("Update project error:", error);
      return res.status(500).json({
        message: "Failed to update project.",
      });
    }
  }
);

router.delete(
  "/:id",
  authenticateToken,
  requireProjectRole("OWNER"),
  async (req: AuthRequest, res) => {
    try {
      await prisma.project.delete({
        where: { id: req.projectAccess!.projectId },
      });

      return res.status(200).json({
        message: "Project deleted successfully.",
      });
    } catch (error) {
      console.error("Delete project error:", error);
      return res.status(500).json({
        message: "Failed to delete project.",
      });
    }
  }
);

// Add a member to a project
router.post(
  "/:id/members",
  authenticateToken,
  requireProjectRole("OWNER", "ADMIN"),
  async (req: AuthRequest, res) => {
    try {
      const projectId = req.projectAccess!.projectId;
      const { email } = (req.body ?? {});

      if (typeof email !== "string" || !email.trim()) {
        return res.status(400).json({
          message: "Member email is required.",
        });
      }

      const normalizedEmail = email.trim().toLowerCase();

      const user = await prisma.user.findUnique({
        where: { email: normalizedEmail },
      });

      if (!user) {
        return res.status(404).json({
          message: "User not found.",
        });
      }

      if (user.id === req.projectAccess!.ownerId) {
        return res.status(409).json({
          message: "User is already a project member.",
        });
      }

      const existingMember = await prisma.projectMember.findUnique({
        where: {
          projectId_userId: {
            projectId,
            userId: user.id,
          },
        },
      });

      if (existingMember) {
        return res.status(409).json({
          message: "User is already a project member.",
        });
      }

      const member = await prisma.projectMember.create({
        data: {
          projectId,
          userId: user.id,
          role: "MEMBER",
        },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
      });

      return res.status(201).json({
        message: "Member added successfully.",
        member,
      });
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        return res.status(409).json({
          message: "User is already a project member.",
        });
      }

      console.error("Add member error:", error);
      return res.status(500).json({
        message: "Failed to add member.",
      });
    }
  }
);

// Get all project members
router.get(
  "/:id/members",
  authenticateToken,
  requireProjectRole("OWNER", "ADMIN", "MEMBER"),
  async (req: AuthRequest, res) => {
    try {
      const members = await prisma.projectMember.findMany({
        where: { projectId: req.projectAccess!.projectId },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
        orderBy: {
          joinedAt: "asc",
        },
      });

      return res.status(200).json({ members });
    } catch (error) {
      console.error("Get members error:", error);
      return res.status(500).json({
        message: "Failed to fetch members.",
      });
    }
  }
);

// Change a project member's role
router.patch(
  "/:id/members/:userId/role",
  authenticateToken,
  requireProjectRole("OWNER"),
  async (req: AuthRequest, res) => {
    try {
      const projectId = req.projectAccess!.projectId;
      const userId = String(req.params.userId);
      const role = req.body?.role;

      if (role === undefined || role === null) {
        return res.status(400).json({
          message: "Role is required.",
        });
      }

      if (role === "OWNER") {
        return res.status(400).json({
          message: "The OWNER role cannot be assigned.",
        });
      }

      if (!isAssignableProjectRole(role)) {
        return res.status(400).json({
          message: "Invalid role. Allowed values are ADMIN and MEMBER.",
        });
      }

      if (userId === req.projectAccess!.ownerId) {
        return res.status(400).json({
          message: "Project owner's role cannot be changed.",
        });
      }

      const member = await prisma.projectMember.findUnique({
        where: {
          projectId_userId: {
            projectId,
            userId,
          },
        },
      });

      if (!member) {
        return res.status(404).json({
          message: "Project member not found.",
        });
      }

      if (member.role === "OWNER") {
        return res.status(400).json({
          message: "Project owner's role cannot be changed.",
        });
      }

      const updatedMember = await prisma.projectMember.update({
        where: { id: member.id },
        data: { role },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
      });

      return res.status(200).json({
        message: "Member role updated successfully.",
        member: updatedMember,
      });
    } catch (error) {
      console.error("Update member role error:", error);
      return res.status(500).json({
        message: "Failed to update member role.",
      });
    }
  }
);

// Remove a member from a project
router.delete(
  "/:id/members/:userId",
  authenticateToken,
  requireProjectRole("OWNER", "ADMIN"),
  async (req: AuthRequest, res) => {
    try {
      const projectId = req.projectAccess!.projectId;
      const userId = String(req.params.userId);

      if (userId === req.projectAccess!.ownerId) {
        return res.status(400).json({
          message: "Project owner cannot be removed.",
        });
      }

      const member = await prisma.projectMember.findUnique({
        where: {
          projectId_userId: {
            projectId,
            userId,
          },
        },
      });

      if (!member) {
        return res.status(404).json({
          message: "Project member not found.",
        });
      }

      await prisma.projectMember.delete({
        where: {
          id: member.id,
        },
      });

      return res.status(200).json({
        message: "Member removed successfully.",
      });
    } catch (error) {
      console.error("Remove member error:", error);
      return res.status(500).json({
        message: "Failed to remove member.",
      });
    }
  }
);





export default router;

