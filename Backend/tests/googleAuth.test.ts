import assert from "node:assert/strict";
import type { Server } from "node:http";
import { after, before, test, type TestContext } from "node:test";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { OAuth2Client } from "google-auth-library";
import app from "../src/app";
import prisma from "../src/lib/prisma";

const EXPECTED_CLIENT_ID = "test-google-client-id.apps.googleusercontent.com";
const EXPECTED_CLIENT_SECRET = "test-google-client-secret-not-a-real-secret";
const EXPECTED_REDIRECT_URI =
  "http://localhost:5001/api/auth/google/callback";
const EXPECTED_FRONTEND_URL = "http://localhost:5173";
const TEST_JWT_SECRET =
  "test-only-jwt-secret-for-google-oauth-suite-0123456789abcdef";

const originalEnv = {
  JWT_SECRET: process.env.JWT_SECRET,
  GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
  GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET,
  GOOGLE_REDIRECT_URI: process.env.GOOGLE_REDIRECT_URI,
  FRONTEND_URL: process.env.FRONTEND_URL,
};

let server: Server | undefined;
let baseUrl = "";

before(async () => {
  process.env.JWT_SECRET = TEST_JWT_SECRET;
  process.env.GOOGLE_CLIENT_ID = EXPECTED_CLIENT_ID;
  process.env.GOOGLE_CLIENT_SECRET = EXPECTED_CLIENT_SECRET;
  process.env.GOOGLE_REDIRECT_URI = EXPECTED_REDIRECT_URI;
  process.env.FRONTEND_URL = EXPECTED_FRONTEND_URL;

  server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve, reject) => {
    server!.once("listening", () => resolve());
    server!.once("error", reject);
  });

  const address = server.address();
  if (!address || typeof address === "string") {
    throw new Error("Test server did not bind to a TCP port.");
  }
  baseUrl = `http://127.0.0.1:${address.port}`;
});

