import crypto from "node:crypto";
import { OAuth2Client } from "google-auth-library";

export const OAUTH_STATE_COOKIE = "issueflow_oauth_state";
export const OAUTH_TRANSACTION_TTL_MS = 10 * 60 * 1000;
export const OAUTH_TRANSACTION_MAX_AGE_SECONDS = Math.floor(
  OAUTH_TRANSACTION_TTL_MS / 1000
);
export const ONE_TIME_GRANT_TTL_MS = 60 * 1000;
export const PENDING_LINK_TTL_MS = 10 * 60 * 1000;
export const MAX_LINK_ATTEMPTS = 5;

const GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GOOGLE_ISSUERS = new Set([
  "accounts.google.com",
  "https://accounts.google.com",
]);
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface GoogleOAuthConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}

export interface GoogleProfile {
  sub: string;
  email: string;
  name: string | null;
  picture: string | null;
}

export type GoogleVerifyResult =
  | { ok: true; profile: GoogleProfile }
  | {
      ok: false;
      reason: "not_configured" | "invalid_token" | "email_unverified";
    };

export interface PublicAuthUser {
  id: string;
  name: string | null;
  email: string | null;
  avatarUrl: string | null;
}

export type OneTimeGrantPayload =
  | {
      kind: "session";
      token: string;
      user: PublicAuthUser;
      returnTo: string;
    }
  | { kind: "link"; linkId: string };

interface OAuthTransaction {
  codeVerifier: string;
  nonce: string;
  returnTo: string;
  expiresAt: number;
}

interface PendingGoogleLink {
  userId: string;
  googleSub: string;
  email: string;
  returnTo: string;
  attempts: number;
  expiresAt: number;
}

// Server-side, short-lived, single-use stores. No secrets or tokens are logged.
const oauthTransactions = new Map<string, OAuthTransaction>();
const oneTimeGrants = new Map<
  string,
  { payload: OneTimeGrantPayload; expiresAt: number }
>();
const pendingLinks = new Map<string, PendingGoogleLink>();

let cachedOAuthClient: { clientId: string; client: OAuth2Client } | null = null;

export class GoogleTokenExchangeError extends Error {
  readonly oauthError: string;

  constructor(oauthError: string) {
    super("Google token exchange failed.");
    this.name = "GoogleTokenExchangeError";
    this.oauthError = oauthError;
  }
}

export function getGoogleConfig(): GoogleOAuthConfig | null {
  const clientId = (process.env.GOOGLE_CLIENT_ID ?? "").trim();
  const clientSecret = (process.env.GOOGLE_CLIENT_SECRET ?? "").trim();
  const redirectUri = (process.env.GOOGLE_REDIRECT_URI ?? "").trim();

  if (!clientId || !clientSecret || !redirectUri) return null;

  try {
    const parsed = new URL(redirectUri);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
  } catch {
    return null;
  }

  return { clientId, clientSecret, redirectUri };
}

export function getFrontendUrl(): string {
  const fallback = "http://localhost:5173";
  const candidate = (process.env.FRONTEND_URL ?? "").trim().replace(/\/+$/, "");

  if (!candidate) return fallback;

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return fallback;
    }
    return parsed.origin;
  } catch {
    return fallback;
  }
}

/**
 * Allows only same-origin relative application paths so post-OAuth redirects
 * cannot be sent to an attacker-controlled URL.
 */
export function sanitizeReturnTo(value: unknown): string {
  if (typeof value !== "string") return "/";
  const trimmed = value.trim();

  if (
    trimmed.length === 0 ||
    trimmed.length > 200 ||
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.includes("\\") ||
    /[\r\n]/.test(trimmed)
  ) {
    return "/";
  }

  return trimmed;
}

function safeStringEqual(a: unknown, b: unknown): boolean {
  if (typeof a !== "string" || typeof b !== "string" || !a || !b) return false;

  const bufferA = Buffer.from(a, "utf8");
  const bufferB = Buffer.from(b, "utf8");

  if (bufferA.length !== bufferB.length) return false;
  return crypto.timingSafeEqual(bufferA, bufferB);
}

