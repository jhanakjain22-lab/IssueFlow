import assert from "node:assert/strict";
import test from "node:test";
import {
  canChangeProjectMemberRole,
  canDeleteIssue,
  canDeleteProject,
  canManageProjectMembers,
  canUpdateIssue,
  canUpdateProject,
  hasRequiredProjectRole,
  isAssignableProjectRole,
  isProjectRole,
} from "../src/lib/permissions";

test("isProjectRole accepts only the Prisma enum values", () => {
  assert.equal(isProjectRole("OWNER"), true);
  assert.equal(isProjectRole("ADMIN"), true);
  assert.equal(isProjectRole("MEMBER"), true);
  assert.equal(isProjectRole("owner"), false);
  assert.equal(isProjectRole("SUPER_ADMIN"), false);
  assert.equal(isProjectRole(undefined), false);
  assert.equal(isProjectRole(null), false);
});

test("isAssignableProjectRole rejects OWNER", () => {
  assert.equal(isAssignableProjectRole("ADMIN"), true);
  assert.equal(isAssignableProjectRole("MEMBER"), true);
  assert.equal(isAssignableProjectRole("OWNER"), false);
  assert.equal(isAssignableProjectRole("admin"), false);
  assert.equal(isAssignableProjectRole(1), false);
});

test("OWNER is allowed on every project route", () => {
  assert.equal(hasRequiredProjectRole("OWNER", []), true);
  assert.equal(hasRequiredProjectRole("OWNER", ["ADMIN"]), true);
  assert.equal(hasRequiredProjectRole("OWNER", ["MEMBER"]), true);
  assert.equal(hasRequiredProjectRole("OWNER", ["OWNER"]), true);
});

test("ADMIN and MEMBER only receive explicitly allowed roles", () => {
  assert.equal(hasRequiredProjectRole("ADMIN", ["ADMIN"]), true);
  assert.equal(hasRequiredProjectRole("ADMIN", ["MEMBER"]), false);
  assert.equal(hasRequiredProjectRole("MEMBER", ["MEMBER"]), true);
  assert.equal(hasRequiredProjectRole("MEMBER", ["ADMIN"]), false);
});

test("project management permissions follow the matrix", () => {
  assert.equal(canManageProjectMembers("OWNER"), true);
  assert.equal(canManageProjectMembers("ADMIN"), true);
  assert.equal(canManageProjectMembers("MEMBER"), false);

  assert.equal(canChangeProjectMemberRole("OWNER"), true);
  assert.equal(canChangeProjectMemberRole("ADMIN"), false);
  assert.equal(canChangeProjectMemberRole("MEMBER"), false);

  assert.equal(canUpdateProject("OWNER"), true);
  assert.equal(canUpdateProject("ADMIN"), false);
  assert.equal(canUpdateProject("MEMBER"), false);

  assert.equal(canDeleteProject("OWNER"), true);
  assert.equal(canDeleteProject("ADMIN"), false);
  assert.equal(canDeleteProject("MEMBER"), false);
});

test("OWNER and ADMIN can update any issue", () => {
  const unrelatedIssue = { creatorId: "creator", assigneeId: "assignee" };

  assert.equal(canUpdateIssue("OWNER", "someone-else", unrelatedIssue), true);
  assert.equal(canUpdateIssue("ADMIN", "someone-else", unrelatedIssue), true);
});

test("MEMBER can only update issues they created or are assigned to", () => {
  const issue = { creatorId: "creator", assigneeId: "assignee" };

  assert.equal(canUpdateIssue("MEMBER", "creator", issue), true);
  assert.equal(canUpdateIssue("MEMBER", "assignee", issue), true);
  assert.equal(canUpdateIssue("MEMBER", "unrelated", issue), false);
});

test("MEMBER cannot update an unassigned issue they did not create", () => {
  const issue = { creatorId: "creator", assigneeId: null };

  assert.equal(canUpdateIssue("MEMBER", "unrelated", issue), false);
});

test("only OWNER and ADMIN can delete issues", () => {
  assert.equal(canDeleteIssue("OWNER"), true);
  assert.equal(canDeleteIssue("ADMIN"), true);
  assert.equal(canDeleteIssue("MEMBER"), false);
});
