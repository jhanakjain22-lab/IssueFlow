import type { NextFunction, Response } from "express";
import prisma from "../lib/prisma";
import type { ProjectRole } from "../generated/prisma/enums";
import { hasRequiredProjectRole } from "../lib/permissions";
import type { AuthRequest, IssueAccess, ProjectAccess } from "./auth";

type RequestSource = "params" | "body" | "query";

function readIdentifier(
  req: AuthRequest,
  source: RequestSource,
  field: string
): string | null {
  const raw =
    source === "params"
      ? req.params[field]
      : source === "body"
        ? req.body?.[field]
        : req.query[field];

  return typeof raw === "string" && raw.trim() ? raw.trim() : null;
}

function denyUnauthenticated(res: Response) {
  return res.status(401).json({
    message: "Authentication required.",
  });
}

function denyMissingAccess(res: Response, resource: "Project" | "Issue") {
  return res.status(404).json({
    message: `${resource} not found or access denied.`,
  });
}

function denyInsufficientRole(res: Response) {
  return res.status(403).json({
    message: "You do not have permission to perform this action.",
  });
}

/**
 * Resolves a user's effective role for a project. The project owner is always
 * treated as OWNER, even if the owner's membership row is missing or stale.
 */
export async function resolveProjectAccess(
  userId: string,
  projectId: string
): Promise<ProjectAccess | null> {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: {
      id: true,
      ownerId: true,
      members: {
        where: { userId },
        select: { role: true },
        take: 1,
      },
    },
  });

  if (!project) {
    return null;
  }

  if (project.ownerId === userId) {
    return {
      projectId: project.id,
      ownerId: project.ownerId,
      role: "OWNER",
    };
  }

  const membership = project.members[0];

  if (!membership) {
    return null;
  }

  return {
    projectId: project.id,
    ownerId: project.ownerId,
    role: membership.role,
  };
}

/**
 * Resolves a user's effective role for the project that owns an issue.
 */
export async function resolveIssueAccess(
  userId: string,
  issueId: string
): Promise<IssueAccess | null> {
  const issue = await prisma.issue.findUnique({
    where: { id: issueId },
    select: {
      id: true,
      title: true,
      projectId: true,
      creatorId: true,
      assigneeId: true,
      status: true,
      project: {
        select: {
          ownerId: true,
          members: {
            where: { userId },
            select: { role: true },
            take: 1,
          },
        },
      },
    },
  });

  if (!issue) {
    return null;
  }

  const base = {
    issueId: issue.id,
    title: issue.title,
    projectId: issue.projectId,
    ownerId: issue.project.ownerId,
    creatorId: issue.creatorId,
    assigneeId: issue.assigneeId,
    status: issue.status,
  };

  if (issue.project.ownerId === userId) {
    return {
      ...base,
      role: "OWNER",
    };
  }

  const membership = issue.project.members[0];

  if (!membership) {
    return null;
  }

  return {
    ...base,
    role: membership.role,
  };
}

function requireProjectRoleFromSource(
  source: RequestSource,
  field: string,
  allowedRoles: ProjectRole[]
) {
  return async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      if (!req.userId) {
        return denyUnauthenticated(res);
      }

      const projectId = readIdentifier(req, source, field);

      if (!projectId) {
        return res.status(400).json({
          message: "Project id is required.",
        });
      }

      const access = await resolveProjectAccess(req.userId, projectId);

      if (!access) {
        return denyMissingAccess(res, "Project");
      }

      if (!hasRequiredProjectRole(access.role, allowedRoles)) {
        return denyInsufficientRole(res);
      }

      req.projectAccess = access;
      return next();
    } catch (error) {
      console.error("Project role check error:", error);
      return res.status(500).json({ message: "Internal server error." });
    }
  };
}

export function requireProjectRole(...allowedRoles: ProjectRole[]) {
  return requireProjectRoleFromSource("params", "id", allowedRoles);
}

/**
 * Guard for routes whose project ID is in the request body.
 */
export function requireBodyProjectRole(
  field: string,
  ...allowedRoles: ProjectRole[]
) {
  return requireProjectRoleFromSource("body", field, allowedRoles);
}

/**
 * Guard for routes whose project ID is in the query string.
 */
export function requireQueryProjectRole(
  field: string,
  ...allowedRoles: ProjectRole[]
) {
  return requireProjectRoleFromSource("query", field, allowedRoles);
}

/**
 * Guard for issue routes. The issue ID is read from req.params.id, then the
 * owning project is resolved to determine the requester's effective role.
 */
export function requireIssueRole(...allowedRoles: ProjectRole[]) {
  return async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      if (!req.userId) {
        return denyUnauthenticated(res);
      }

      const issueId = readIdentifier(req, "params", "id");

      if (!issueId) {
        return res.status(400).json({
          message: "Issue id is required.",
        });
      }

      const access = await resolveIssueAccess(req.userId, issueId);

      if (!access) {
        return denyMissingAccess(res, "Issue");
      }

      if (!hasRequiredProjectRole(access.role, allowedRoles)) {
        return denyInsufficientRole(res);
      }

      req.issueAccess = access;
      req.projectAccess = {
        projectId: access.projectId,
        ownerId: access.ownerId,
        role: access.role,
      };

      return next();
    } catch (error) {
      console.error("Issue role check error:", error);
      return res.status(500).json({ message: "Internal server error." });
    }
  };
}