after(async () => {
  if (server) {
    await new Promise<void>((resolve) => server!.close(() => resolve()));
  }
  await prisma.$disconnect();

  for (const [key, value] of Object.entries(originalEnv)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

type FakeUser = {
  id: string;
  name: string | null;
  phone: string | null;
  email: string | null;
  passwordHash: string | null;
  googleId: string | null;
  avatarUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
};

function projectFields<T extends Record<string, any>>(
  record: T,
  select?: Record<string, boolean>
): any {
  if (!select) return { ...record };
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(select)) {
    if (select[key]) out[key] = record[key];
  }
  return out;
}

function makeP2002(): Error {
  const error = new Error("Unique constraint failed") as Error & {
    code?: string;
  };
  error.name = "PrismaClientKnownRequestError";
  error.code = "P2002";
  return error;
}

function replaceDelegate(
  t: TestContext,
  key: "user" | "project",
  methods: Record<string, (...args: any[]) => Promise<any>>
) {
  const prismaRecord = prisma as unknown as Record<string, unknown>;
  const original = prismaRecord[key];
  prismaRecord[key] = methods;
  t.after(() => {
    prismaRecord[key] = original;
  });
}

function setupFakeDatabase(t: TestContext) {
  const users: FakeUser[] = [];
  let nextId = 1;
  let createCount = 0;
  let updateCount = 0;
  const fakeUserDelegate: Record<
    string,
    (...args: any[]) => Promise<any>
  > = {};

  fakeUserDelegate.findUnique = async (args: any) => {
    const where = args?.where ?? {};
    const found =
      users.find((u) => {
        if (typeof where.id === "string") return u.id === where.id;
        if (typeof where.email === "string") return u.email === where.email;
        if (typeof where.googleId === "string") {
          return u.googleId === where.googleId;
        }
        return false;
      }) ?? null;

    return found ? projectFields(found, args?.select) : null;
  };

  fakeUserDelegate.create = async (args: any) => {
    createCount += 1;
    const data = args?.data ?? {};

    if (
      data.email != null &&
      users.some((u) => u.email === data.email)
    ) {
      throw makeP2002();
    }
    if (
      data.googleId != null &&
      users.some((u) => u.googleId === data.googleId)
    ) {
      throw makeP2002();
    }

    const record: FakeUser = {
      id: data.id ?? `test-user-${nextId++}`,
      name: data.name ?? null,
      phone: data.phone ?? null,
      email: data.email ?? null,
      passwordHash: data.passwordHash ?? null,
      googleId: data.googleId ?? null,
      avatarUrl: data.avatarUrl ?? null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    users.push(record);
    return projectFields(record, args?.select);
  };

  fakeUserDelegate.update = async (args: any) => {
    updateCount += 1;
    const record = users.find((u) => u.id === args?.where?.id);
    if (!record) throw new Error("Record to update not found.");

    const data = args?.data ?? {};
    if (
      data.googleId != null &&
      users.some(
        (u) => u.id !== record.id && u.googleId === data.googleId
      )
    ) {
      throw makeP2002();
    }

    if ("name" in data) record.name = data.name;
    if ("email" in data) record.email = data.email;
    if ("passwordHash" in data) record.passwordHash = data.passwordHash;
    if ("googleId" in data) record.googleId = data.googleId;
    if ("avatarUrl" in data) record.avatarUrl = data.avatarUrl;
    record.updatedAt = new Date();

    return projectFields(record, args?.select);
  };

  replaceDelegate(t, "user", fakeUserDelegate);

  return {
    users,
    seedUser(input: {
      email: string;
      password?: string;
      passwordHash?: string | null;
      name?: string | null;
      googleId?: string | null;
      avatarUrl?: string | null;
    }): FakeUser {
      const record: FakeUser = {
        id: `seeded-user-${nextId++}`,
        name: input.name ?? null,
        phone: null,
        email: input.email.trim().toLowerCase(),
        passwordHash:
          input.passwordHash !== undefined
            ? input.passwordHash
            : input.password
              ? bcrypt.hashSync(input.password, 10)
              : null,
        googleId: input.googleId ?? null,
        avatarUrl: input.avatarUrl ?? null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      users.push(record);
      return record;
    },
    getCreateCount: () => createCount,
    getUpdateCount: () => updateCount,
  };
}

type TokenEntry = { claims: Record<string, unknown> };

function setupGoogleBoundaryMocks(
  t: TestContext,
  options: { simulateSignatureError?: boolean } = {}
) {
  const simulateSignatureError = Boolean(options.simulateSignatureError);
  const codeEntries = new Map<string, TokenEntry>();
  const rejectedCodes = new Set<string>();
  const idTokenClaims = new Map<string, Record<string, unknown>>();
  let lastTokenMeta:
    | {
        grantType: string | null;
        clientId: string | null;
        redirectUri: string | null;
        verifierLength: number;
        hasClientSecret: boolean;
      }
    | undefined;

  const originalFetch = globalThis.fetch;

  t.mock.method(
    globalThis,
    "fetch",
    async (input: RequestInfo | URL, init?: RequestInit) => {
      const url =
        typeof input === "string"
          ? input
          : input instanceof URL
            ? input.href
            : input.url;

      if (url === "https://oauth2.googleapis.com/token") {
        const params =
          init?.body instanceof URLSearchParams ? init.body : new URLSearchParams();
        lastTokenMeta = {
          grantType: params.get("grant_type"),
          clientId: params.get("client_id"),
          redirectUri: params.get("redirect_uri"),
          verifierLength: (params.get("code_verifier") ?? "").length,
          hasClientSecret: Boolean(params.get("client_secret")),
        };

        const code = params.get("code") ?? "";
        const entry = codeEntries.get(code);

        if (!entry || rejectedCodes.has(code)) {
          return new Response(JSON.stringify({ error: "invalid_grant" }), {
            status: 400,
            headers: { "Content-Type": "application/json" },
          });
        }

        const idToken = `mock-id-token-for-${code}-${idTokenClaims.size}`;
        idTokenClaims.set(idToken, entry.claims);
        return new Response(
          JSON.stringify({
            id_token: idToken,
            token_type: "Bearer",
            expires_in: 3600,
          }),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }
        );
      }

      return originalFetch(input, init);
    }
  );

  // Mock only Google's network/JWKS verification boundary; our real claim checks
  // in src/lib/googleAuth.ts still execute against the returned payload.
  t.mock.method(
    OAuth2Client.prototype,
    "verifyIdToken",
    async (options: { idToken: string; audience?: string | string[] }) => {
      if (simulateSignatureError) {
        throw new Error("Invalid ID token signature");
      }
      const claims = idTokenClaims.get(options.idToken);
      if (!claims) throw new Error("Invalid ID token signature");

      const expectedAudience = Array.isArray(options.audience)
        ? options.audience[0]
        : options.audience;

      if (claims.aud && claims.aud !== expectedAudience) {
        throw new Error("Wrong recipient, payload audience mismatch");
      }
      if (claims.exp && Number(claims.exp) * 1000 <= Date.now()) {
        throw new Error("Token expired");
      }

      return { getPayload: () => claims } as any;
    }
  );

  return {
    registerCode(code: string, claims: Record<string, unknown>) {
      codeEntries.set(code, { claims });
    },
    rejectCode(code: string) {
      rejectedCodes.add(code);
    },
    getLastTokenMeta: () => lastTokenMeta,
  };
}

type ApiResult = {
  status: number;
  location: string | null;
  setCookies: string[];
  body: any;
  rawText: string;
};

async function apiRequest(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    token?: string;
    cookie?: string;
  } = {}
): Promise<ApiResult> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  if (options.cookie) headers.Cookie = options.cookie;

  const response = await fetch(`${baseUrl}${path}`, {
    method: options.method ?? "GET",
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
    redirect: "manual",
  });

  const rawText = await response.text();
  let body: any = null;
  try {
    body = rawText ? JSON.parse(rawText) : null;
  } catch {
    body = null;
  }

  return {
    status: response.status,
    location: response.headers.get("location"),
    setCookies: response.headers.getSetCookie(),
    body,
    rawText,
  };
}

async function beginGoogleAuth(returnTo = "/") {
  const res = await apiRequest(
    `/api/auth/google?returnTo=${encodeURIComponent(returnTo)}`
  );
  assert.equal(res.status, 302);
  assert.ok(res.location);

  const authUrl = new URL(res.location);
  assert.equal(authUrl.origin, "https://accounts.google.com");
  assert.equal(authUrl.pathname, "/o/oauth2/v2/auth");
  assert.equal(authUrl.searchParams.get("response_type"), "code");
  assert.equal(authUrl.searchParams.get("client_id"), EXPECTED_CLIENT_ID);
  assert.equal(
    authUrl.searchParams.get("redirect_uri"),
    EXPECTED_REDIRECT_URI
  );
  assert.equal(
    authUrl.searchParams.get("code_challenge_method"),
    "S256"
  );

  const state = authUrl.searchParams.get("state") ?? "";
  const nonce = authUrl.searchParams.get("nonce") ?? "";
  assert.ok(state.length >= 32);
  assert.ok(nonce.length >= 32);
  assert.ok(authUrl.searchParams.get("code_challenge"));

  const setCookie = res.setCookies[0] ?? "";
  assert.match(setCookie, /HttpOnly/i);
  assert.match(setCookie, /SameSite=Lax/i);
  const cookiePair = setCookie.split(";")[0];

  return { state, nonce, cookiePair };
}

async function callGoogleCallback(input: {
  state?: string;
  cookie?: string | null;
  code?: string;
  error?: string;
}) {
  const params = new URLSearchParams();
  if (input.state !== undefined) params.set("state", input.state);
  if (input.code !== undefined) params.set("code", input.code);
  if (input.error !== undefined) params.set("error", input.error);

  return apiRequest(`/api/auth/google/callback?${params.toString()}`, {
    cookie: input.cookie === null ? undefined : input.cookie,
  });
}

async function runGoogleFlow(
  t: TestContext,
  options: {
    code: string;
    claims: Record<string, unknown>;
    returnTo?: string;
    simulateSignatureError?: boolean;
  }
) {
  const google = setupGoogleBoundaryMocks(t, {
    simulateSignatureError: options.simulateSignatureError,
  });
  const tx = await beginGoogleAuth(options.returnTo ?? "/");

  google.registerCode(options.code, {
    iss: "https://accounts.google.com",
    aud: EXPECTED_CLIENT_ID,
    exp: Math.floor(Date.now() / 1000) + 600,
    nonce: tx.nonce,
    email_verified: true,
    ...options.claims,
  });

  const callbackRes = await callGoogleCallback({
    state: tx.state,
    cookie: tx.cookiePair,
    code: options.code,
  });

  let exchangeRes: ApiResult | null = null;
  let callbackCode: string | null = null;
  if (
    callbackRes.location &&
    callbackRes.location.startsWith(`${EXPECTED_FRONTEND_URL}/auth/google/callback`)
  ) {
    const callbackUrl = new URL(callbackRes.location);
    callbackCode = callbackUrl.searchParams.get("code");
    if (callbackCode) {
      exchangeRes = await apiRequest("/api/auth/google/exchange", {
        method: "POST",
        body: { code: callbackCode },
      });
    }
  }

  return { callbackRes, callbackCode, exchangeRes, tx, google };
}

function decodeUserId(token: string): string {
  const decoded = jwt.verify(token, TEST_JWT_SECRET);
  assert.ok(typeof decoded === "object" && decoded !== null);
  assert.equal(typeof decoded.userId, "string");
  return decoded.userId as string;
}

test("new Google user is created with profile data, passwordHash null, and a working IssueFlow JWT", async (t) => {
  const db = setupFakeDatabase(t);
  const { exchangeRes, callbackRes } = await runGoogleFlow(t, {
    code: "auth-code-new-user",
    returnTo: "/projects",
    claims: {
      sub: "google-sub-new-001",
      email: "New.Google.User@Example.com",
      name: "New Google User",
      picture: "https://lh3.googleusercontent.com/a/example-avatar.jpg",
    },
  });

  assert.equal(callbackRes.status, 302);
  assert.ok(exchangeRes);
  assert.equal(exchangeRes!.status, 200);
  assert.equal(typeof exchangeRes!.body.token, "string");
  assert.equal(exchangeRes!.body.returnTo, "/projects");

  const user = exchangeRes!.body.user;
  assert.equal(user.email, "new.google.user@example.com");
  assert.equal(user.name, "New Google User");
  assert.equal(
    user.avatarUrl,
    "https://lh3.googleusercontent.com/a/example-avatar.jpg"
  );
  assert.equal("passwordHash" in user, false, "passwordHash must never be returned");

  assert.equal(db.users.length, 1);
  assert.equal(db.users[0].passwordHash, null);
  assert.equal(db.users[0].googleId, "google-sub-new-001");
  assert.equal(db.users[0].email, "new.google.user@example.com");

  // Verify JWT payload and expiry (1 hour) match the existing mechanism.
  const token = exchangeRes!.body.token as string;
  assert.equal(decodeUserId(token), user.id);
  const decoded = jwt.decode(token) as { iat: number; exp: number };
  assert.equal(decoded.exp - decoded.iat, 3600);

  // Neither JWT nor Google ID token may appear in the redirect URL.
  assert.ok(!callbackRes.location!.includes(token));
  assert.ok(!callbackRes.location!.includes("mock-id-token"));
});

test("Google-issued JWT authenticates /auth/me and protected project routes and rejects bad tokens", async (t) => {
  setupFakeDatabase(t);
  replaceDelegate(t, "project", { findMany: async () => [] });

  const { exchangeRes } = await runGoogleFlow(t, {
    code: "auth-code-protected",
    claims: {
      sub: "google-sub-protected",
      email: "protected@example.com",
      name: "Protected User",
    },
  });

  const token = exchangeRes!.body.token as string;
  const userId = exchangeRes!.body.user.id;

  const me = await apiRequest("/api/auth/me", { token });
  assert.equal(me.status, 200);
  assert.equal(me.body.user.id, userId);
  assert.equal(me.body.user.email, "protected@example.com");

  const projects = await apiRequest("/api/projects", { token });
  assert.equal(projects.status, 200);
  assert.deepEqual(projects.body, { projects: [] });

  assert.equal((await apiRequest("/api/auth/me")).status, 401);
  assert.equal((await apiRequest("/api/projects")).status, 401);
  assert.equal(
    (await apiRequest("/api/auth/me", { token: "not-a-valid-jwt" })).status,
    401
  );

  const wrongSecretToken = jwt.sign({ userId }, "different-secret", {
    expiresIn: "1h",
  });
  assert.equal(
    (await apiRequest("/api/auth/me", { token: wrongSecretToken })).status,
    401
  );
});

test("returning Google user logs in by googleId without creating duplicates or overwriting profile", async (t) => {
  const db = setupFakeDatabase(t);
  const passwordHash = bcrypt.hashSync("KeepMyPassword123!", 10);
  const seeded = db.seedUser({
    email: "returning@example.com",
    passwordHash,
    name: "Original IssueFlow Name",
    googleId: "google-sub-existing-777",
  });

  const { exchangeRes } = await runGoogleFlow(t, {
    code: "auth-code-returning",
    claims: {
      sub: "google-sub-existing-777",
      email: "returning@example.com",
      name: "Different Google Display Name",
    },
  });

  assert.ok(exchangeRes);
  assert.equal(exchangeRes!.status, 200);
  assert.equal(exchangeRes!.body.user.id, seeded.id);
  assert.equal(exchangeRes!.body.user.name, "Original IssueFlow Name");
  assert.equal(db.getCreateCount(), 0);
  assert.equal(db.getUpdateCount(), 0);
  assert.equal(db.users.length, 1);
  assert.equal(db.users[0].passwordHash, passwordHash);
  assert.equal(decodeUserId(exchangeRes!.body.token), seeded.id);
});

test("existing password account is never auto-linked and link handles cannot be used as Bearer tokens", async (t) => {
  const db = setupFakeDatabase(t);
  const passwordHash = bcrypt.hashSync("ExistingPass123!", 10);
  const seeded = db.seedUser({
    email: "password-user@example.com",
    passwordHash,
    name: "Password User",
  });

  const { exchangeRes } = await runGoogleFlow(t, {
    code: "auth-code-link-required",
    claims: {
      sub: "google-sub-link-123",
      email: "password-user@example.com",
      name: "Google Name",
    },
  });

  assert.ok(exchangeRes);
  assert.equal(exchangeRes!.status, 200);
  assert.equal(exchangeRes!.body.linkRequired, true);
  assert.equal(exchangeRes!.body.email, "password-user@example.com");
  assert.equal(typeof exchangeRes!.body.linkId, "string");
  assert.equal("token" in exchangeRes!.body, false);

  // Account must remain completely unchanged before password verification.
  assert.equal(db.users[0].googleId, null);
  assert.equal(db.users[0].passwordHash, passwordHash);
  assert.equal(db.users[0].name, "Password User");
  assert.equal(db.getUpdateCount(), 0);

  // An opaque linkId must never authenticate as a session token.
  const meWithLinkId = await apiRequest("/api/auth/me", {
    token: exchangeRes!.body.linkId,
  });
  assert.equal(meWithLinkId.status, 401);
});

test("account linking requires correct password, updates only googleId, and preserves password login", async (t) => {
  const db = setupFakeDatabase(t);
  const originalPasswordHash = bcrypt.hashSync("CorrectHorse123!", 10);
  const seeded = db.seedUser({
    email: "linkme@example.com",
    passwordHash: originalPasswordHash,
    name: "Existing Person",
  });

  const firstAttempt = await runGoogleFlow(t, {
    code: "auth-code-link-flow",
    returnTo: "/issues",
    claims: {
      sub: "google-sub-link-456",
      email: "linkme@example.com",
      name: "Google Person",
      picture: "https://lh3.googleusercontent.com/pic.jpg",
    },
  });
  const linkId = firstAttempt.exchangeRes!.body.linkId as string;

  // Wrong password is rejected and does not link.
  const wrongPw = await apiRequest("/api/auth/google/link", {
    method: "POST",
    body: { linkId, password: "WrongPassword999!" },
  });
  assert.equal(wrongPw.status, 401);
  assert.equal(db.users[0].googleId, null);
  assert.equal(db.getUpdateCount(), 0);

  // Correct password verifies ownership and links Google to the SAME user.
  const linked = await apiRequest("/api/auth/google/link", {
    method: "POST",
    body: { linkId, password: "CorrectHorse123!" },
  });
  assert.equal(linked.status, 200);
  assert.equal(linked.body.user.id, seeded.id);
  assert.equal(linked.body.user.name, "Existing Person");
  assert.equal(linked.body.returnTo, "/issues");
  assert.ok(linked.body.token);
  assert.equal(decodeUserId(linked.body.token), seeded.id);
  assert.equal(db.users[0].googleId, "google-sub-link-456");
  assert.equal(db.users[0].passwordHash, originalPasswordHash);
  assert.equal(db.getUpdateCount(), 1);
  assert.equal(db.users.length, 1, "no duplicate user may be created");

  // Reusing the same linkId after success fails (single-use).
  const reuseLink = await apiRequest("/api/auth/google/link", {
    method: "POST",
    body: { linkId, password: "CorrectHorse123!" },
  });
  assert.equal(reuseLink.status, 401);

  // Subsequent Google sign-in now logs in directly without linkRequired.
  const secondGoogle = await runGoogleFlow(t, {
    code: "auth-code-link-direct",
    claims: {
      sub: "google-sub-link-456",
      email: "linkme@example.com",
      name: "Google Person",
    },
  });
  assert.equal(secondGoogle.exchangeRes!.status, 200);
  assert.equal(secondGoogle.exchangeRes!.body.linkRequired, undefined);
  assert.equal(secondGoogle.exchangeRes!.body.user.id, seeded.id);

  // Existing email/password login STILL works on the linked account.
  const passwordLogin = await apiRequest("/api/auth/login", {
    method: "POST",
    body: { email: "linkme@example.com", password: "CorrectHorse123!" },
  });
  assert.equal(passwordLogin.status, 200);
  assert.equal(passwordLogin.body.user.id, seeded.id);
  assert.equal(decodeUserId(passwordLogin.body.token), seeded.id);
});

test("link endpoint rate-limits password guessing attempts and invalidates the link request", async (t) => {
  const db = setupFakeDatabase(t);
  db.seedUser({
    email: "ratelimit@example.com",
    password: "RightPassword123!",
  });

  const flow = await runGoogleFlow(t, {
    code: "auth-code-ratelimit",
    claims: {
      sub: "google-sub-ratelimit",
      email: "ratelimit@example.com",
    },
  });
  const linkId = flow.exchangeRes!.body.linkId as string;

  for (let i = 1; i <= 5; i++) {
    const res = await apiRequest("/api/auth/google/link", {
      method: "POST",
      body: { linkId, password: `WrongAttempt${i}` },
    });
    assert.equal(res.status, 401, `attempt ${i} should be 401`);
  }

  const sixth = await apiRequest("/api/auth/google/link", {
    method: "POST",
    body: { linkId, password: "WrongAttempt6" },
  });
  assert.equal(sixth.status, 429);

  const afterBlocked = await apiRequest("/api/auth/google/link", {
    method: "POST",
    body: { linkId, password: "RightPassword123!" },
  });
  assert.equal(afterBlocked.status, 401);
  assert.equal(db.users[0].googleId, null);
});

test("email already linked to a different Google account is rejected without overwriting googleId", async (t) => {
  const db = setupFakeDatabase(t);
  db.seedUser({
    email: "recycled@example.com",
    password: "Password123!",
    googleId: "google-sub-original-owner",
  });

  const { callbackRes, exchangeRes } = await runGoogleFlow(t, {
    code: "auth-code-conflict",
    claims: {
      sub: "google-sub-new-different-owner",
      email: "recycled@example.com",
    },
  });

  assert.equal(exchangeRes, null);
  assert.equal(
    callbackRes.location,
    `${EXPECTED_FRONTEND_URL}/login?oauth_error=account_conflict`
  );
  assert.equal(db.users[0].googleId, "google-sub-original-owner");
});

test("unverified Google emails cannot sign up or log in", async (t) => {
  const db = setupFakeDatabase(t);

  const { callbackRes, exchangeRes } = await runGoogleFlow(t, {
    code: "auth-code-unverified",
    claims: {
      sub: "google-sub-unverified",
      email: "unverified@example.com",
      email_verified: false,
    },
  });

  assert.equal(exchangeRes, null);
  assert.equal(
    callbackRes.location,
    `${EXPECTED_FRONTEND_URL}/login?oauth_error=email_unverified`
  );
  assert.equal(db.users.length, 0);
});

test("rejects invalid ID tokens (bad signature, wrong audience, expired, wrong issuer, nonce mismatch)", async (t) => {
  await t.test("nonce mismatch (token from another login attempt)", async (subT) => {
    const db = setupFakeDatabase(subT);
    const dbFlow = await runGoogleFlow(subT, {
      code: "auth-code-invalid-base",
      claims: {
        sub: "sub-bad",
        email: "bad@example.com",
        nonce: "nonce-that-does-not-match-transaction",
      },
    });
    assert.equal(
      dbFlow.callbackRes.location,
      `${EXPECTED_FRONTEND_URL}/login?oauth_error=invalid_token`
    );
    assert.equal(db.users.length, 0);
  });

  await t.test("bad signature (verifyIdToken rejects)", async (subT) => {
    const db = setupFakeDatabase(subT);
    const flow = await runGoogleFlow(subT, {
      code: "auth-code-bad-sig",
      simulateSignatureError: true,
      claims: {
        sub: "sub-bad-sig",
        email: "badsig@example.com",
      },
    });
    assert.equal(
      flow.callbackRes.location,
      `${EXPECTED_FRONTEND_URL}/login?oauth_error=invalid_token`
    );
    assert.equal(db.users.length, 0);
  });

  await t.test("wrong audience", async (subT) => {
    const db = setupFakeDatabase(subT);
    const flow = await runGoogleFlow(subT, {
      code: "auth-code-wrong-aud",
      claims: {
        sub: "sub-wrong-aud",
        email: "wrongaud@example.com",
        aud: "attacker-client-id.apps.googleusercontent.com",
      },
    });
    assert.equal(
      flow.callbackRes.location,
      `${EXPECTED_FRONTEND_URL}/login?oauth_error=invalid_token`
    );
    assert.equal(db.users.length, 0);
  });

  await t.test("expired id_token", async (subT) => {
    const db = setupFakeDatabase(subT);
    const flow = await runGoogleFlow(subT, {
      code: "auth-code-expired",
      claims: {
        sub: "sub-expired",
        email: "expired@example.com",
        exp: Math.floor(Date.now() / 1000) - 120,
      },
    });
    assert.equal(
      flow.callbackRes.location,
      `${EXPECTED_FRONTEND_URL}/login?oauth_error=invalid_token`
    );
    assert.equal(db.users.length, 0);
  });

  await t.test("untrusted issuer", async (subT) => {
    const db = setupFakeDatabase(subT);
    const flow = await runGoogleFlow(subT, {
      code: "auth-code-bad-iss",
      claims: {
        sub: "sub-bad-iss",
        email: "badiss@example.com",
        iss: "https://evil-issuer.example.com",
      },
    });
    assert.equal(
      flow.callbackRes.location,
      `${EXPECTED_FRONTEND_URL}/login?oauth_error=invalid_token`
    );
    assert.equal(db.users.length, 0);
  });
});

test("rejects missing/mismatched state and prevents state replay", async (t) => {
  const db = setupFakeDatabase(t);
  const google = setupGoogleBoundaryMocks(t);
  const tx = await beginGoogleAuth("/");

  google.registerCode("auth-code-state", {
    iss: "https://accounts.google.com",
    aud: EXPECTED_CLIENT_ID,
    exp: Math.floor(Date.now() / 1000) + 600,
    nonce: tx.nonce,
    email_verified: true,
    sub: "google-sub-state-test",
    email: "state-test@example.com",
  });

  // Missing cookie must fail even when query state exists.
  const noCookie = await callGoogleCallback({
    state: tx.state,
    cookie: null,
    code: "auth-code-state",
  });
  assert.equal(
    noCookie.location,
    `${EXPECTED_FRONTEND_URL}/login?oauth_error=invalid_state`
  );

  // Fresh attempt: tampered query state with valid cookie must fail.
  const tx2 = await beginGoogleAuth("/");
  const tampered = await callGoogleCallback({
    state: `${tx2.state}tampered`,
    cookie: tx2.cookiePair,
    code: "auth-code-state",
  });
  assert.equal(
    tampered.location,
    `${EXPECTED_FRONTEND_URL}/login?oauth_error=invalid_state`
  );

  // Fresh attempt: succeeds once, then exact replay is rejected.
  const tx3 = await beginGoogleAuth("/");
  google.registerCode("auth-code-state-3", {
    iss: "https://accounts.google.com",
    aud: EXPECTED_CLIENT_ID,
    exp: Math.floor(Date.now() / 1000) + 600,
    nonce: tx3.nonce,
    email_verified: true,
    sub: "google-sub-state-test",
    email: "state-test@example.com",
  });
  const okOnce = await callGoogleCallback({
    state: tx3.state,
    cookie: tx3.cookiePair,
    code: "auth-code-state-3",
  });
  assert.ok(
    okOnce.location?.startsWith(
      `${EXPECTED_FRONTEND_URL}/auth/google/callback?code=`
    )
  );
  assert.ok(okOnce.setCookies[0]?.includes("Max-Age=0"));

  const replay = await callGoogleCallback({
    state: tx3.state,
    cookie: tx3.cookiePair,
    code: "auth-code-state-3",
  });
  assert.equal(
    replay.location,
    `${EXPECTED_FRONTEND_URL}/login?oauth_error=invalid_state`
  );
  assert.equal(db.users.length, 1);
});

test("one-time exchange codes cannot be used twice", async (t) => {
  setupFakeDatabase(t);
  const { callbackCode, exchangeRes } = await runGoogleFlow(t, {
    code: "auth-code-onetime-exchange",
    claims: {
      sub: "google-sub-exchange",
      email: "exchange@example.com",
    },
  });

  assert.ok(callbackCode);
  assert.ok(exchangeRes);
  assert.equal(exchangeRes!.status, 200);
  assert.ok(exchangeRes!.body.token);

  // runGoogleFlow already exchanged once; replaying must return 401.
  const replay = await apiRequest("/api/auth/google/exchange", {
    method: "POST",
    body: { code: callbackCode },
  });
  assert.equal(replay.status, 401);
  assert.equal(replay.body.token, undefined);
});

test("cancelled Google consent and OAuth errors redirect gracefully without creating users", async (t) => {
  const db = setupFakeDatabase(t);

  const txCancel = await beginGoogleAuth("/");
  const cancelled = await callGoogleCallback({
    state: txCancel.state,
    cookie: txCancel.cookiePair,
    error: "access_denied",
  });
  assert.equal(cancelled.status, 302);
  assert.equal(
    cancelled.location,
    `${EXPECTED_FRONTEND_URL}/login?oauth_error=cancelled`
  );
  assert.ok(cancelled.setCookies[0]?.includes("Max-Age=0"));

  const txErr = await beginGoogleAuth("/");
  const otherErr = await callGoogleCallback({
    state: txErr.state,
    cookie: txErr.cookiePair,
    error: "server_error",
  });
  assert.equal(
    otherErr.location,
    `${EXPECTED_FRONTEND_URL}/login?oauth_error=oauth_failed`
  );

  assert.equal(db.users.length, 0);
});

test("invalid authorization code (token exchange failure) is handled gracefully", async (t) => {
  const db = setupFakeDatabase(t);
  const google = setupGoogleBoundaryMocks(t);
  const tx = await beginGoogleAuth("/");
  google.rejectCode("expired-or-invalid-google-code");

  const callback = await callGoogleCallback({
    state: tx.state,
    cookie: tx.cookiePair,
    code: "expired-or-invalid-google-code",
  });

  assert.equal(callback.status, 302);
  assert.equal(
    callback.location,
    `${EXPECTED_FRONTEND_URL}/login?oauth_error=token_exchange`
  );
  assert.equal(db.users.length, 0);
});

test("PKCE verifier is sent on code exchange and matches challenge semantics", async (t) => {
  setupFakeDatabase(t);
  const { google } = await runGoogleFlow(t, {
    code: "auth-code-pkce",
    claims: { sub: "google-sub-pkce", email: "pkce@example.com" },
  });

  const meta = google.getLastTokenMeta();
  assert.ok(meta);
  assert.equal(meta!.grantType, "authorization_code");
  assert.equal(meta!.clientId, EXPECTED_CLIENT_ID);
  assert.equal(meta!.redirectUri, EXPECTED_REDIRECT_URI);
  assert.equal(meta!.hasClientSecret, true);
  assert.ok(meta!.verifierLength >= 43 && meta!.verifierLength <= 128);
});

test("unsafe returnTo values are rejected (no open redirects)", async (t) => {
  setupFakeDatabase(t);

  for (const badTarget of [
    "https://evil.example.com/phish",
    "//evil.example.com",
    "\\\\evil.example.com",
    "javascript:alert(1)",
  ]) {
    const flow = await runGoogleFlow(t, {
      code: `auth-code-open-${Math.random().toString(36).slice(2)}`,
      returnTo: badTarget,
      claims: {
        sub: `sub-open-${Math.random().toString(36).slice(2)}`,
        email: `open-${Math.random().toString(36).slice(2)}@example.com`,
      },
    });
    assert.equal(flow.exchangeRes?.body.returnTo, "/");
  }

  const safeFlow = await runGoogleFlow(t, {
    code: "auth-code-safe-return",
    returnTo: "/projects",
    claims: { sub: "sub-safe-return", email: "safe-return@example.com" },
  });
  assert.equal(safeFlow.exchangeRes?.body.returnTo, "/projects");
});

test("duplicate email race (P2002) during Google signup returns friendly error without auto-linking", async (t) => {
  setupFakeDatabase(t);
  // Simulate a concurrent password account taking the email right before create.
  t.mock.method(prisma.user, "create", async () => {
    const err = new Error("Unique constraint") as Error & { code?: string };
    err.name = "PrismaClientKnownRequestError";
    err.code = "P2002";
    throw err;
  });

  const { callbackRes, exchangeRes } = await runGoogleFlow(t, {
    code: "auth-code-p2002",
    claims: {
      sub: "google-sub-p2002",
      email: "raced@example.com",
    },
  });

  assert.equal(exchangeRes, null);
  assert.equal(
    callbackRes.location,
    `${EXPECTED_FRONTEND_URL}/login?oauth_error=email_exists`
  );
});

test("missing Google configuration fails gracefully and email/password login still works", async (t) => {
  const db = setupFakeDatabase(t);
  db.seedUser({
    email: "normal@example.com",
    password: "NormalPass123!",
  });

  const savedClientId = process.env.GOOGLE_CLIENT_ID;
  process.env.GOOGLE_CLIENT_ID = "";
  try {
    const start = await apiRequest("/api/auth/google");
    assert.equal(start.status, 302);
    assert.equal(
      start.location,
      `${EXPECTED_FRONTEND_URL}/login?oauth_error=not_configured`
    );

    const pwLogin = await apiRequest("/api/auth/login", {
      method: "POST",
      body: { email: "normal@example.com", password: "NormalPass123!" },
    });
    assert.equal(pwLogin.status, 200);
    assert.equal(db.users.length, 1);
  } finally {
    process.env.GOOGLE_CLIENT_ID = savedClientId;
  }
});

test("email/password registration and login remain intact and Google-only users get clean 401 on /login", async (t) => {
  setupFakeDatabase(t);

  const register = await apiRequest("/api/auth/register", {
    method: "POST",
    body: {
      name: "Password Person",
      email: "  Person@Example.com ",
      password: "Password123!",
    },
  });
  assert.equal(register.status, 201);
  assert.equal(register.body.user.email, "person@example.com");
  assert.equal(register.body.token, undefined);

  const duplicate = await apiRequest("/api/auth/register", {
    method: "POST",
    body: { email: "person@example.com", password: "Password123!" },
  });
  assert.equal(duplicate.status, 409);

  const weakPw = await apiRequest("/api/auth/register", {
    method: "POST",
    body: { email: "weak@example.com", password: "123" },
  });
  assert.equal(weakPw.status, 400);

  const loginOk = await apiRequest("/api/auth/login", {
    method: "POST",
    body: { email: "PERSON@example.com", password: "Password123!" },
  });
  assert.equal(loginOk.status, 200);
  assert.ok(loginOk.body.token);
  assert.equal(typeof loginOk.body.user.id, "string");

  const loginBad = await apiRequest("/api/auth/login", {
    method: "POST",
    body: { email: "person@example.com", password: "WrongPassword!" },
  });
  assert.equal(loginBad.status, 401);

  // Create a passwordless Google-only user.
  const googleUser = await runGoogleFlow(t, {
    code: "auth-code-google-only-pw",
    claims: {
      sub: "google-sub-passwordless",
      email: "googleonly@example.com",
      name: "Google Only",
    },
  });
  assert.equal(googleUser.exchangeRes!.status, 200);

  const pwAttemptOnGoogleUser = await apiRequest("/api/auth/login", {
    method: "POST",
    body: { email: "googleonly@example.com", password: "AnyPassword123!" },
  });
  assert.equal(pwAttemptOnGoogleUser.status, 401);
  assert.equal(
    pwAttemptOnGoogleUser.body.message,
    "Invalid email or password."
  );
});
