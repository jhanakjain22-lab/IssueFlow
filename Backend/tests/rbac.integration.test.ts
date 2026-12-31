import assert from "node:assert/strict";
import type { Server } from "node:http";
import test, { after, before } from "node:test";
import app from "../src/app";
import prisma from "../src/lib/prisma";

const runId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const password = "RbacTest123!";

const users = {
  owner: { name: "RBAC Owner", email: `rbac-owner-${runId}@example.com` },
  admin: { name: "RBAC Admin", email: `rbac-admin-${runId}@example.com` },
  member: { name: "RBAC Member", email: `rbac-member-${runId}@example.com` },
  candidate: {
    name: "RBAC Candidate",
    email: `rbac-candidate-${runId}@example.com`,
  },
  removable: {
    name: "RBAC Removable",
    email: `rbac-removable-${runId}@example.com`,
  },
  outsider: {
    name: "RBAC Outsider",
    email: `rbac-outsider-${runId}@example.com`,
  },
} as const;

type UserKey = keyof typeof users;

const userIds: Partial<Record<UserKey, string>> = {};
const tokens: Partial<Record<UserKey, string>> = {};

let server: Server | undefined;
let baseUrl = "";
let projectId = "";
let memberIssueId = "";
let assignedIssueId = "";

type ApiOptions = {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  token?: string;
  body?: unknown;
};

async function apiRequest(path: string, options: ApiOptions = {}) {
  const headers: Record<string, string> = {};

  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  const response = await fetch(`${baseUrl}${path}`, {
    method: options.method ?? "GET",
    headers,
    body:
      options.body === undefined ? undefined : JSON.stringify(options.body),
  });

  const text = await response.text();
  let body: any = null;

  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      body = text;
    }
  }

  return { status: response.status, body };
}

function tokenFor(key: UserKey): string {
  const token = tokens[key];

  if (!token) {
    throw new Error(`Missing token for ${key}.`);
  }

  return token;
}

function userIdFor(key: UserKey): string {
  const userId = userIds[key];

  if (!userId) {
    throw new Error(`Missing user ID for ${key}.`);
  }

  return userId;
}

async function registerAndLogin(user: { name: string; email: string }) {
  const register = await apiRequest("/api/auth/register", {
    method: "POST",
    body: {
      name: user.name,
      email: user.email,
      password,
    },
  });

  assert.equal(
    register.status,
    201,
    `Registration failed: ${JSON.stringify(register.body)}`
  );

  const userId = register.body?.user?.id;
  assert.equal(typeof userId, "string", "Registration did not return a user ID.");

  const login = await apiRequest("/api/auth/login", {
    method: "POST",
    body: {
      email: user.email,
      password,
    },
  });

  assert.equal(
    login.status,
    200,
    `Login failed: ${JSON.stringify(login.body)}`
  );

  const token = login.body?.token;
  assert.equal(typeof token, "string", "Login did not return a token.");

  return { userId, token };
}

before(async () => {
  const testServer = app.listen(0);
  server = testServer;

  await new Promise<void>((resolve, reject) => {
    testServer.once("listening", resolve);
    testServer.once("error", reject);
  });

  const address = testServer.address();

  if (!address || typeof address === "string") {
    throw new Error("Could not determine the test server address.");
  }

  baseUrl = `http://127.0.0.1:${address.port}`;

  for (const key of Object.keys(users) as UserKey[]) {
    const { userId, token } = await registerAndLogin(users[key]);
    userIds[key] = userId;
    tokens[key] = token;
  }

  const createProject = await apiRequest("/api/projects", {
    method: "POST",
    token: tokenFor("owner"),
    body: {
      name: `RBAC Test ${runId}`,
      description: "Disposable integration-test project.",
    },
  });

  assert.equal(
    createProject.status,
    201,
    `Project creation failed: ${JSON.stringify(createProject.body)}`
  );

  projectId = createProject.body.project.id;
  assert.equal(typeof projectId, "string");

  for (const key of ["admin", "member"] as const) {
    const addMember = await apiRequest(`/api/projects/${projectId}/members`, {
      method: "POST",
      token: tokenFor("owner"),
      body: {
        email: users[key].email,
      },
    });

    assert.equal(
      addMember.status,
      201,
      `Adding ${key} failed: ${JSON.stringify(addMember.body)}`
    );
  }

  const promoteSetupAdmin = await apiRequest(
    `/api/projects/${projectId}/members/${userIdFor("admin")}/role`,
    {
      method: "PATCH",
      token: tokenFor("owner"),
      body: { role: "ADMIN" },
    }
  );

  assert.equal(
    promoteSetupAdmin.status,
    200,
    `Promoting setup admin failed: ${JSON.stringify(promoteSetupAdmin.body)}`
  );
  assert.equal(promoteSetupAdmin.body.member.role, "ADMIN");
});