function pruneExpired<T extends { expiresAt: number }>(
  map: Map<string, T>,
  now: number
): void {
  for (const [key, value] of map) {
    if (value.expiresAt <= now) map.delete(key);
  }
}

export function createOAuthTransaction(returnTo: string): {
  state: string;
  codeChallenge: string;
  nonce: string;
} {
  const now = Date.now();
  pruneExpired(oauthTransactions, now);

  const state = crypto.randomBytes(32).toString("base64url");
  const codeVerifier = crypto.randomBytes(32).toString("base64url");
  const nonce = crypto.randomBytes(32).toString("base64url");
  const codeChallenge = crypto
    .createHash("sha256")
    .update(codeVerifier)
    .digest("base64url");

  oauthTransactions.set(state, {
    codeVerifier,
    nonce,
    returnTo: sanitizeReturnTo(returnTo),
    expiresAt: now + OAUTH_TRANSACTION_TTL_MS,
  });

  return { state, codeChallenge, nonce };
}

/**
 * Atomically consumes a transaction so the same state can never be reused.
 */
export function consumeOAuthTransaction(
  state: string
): OAuthTransaction | null {
  const entry = oauthTransactions.get(state);
  oauthTransactions.delete(state);

  if (!entry || entry.expiresAt <= Date.now()) return null;
  return entry;
}

export function verifyOAuthState(
  cookieState: unknown,
  queryState: unknown
): boolean {
  return safeStringEqual(cookieState, queryState);
}

export function parseCookies(header: string | undefined): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!header) return cookies;

  for (const part of header.split(";")) {
    const separatorIndex = part.indexOf("=");
    if (separatorIndex < 0) continue;

    const name = part.slice(0, separatorIndex).trim();
    const rawValue = part.slice(separatorIndex + 1).trim();
    if (!name) continue;

    try {
      cookies[name] = decodeURIComponent(rawValue);
    } catch {
      cookies[name] = rawValue;
    }
  }

  return cookies;
}

