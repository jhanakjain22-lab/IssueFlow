import { Router } from "express";
import prisma from "../lib/prisma";
import { authenticateToken } from "../middleware/auth";
import type { AuthRequest } from "../middleware/auth";
import {
  requireBodyProjectRole,
  requireIssueRole,
  requireQueryProjectRole,
} from "../middleware/projectRole";
import { canUpdateIssue } from "../lib/permissions";

const router = Router();

async function isValidProjectAssignee(
  projectId: string,
  ownerId: string,
  userId: string
): Promise<boolean> {
  if (userId === ownerId) {
    return true;
  }

  const member = await prisma.projectMember.findUnique({
    where: {
      projectId_userId: {
        projectId,
        userId,
      },
    },
    select: { id: true },
  });

  return Boolean(member);
}

// Create an issue
router.post(
  "/",
  authenticateToken,
  (req: AuthRequest, res, next) => {
    const { title, description, projectId } = (req.body ?? {});

    if (
      typeof title !== "string" ||
      !title.trim() ||
      typeof description !== "string" ||
      !description.trim() ||
      typeof projectId !== "string" ||
      !projectId.trim()
    ) {
      return res.status(400).json({
        message: "Title, description and projectId are required.",
      });
    }

    return next();
  },
  requireBodyProjectRole("projectId", "OWNER", "ADMIN", "MEMBER"),
  async (req: AuthRequest, res) => {
    try {
      const { title, description, priority, assigneeId } = (req.body ?? {});
      const access = req.projectAccess!;

      const validPriorities = ["LOW", "MEDIUM", "HIGH", "URGENT"];

      if (priority !== undefined && !validPriorities.includes(priority)) {
        return res.status(400).json({
          message: "Invalid priority.",
        });
      }

      if (assigneeId !== undefined && assigneeId !== null) {
        if (typeof assigneeId !== "string") {
          return res.status(400).json({
            message: "Invalid assigneeId.",
          });
        }

        const validAssignee = await isValidProjectAssignee(
          access.projectId,
          access.ownerId,
          assigneeId
        );

        if (!validAssignee) {
          return res.status(400).json({
            message: "Assignee must be a member of this project.",
          });
        }
      }

      const issue = await prisma.issue.create({
        data: {
          title: title.trim(),
          description: description.trim(),
          projectId: access.projectId,
          creatorId: req.userId!,
          priority: priority ?? "MEDIUM",
          assigneeId: assigneeId ?? null,
        },
      });
      if (assigneeId && assigneeId !== req.userId) {
  await prisma.notification.create({
    data: {
      userId: assigneeId,
      projectId: access.projectId,
      issueId: issue.id,
      type: "ISSUE_ASSIGNED",
      message: `You have been assigned a new issue: ${issue.title}`,
    },
  });
}

      return res.status(201).json({
        message: "Issue created successfully.",
        issue,
      });
    } catch (error) {
      console.error("Create issue error:", error);
      return res.status(500).json({
        message: "Failed to create issue.",
      });
    }
  }
);