test("ADMIN cannot change member roles", async () => {
  const response = await apiRequest(
    `/api/projects/${projectId}/members/${userIdFor("member")}/role`,
    {
      method: "PATCH",
      token: tokenFor("admin"),
      body: { role: "ADMIN" },
    }
  );

  assert.equal(response.status, 403);
  assert.equal(
    response.body.message,
    "You do not have permission to perform this action."
  );
});

test("MEMBER cannot change member roles", async () => {
  const response = await apiRequest(
    `/api/projects/${projectId}/members/${userIdFor("admin")}/role`,
    {
      method: "PATCH",
      token: tokenFor("member"),
      body: { role: "ADMIN" },
    }
  );

  assert.equal(response.status, 403);
  assert.equal(
    response.body.message,
    "You do not have permission to perform this action."
  );
});

test("MEMBER cannot add members", async () => {
  const response = await apiRequest(`/api/projects/${projectId}/members`, {
    method: "POST",
    token: tokenFor("member"),
    body: { email: users.candidate.email },
  });

  assert.equal(response.status, 403);
  assert.equal(
    response.body.message,
    "You do not have permission to perform this action."
  );
});

test("MEMBER cannot remove members", async () => {
  const response = await apiRequest(
    `/api/projects/${projectId}/members/${userIdFor("admin")}`,
    {
      method: "DELETE",
      token: tokenFor("member"),
    }
  );

  assert.equal(response.status, 403);
  assert.equal(
    response.body.message,
    "You do not have permission to perform this action."
  );
});

test("ADMIN cannot delete the project", async () => {
  const response = await apiRequest(`/api/projects/${projectId}`, {
    method: "DELETE",
    token: tokenFor("admin"),
  });

  assert.equal(response.status, 403);
  assert.equal(
    response.body.message,
    "You do not have permission to perform this action."
  );
});

test("ADMIN cannot update the project", async () => {
  const response = await apiRequest(`/api/projects/${projectId}`, {
    method: "PATCH",
    token: tokenFor("admin"),
    body: { name: "Should not be applied" },
  });

  assert.equal(response.status, 403);
  assert.equal(
    response.body.message,
    "You do not have permission to perform this action."
  );
});

test("ADMIN can add members", async () => {
  const response = await apiRequest(`/api/projects/${projectId}/members`, {
    method: "POST",
    token: tokenFor("admin"),
    body: { email: users.candidate.email },
  });

  assert.equal(response.status, 201);
  assert.equal(response.body.member.role, "MEMBER");
  assert.equal(response.body.member.user.email, users.candidate.email);
});

test("ADMIN can remove non-owner members", async () => {
  const add = await apiRequest(`/api/projects/${projectId}/members`, {
    method: "POST",
    token: tokenFor("admin"),
    body: { email: users.removable.email },
  });

  assert.equal(add.status, 201);
  assert.equal(add.body.member.role, "MEMBER");

  const remove = await apiRequest(
    `/api/projects/${projectId}/members/${userIdFor("removable")}`,
    {
      method: "DELETE",
      token: tokenFor("admin"),
    }
  );

  assert.equal(remove.status, 200);
  assert.equal(remove.body.message, "Member removed successfully.");
});

test("OWNER promotes MEMBER to ADMIN", async () => {
  const response = await apiRequest(
    `/api/projects/${projectId}/members/${userIdFor("member")}/role`,
    {
      method: "PATCH",
      token: tokenFor("owner"),
      body: { role: "ADMIN" },
    }
  );

  assert.equal(response.status, 200);
  assert.equal(response.body.member.role, "ADMIN");
});

test("OWNER demotes ADMIN to MEMBER", async () => {
  const response = await apiRequest(
    `/api/projects/${projectId}/members/${userIdFor("admin")}/role`,
    {
      method: "PATCH",
      token: tokenFor("owner"),
      body: { role: "MEMBER" },
    }
  );

  assert.equal(response.status, 200);
  assert.equal(response.body.member.role, "MEMBER");
});

test("OWNER, ADMIN, and MEMBER can view project data", async () => {
  for (const key of ["owner", "admin", "member"] as const) {
    const project = await apiRequest(`/api/projects/${projectId}`, {
      token: tokenFor(key),
    });
    assert.equal(project.status, 200);

    const members = await apiRequest(`/api/projects/${projectId}/members`, {
      token: tokenFor(key),
    });
    assert.equal(members.status, 200);
  }
});