export function buildOAuthStateCookie(
  state: string,
  maxAgeSeconds: number
): string {
  const secure =
    (process.env.GOOGLE_REDIRECT_URI ?? "").startsWith("https://") ||
    process.env.NODE_ENV === "production";

  const parts = [
    `${OAUTH_STATE_COOKIE}=${encodeURIComponent(state)}`,
    "Path=/api/auth/google",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${maxAgeSeconds}`,
  ];

  if (secure) parts.push("Secure");
  return parts.join("; ");
}

export function buildGoogleAuthUrl(params: {
  config: GoogleOAuthConfig;
  state: string;
  codeChallenge: string;
  nonce: string;
}): string {
  const { config, state, codeChallenge, nonce } = params;
  const url = new URL(GOOGLE_AUTH_URL);

  url.searchParams.set("client_id", config.clientId);
  url.searchParams.set("redirect_uri", config.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "openid email profile");
  url.searchParams.set("state", state);
  url.searchParams.set("code_challenge", codeChallenge);
  url.searchParams.set("code_challenge_method", "S256");
  url.searchParams.set("nonce", nonce);
  url.searchParams.set("prompt", "select_account");
  url.searchParams.set("access_type", "online");

  return url.toString();
}

export async function exchangeCodeForIdToken(
  code: string,
  codeVerifier: string
): Promise<string> {
  const config = getGoogleConfig();
  if (!config) throw new GoogleTokenExchangeError("not_configured");

  const body = new URLSearchParams({
    code,
    client_id: config.clientId,
    client_secret: config.clientSecret,
    redirect_uri: config.redirectUri,
    grant_type: "authorization_code",
    code_verifier: codeVerifier,
  });

  let response: Response;
  try {
    response = await fetch(GOOGLE_TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
      signal: AbortSignal.timeout(10000),
    });
  } catch {
    throw new GoogleTokenExchangeError("network_error");
  }

  if (!response.ok) {
    let oauthError = `http_${response.status}`;
    try {
      const data = (await response.json()) as { error?: unknown };
      if (typeof data?.error === "string" && /^[a-z_]{1,64}$/.test(data.error)) {
        oauthError = data.error;
      }
    } catch {
      // Ignore response parse failures; never include raw body in errors/logs.
    }
    throw new GoogleTokenExchangeError(oauthError);
  }

  const data = (await response.json()) as { id_token?: unknown };
  if (typeof data?.id_token !== "string" || !data.id_token) {
    throw new GoogleTokenExchangeError("missing_id_token");
  }

  return data.id_token;
}

function sanitizePictureUrl(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  try {
    const parsed = new URL(value.trim());
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export async function verifyGoogleIdToken(
  idToken: string,
  expectedNonce: string
): Promise<GoogleVerifyResult> {
  const config = getGoogleConfig();
  if (!config) return { ok: false, reason: "not_configured" };

  if (!cachedOAuthClient || cachedOAuthClient.clientId !== config.clientId) {
    cachedOAuthClient = {
      clientId: config.clientId,
      client: new OAuth2Client(config.clientId),
    };
  }

  let payload;
  try {
    const ticket = await cachedOAuthClient.client.verifyIdToken({
      idToken,
      audience: config.clientId,
    });
    payload = ticket.getPayload();
  } catch {
    return { ok: false, reason: "invalid_token" };
  }

  if (
    !payload ||
    typeof payload.iss !== "string" ||
    !GOOGLE_ISSUERS.has(payload.iss) ||
    typeof payload.sub !== "string" ||
    !payload.sub ||
    !safeStringEqual(payload.nonce, expectedNonce) ||
    typeof payload.email !== "string" ||
    !EMAIL_PATTERN.test(payload.email.trim())
  ) {
    return { ok: false, reason: "invalid_token" };
  }

  if (payload.email_verified !== true) {
    return { ok: false, reason: "email_unverified" };
  }

  const name =
    typeof payload.name === "string" ? payload.name.trim().slice(0, 100) : "";

  return {
    ok: true,
    profile: {
      sub: payload.sub,
      email: payload.email.trim().toLowerCase(),
      name: name || null,
      picture: sanitizePictureUrl(payload.picture),
    },
  };
}

export function createOneTimeGrant(payload: OneTimeGrantPayload): string {
  pruneExpired(oneTimeGrants, Date.now());
  const code = crypto.randomBytes(32).toString("base64url");
  oneTimeGrants.set(code, {
    payload,
    expiresAt: Date.now() + ONE_TIME_GRANT_TTL_MS,
  });
  return code;
}

/**
 * Single-use lookup: deletes the grant before checking expiry so replays always fail.
 */
export function consumeOneTimeGrant(
  code: string
): OneTimeGrantPayload | null {
  if (!code) return null;

  const entry = oneTimeGrants.get(code);
  oneTimeGrants.delete(code);

  if (!entry || entry.expiresAt <= Date.now()) return null;
  return entry.payload;
}

export function createPendingGoogleLink(data: {
  userId: string;
  googleSub: string;
  email: string;
  returnTo: string;
}): string {
  pruneExpired(pendingLinks, Date.now());
  const linkId = crypto.randomBytes(32).toString("base64url");
  pendingLinks.set(linkId, {
    ...data,
    attempts: 0,
    expiresAt: Date.now() + PENDING_LINK_TTL_MS,
  });
  return linkId;
}

export function getPendingGoogleLink(linkId: string): PendingGoogleLink | null {
  if (!linkId) return null;

  const entry = pendingLinks.get(linkId);
  if (!entry) return null;

  if (entry.expiresAt <= Date.now()) {
    pendingLinks.delete(linkId);
    return null;
  }

  return entry;
}

/**
 * Counts one password attempt. Returns false and invalidates the link request
 * once too many attempts have been made.
 */
export function consumePendingLinkAttempt(linkId: string): boolean {
  const entry = getPendingGoogleLink(linkId);
  if (!entry) return false;

  entry.attempts += 1;
  if (entry.attempts > MAX_LINK_ATTEMPTS) {
    pendingLinks.delete(linkId);
    return false;
  }

  return true;
}

export function deletePendingGoogleLink(linkId: string): void {
  pendingLinks.delete(linkId);
}