// Get issues for a project
router.get(
  "/",
  authenticateToken,
  requireQueryProjectRole("projectId", "OWNER", "ADMIN", "MEMBER"),
  async (req: AuthRequest, res) => {
    try {
      const issues = await prisma.issue.findMany({
        where: { projectId: req.projectAccess!.projectId },
        orderBy: { createdAt: "desc" },
        include: {
          creator: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
          assignee: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
      });
      

      return res.status(200).json({ issues });
    } catch (error) {
      console.error("Get issues error:", error);
      return res.status(500).json({
        message: "Failed to fetch issues.",
      });
    }
  }
);

  
// Get a single issue
router.get(
  "/:id",
  authenticateToken,
  requireIssueRole("OWNER", "ADMIN", "MEMBER"),
  async (req: AuthRequest, res) => {
    try {
      const issue = await prisma.issue.findUnique({
        where: { id: req.issueAccess!.issueId },
        include: {
          project: true,
          creator: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
          assignee: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
          comments: true,
        },
      });

      if (!issue) {
        return res.status(404).json({
          message: "Issue not found or access denied.",
        });
      }

      return res.status(200).json({ issue });
    } catch (error) {
      console.error("Get issue error:", error);
      return res.status(500).json({
        message: "Failed to fetch issue.",
      });
    }
  }
);

// Delete an issue
router.delete(
  "/:id",
  authenticateToken,
  requireIssueRole("OWNER", "ADMIN"),
  async (req: AuthRequest, res) => {
    try {
      await prisma.issue.delete({
        where: { id: req.issueAccess!.issueId },
      });

      return res.status(200).json({
        message: "Issue deleted successfully.",
      });
    } catch (error) {
      console.error("Delete issue error:", error);
      return res.status(500).json({
        message: "Failed to delete issue.",
      });
    }
  }
);

// Add a comment

router.post(
  "/:id/comments",
  authenticateToken,
  requireIssueRole("OWNER", "ADMIN", "MEMBER"),
  async (req: AuthRequest, res) => {
    try {
      const access = req.issueAccess!;
      const { content } = (req.body ?? {});

      if (typeof content !== "string" || !content.trim()) {
        return res.status(400).json({
          message: "Comment content is required.",
        });
      }

      // Create comment
      const comment = await prisma.comment.create({
        data: {
          content: content.trim(),
          issueId: access.issueId,
          authorId: req.userId!,
        },
      });

      // Get unique recipients: issue creator and assignee
      const recipients = [
        ...new Set(
          [access.creatorId, access.assigneeId].filter(
            (id): id is string =>
              Boolean(id) && id !== req.userId
          )
        ),
      ];

      // Create notifications
      if (recipients.length > 0) {
        await prisma.notification.createMany({
          data: recipients.map((userId) => ({
            userId,
            projectId: access.projectId,
            issueId: access.issueId,
            type: "COMMENT_ADDED",
            message: `New comment added to issue: ${access.title}`,
          })),
        });
      }

      return res.status(201).json({
        message: "Comment added successfully.",
        comment,
      });
    } catch (error) {
      console.error("Add comment error:", error);
      return res.status(500).json({
        message: "Failed to add comment.",
      });
    }
  }
);


// Get comments
router.get(
  "/:id/comments",
  authenticateToken,
  requireIssueRole("OWNER", "ADMIN", "MEMBER"),
  async (req: AuthRequest, res) => {
    try {
      const comments = await prisma.comment.findMany({
        where: { issueId: req.issueAccess!.issueId },
        orderBy: { createdAt: "asc" },
        include: {
          author: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
      });

      return res.status(200).json({ comments });
    } catch (error) {
      console.error("Get comments error:", error);
      return res.status(500).json({
        message: "Failed to fetch comments.",
      });
    }
  }
);

// Update an issue
router.patch(
  "/:id",
  authenticateToken,
  requireIssueRole("OWNER", "ADMIN", "MEMBER"),
  async (req: AuthRequest, res) => {
    try {
      const access = req.issueAccess!;
      const { title, description, status, priority, assigneeId } = (req.body ?? {});

      if (!canUpdateIssue(access.role, req.userId!, access)) {
        return res.status(403).json({
          message: "You do not have permission to update this issue.",
        });
      }
      

      const data: {
        title?: string;
        description?: string;
        status?: "OPEN" | "IN_PROGRESS" | "RESOLVED" | "CLOSED";
        priority?: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
        assignee?: { connect: { id: string } } | { disconnect: true };
      } = {};

      if (title !== undefined) {
        if (typeof title !== "string" || !title.trim()) {
          return res.status(400).json({ message: "Invalid title." });
        }
        data.title = title.trim();
      }

      if (description !== undefined) {
        if (typeof description !== "string" || !description.trim()) {
          return res.status(400).json({ message: "Invalid description." });
        }
        data.description = description.trim();
      }

      if (status !== undefined) {
        const validStatuses = ["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"];
        if (!validStatuses.includes(status)) {
          return res.status(400).json({ message: "Invalid status." });
        }
        data.status = status;
      }

      if (priority !== undefined) {
        const validPriorities = ["LOW", "MEDIUM", "HIGH", "URGENT"];
        if (!validPriorities.includes(priority)) {
          return res.status(400).json({ message: "Invalid priority." });
        }
        data.priority = priority;
      }

      if (assigneeId !== undefined) {
        if (assigneeId !== null && typeof assigneeId !== "string") {
          return res.status(400).json({ message: "Invalid assigneeId." });
        }

        if (typeof assigneeId === "string") {
          const validAssignee = await isValidProjectAssignee(
            access.projectId,
            access.ownerId,
            assigneeId
          );

          if (!validAssignee) {
            return res.status(400).json({
              message: "Assignee must be a member of this project.",
            });
          }
        }

        data.assignee =
          assigneeId === null
            ? { disconnect: true }
            : { connect: { id: assigneeId } };
      }

      const updatedIssue = await prisma.issue.update({
        where: { id: access.issueId },
        data,
      });
      // Notify issue creator and assignee when status changes
    if (status !== undefined && status !== access.status) {
  const recipients = [
    ...new Set(
      [access.creatorId, access.assigneeId].filter(
        (id): id is string => Boolean(id) && id !== req.userId
      )
    ),
  ];

  if (recipients.length > 0) {
    await prisma.notification.createMany({
      data: recipients.map((userId) => ({
        userId,
        projectId: access.projectId,
        issueId: updatedIssue.id,
        type: "STATUS_CHANGED",
        message: `Issue "${updatedIssue.title}" status changed to ${status}.`,
      })),
    });
  }
}
      

      
      // Notify the newly assigned user
if (
  typeof assigneeId === "string" &&
  assigneeId !== access.assigneeId &&
  assigneeId !== req.userId
) {
  await prisma.notification.create({
    data: {
      userId: assigneeId,
      projectId: access.projectId,
      issueId: updatedIssue.id,
      type: "ISSUE_ASSIGNED",
      message: `You have been assigned an issue: ${updatedIssue.title}`,
    },
  });
}

      return res.status(200).json({
        message: "Issue updated successfully.",
        issue: updatedIssue,
      });
    } catch (error) {
      console.error("Update issue error:", error);
      return res.status(500).json({
        message: "Failed to update issue.",
      });
    }
  }
);


export default router;