test("non-members cannot access project data", async () => {
  const project = await apiRequest(`/api/projects/${projectId}`, {
    token: tokenFor("outsider"),
  });
  assert.equal(project.status, 404);

  const members = await apiRequest(`/api/projects/${projectId}/members`, {
    token: tokenFor("outsider"),
  });
  assert.equal(members.status, 404);

  const issues = await apiRequest(`/api/issues?projectId=${projectId}`, {
    token: tokenFor("outsider"),
  });
  assert.equal(issues.status, 404);

  const createIssue = await apiRequest("/api/issues", {
    method: "POST",
    token: tokenFor("outsider"),
    body: {
      title: "Blocked issue",
      description: "Should not be created.",
      projectId,
    },
  });
  assert.equal(createIssue.status, 404);

  const changeRole = await apiRequest(
    `/api/projects/${projectId}/members/${userIdFor("member")}/role`,
    {
      method: "PATCH",
      token: tokenFor("outsider"),
      body: { role: "MEMBER" },
    }
  );
  assert.equal(changeRole.status, 404);

  const removeMember = await apiRequest(
    `/api/projects/${projectId}/members/${userIdFor("candidate")}`,
    {
      method: "DELETE",
      token: tokenFor("outsider"),
    }
  );
  assert.equal(removeMember.status, 404);
});

test("OWNER cannot be removed", async () => {
  const byOwner = await apiRequest(
    `/api/projects/${projectId}/members/${userIdFor("owner")}`,
    {
      method: "DELETE",
      token: tokenFor("owner"),
    }
  );

  assert.equal(byOwner.status, 400);
  assert.equal(byOwner.body.message, "Project owner cannot be removed.");

  const byAdmin = await apiRequest(
    `/api/projects/${projectId}/members/${userIdFor("owner")}`,
    {
      method: "DELETE",
      token: tokenFor("member"),
    }
  );

  assert.equal(byAdmin.status, 400);
  assert.equal(byAdmin.body.message, "Project owner cannot be removed.");
});

test("role changes validate input and protect the owner", async () => {
  const ownerRole = await apiRequest(
    `/api/projects/${projectId}/members/${userIdFor("candidate")}/role`,
    {
      method: "PATCH",
      token: tokenFor("owner"),
      body: { role: "OWNER" },
    }
  );

  assert.equal(ownerRole.status, 400);
  assert.equal(ownerRole.body.message, "The OWNER role cannot be assigned.");

  const invalidRole = await apiRequest(
    `/api/projects/${projectId}/members/${userIdFor("candidate")}/role`,
    {
      method: "PATCH",
      token: tokenFor("owner"),
      body: { role: "SUPER_ADMIN" },
    }
  );

  assert.equal(invalidRole.status, 400);
  assert.equal(
    invalidRole.body.message,
    "Invalid role. Allowed values are ADMIN and MEMBER."
  );

  const ownerChange = await apiRequest(
    `/api/projects/${projectId}/members/${userIdFor("owner")}/role`,
    {
      method: "PATCH",
      token: tokenFor("owner"),
      body: { role: "MEMBER" },
    }
  );

  assert.equal(ownerChange.status, 400);
  assert.equal(
    ownerChange.body.message,
    "Project owner's role cannot be changed."
  );

  const missingMember = await apiRequest(
    `/api/projects/${projectId}/members/nonexistent-user-id/role`,
    {
      method: "PATCH",
      token: tokenFor("owner"),
      body: { role: "MEMBER" },
    }
  );

  assert.equal(missingMember.status, 404);
  assert.equal(missingMember.body.message, "Project member not found.");
});

test("MEMBER can create an issue", async () => {
  const response = await apiRequest("/api/issues", {
    method: "POST",
    token: tokenFor("admin"),
    body: {
      title: "Member-created issue",
      description: "Created by a project member.",
      projectId,
      priority: "HIGH",
    },
  });

  assert.equal(response.status, 201);
  assert.equal(response.body.issue.creatorId, userIdFor("admin"));
  memberIssueId = response.body.issue.id;
});

test("MEMBER can update their own issue", async () => {
  const response = await apiRequest(`/api/issues/${memberIssueId}`, {
    method: "PATCH",
    token: tokenFor("admin"),
    body: { status: "IN_PROGRESS" },
  });

  assert.equal(response.status, 200);
  assert.equal(response.body.issue.status, "IN_PROGRESS");
});

test("MEMBER cannot update another member's issue", async () => {
  const response = await apiRequest(`/api/issues/${memberIssueId}`, {
    method: "PATCH",
    token: tokenFor("candidate"),
    body: { title: "Hijacked title" },
  });

  assert.equal(response.status, 403);
  assert.equal(
    response.body.message,
    "You do not have permission to update this issue."
  );
});

test("MEMBER cannot delete issues", async () => {
  const response = await apiRequest(`/api/issues/${memberIssueId}`, {
    method: "DELETE",
    token: tokenFor("admin"),
  });

  assert.equal(response.status, 403);
});

