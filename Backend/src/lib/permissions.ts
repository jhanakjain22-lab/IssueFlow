import type { ProjectRole } from "../generated/prisma/enums";

export const PROJECT_ROLES: readonly ProjectRole[] = [
  "OWNER",
  "ADMIN",
  "MEMBER",
];

export const ASSIGNABLE_PROJECT_ROLES: readonly ProjectRole[] = [
  "ADMIN",
  "MEMBER",
];

export function isProjectRole(value: unknown): value is ProjectRole {
  return (
    typeof value === "string" &&
    PROJECT_ROLES.includes(value as ProjectRole)
  );
}

export function isAssignableProjectRole(
  value: unknown
): value is "ADMIN" | "MEMBER" {
  return value === "ADMIN" || value === "MEMBER";
}

/**
 * The project owner always has every project permission, even when a route
 * only lists ADMIN or MEMBER in its allowed roles.
 */
export function hasRequiredProjectRole(
  role: ProjectRole,
  allowedRoles: readonly ProjectRole[]
): boolean {
  return role === "OWNER" || allowedRoles.includes(role);
}

export function canManageProjectMembers(role: ProjectRole): boolean {
  return role === "OWNER" || role === "ADMIN";
}

export function canChangeProjectMemberRole(role: ProjectRole): boolean {
  return role === "OWNER";
}

export function canUpdateProject(role: ProjectRole): boolean {
  return role === "OWNER";
}

export function canDeleteProject(role: ProjectRole): boolean {
  return role === "OWNER";
}

export interface IssuePermissionTarget {
  creatorId: string;
  assigneeId: string | null;
}

/**
 * OWNER and ADMIN can update any issue in the project. MEMBER can only update
 * issues they created or are assigned to.
 */
export function canUpdateIssue(
  role: ProjectRole,
  userId: string,
  issue: IssuePermissionTarget
): boolean {
  if (role === "OWNER" || role === "ADMIN") {
    return true;
  }

  return issue.creatorId === userId || issue.assigneeId === userId;
}

export function canDeleteIssue(role: ProjectRole): boolean {
  return role === "OWNER" || role === "ADMIN";
}