test("ADMIN can update any issue", async () => {
  const response = await apiRequest(`/api/issues/${memberIssueId}`, {
    method: "PATCH",
    token: tokenFor("member"),
    body: { priority: "URGENT" },
  });

  assert.equal(response.status, 200);
  assert.equal(response.body.issue.priority, "URGENT");
});

test("ADMIN can delete issues", async () => {
  const response = await apiRequest(`/api/issues/${memberIssueId}`, {
    method: "DELETE",
    token: tokenFor("member"),
  });

  assert.equal(response.status, 200);
});

test("assignees must belong to the project", async () => {
  const invalid = await apiRequest("/api/issues", {
    method: "POST",
    token: tokenFor("admin"),
    body: {
      title: "Invalid assignee issue",
      description: "This should be rejected.",
      projectId,
      assigneeId: userIdFor("outsider"),
    },
  });

  assert.equal(invalid.status, 400);
  assert.equal(
    invalid.body.message,
    "Assignee must be a member of this project."
  );

  const valid = await apiRequest("/api/issues", {
    method: "POST",
    token: tokenFor("admin"),
    body: {
      title: "Assigned issue",
      description: "This should be created.",
      projectId,
      assigneeId: userIdFor("candidate"),
    },
  });

  assert.equal(valid.status, 201);
  assignedIssueId = valid.body.issue.id;
});

test("MEMBER can update an issue assigned to them", async () => {
  const response = await apiRequest(`/api/issues/${assignedIssueId}`, {
    method: "PATCH",
    token: tokenFor("candidate"),
    body: { status: "CLOSED" },
  });

  assert.equal(response.status, 200);
  assert.equal(response.body.issue.status, "CLOSED");
});

test("MEMBER can comment on project issues", async () => {
  const response = await apiRequest(
    `/api/issues/${assignedIssueId}/comments`,
    {
      method: "POST",
      token: tokenFor("candidate"),
      body: { content: "Working on this." },
    }
  );

  assert.equal(response.status, 201);
});

test("non-members cannot access issue data or comments", async () => {
  const issue = await apiRequest(`/api/issues/${assignedIssueId}`, {
    token: tokenFor("outsider"),
  });
  assert.equal(issue.status, 404);

  const addComment = await apiRequest(
    `/api/issues/${assignedIssueId}/comments`,
    {
      method: "POST",
      token: tokenFor("outsider"),
      body: { content: "Blocked comment." },
    }
  );
  assert.equal(addComment.status, 404);

  const comments = await apiRequest(
    `/api/issues/${assignedIssueId}/comments`,
    {
      token: tokenFor("outsider"),
    }
  );
  assert.equal(comments.status, 404);
});

test("non-members cannot delete issues", async () => {
  const response = await apiRequest(`/api/issues/${assignedIssueId}`, {
    method: "DELETE",
    token: tokenFor("outsider"),
  });

  assert.equal(response.status, 404);
});

test("OWNER can list project issues", async () => {
  const response = await apiRequest(`/api/issues?projectId=${projectId}`, {
    token: tokenFor("owner"),
  });

  assert.equal(response.status, 200);
  assert.ok(Array.isArray(response.body.issues));
});

test("OWNER can update the project", async () => {
  const updatedName = `RBAC Test ${runId} Updated`;
  const response = await apiRequest(`/api/projects/${projectId}`, {
    method: "PATCH",
    token: tokenFor("owner"),
    body: { name: updatedName },
  });

  assert.equal(response.status, 200);
  assert.equal(response.body.project.name, updatedName);
});

test("OWNER can delete the project", async () => {
  const response = await apiRequest(`/api/projects/${projectId}`, {
    method: "DELETE",
    token: tokenFor("owner"),
  });

  assert.equal(response.status, 200);
  assert.equal(response.body.message, "Project deleted successfully.");

  const project = await apiRequest(`/api/projects/${projectId}`, {
    token: tokenFor("owner"),
  });
  assert.equal(project.status, 404);
});

after(async () => {
  try {
    if (projectId) {
      await prisma.project.deleteMany({
        where: { id: projectId },
      });
    }

    const ids = Object.values(userIds).filter(
      (id): id is string => typeof id === "string"
    );

    if (ids.length > 0) {
      await prisma.user.deleteMany({
        where: { id: { in: ids } },
      });
    }
  } finally {
    try {
      if (server) {
        const activeServer = server;
        await new Promise<void>((resolve, reject) => {
          activeServer.close((error) => {
            if (error) {
              reject(error);
              return;
            }

            resolve();
          });
        });
      }
    } finally {
      await prisma.$disconnect();
    }
  }
});
