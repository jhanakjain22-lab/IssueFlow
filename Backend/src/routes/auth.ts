import type { AuthRequest } from "../middleware/auth";
import { authenticateToken } from "../middleware/auth";
import { Router } from "express";
import bcrypt from "bcryptjs";
import prisma from "../lib/prisma";
import jwt from "jsonwebtoken";
import * as googleAuth from "../lib/googleAuth";

const router = Router();
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function signSessionToken(userId: string): string {
  const jwtSecret = process.env.JWT_SECRET;

  if (!jwtSecret) {
    throw new Error("JWT_SECRET is not configured.");
  }

  return jwt.sign({ userId }, jwtSecret, { expiresIn: "1h" });
}

function buildCallbackRedirectUrl(frontendUrl: string, code: string): string {
  return `${frontendUrl}/auth/google/callback?code=${encodeURIComponent(code)}`;
}

function isDatabaseUnavailableError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;

  const record = error as { name?: unknown; code?: unknown; message?: unknown };
  const name = typeof record.name === "string" ? record.name : "";
  const code = typeof record.code === "string" ? record.code : "";
  const message = typeof record.message === "string" ? record.message : "";

  if (name === "PrismaClientInitializationError") return true;
  if (name === "PrismaClientKnownRequestError") {
    if (/^P10\d\d$/.test(code)) return true;
    if (code === "XX000" && /ENOTFOUND|ECONNREFUSED|ETIMEDOUT|ECONNRESET|tenant|database/i.test(message)) {
      return true;
    }
  }

  return /ENOTFOUND|ECONNREFUSED|ETIMEDOUT|ECONNRESET|Can't reach database server/i.test(message);
}

function isUniqueConstraintError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const record = error as { name?: unknown; code?: unknown };
  return record.name === "PrismaClientKnownRequestError" && record.code === "P2002";
}

router.post("/register", async (req, res) => {
  try {
    const { name, email, password } = (req.body ?? {});

    if (
      typeof email !== "string" ||
      typeof password !== "string" ||
      !EMAIL_PATTERN.test(email.trim()) ||
      password.length < 8 ||
      password.length > 72
    ) {
      return res.status(400).json({
        message: "A valid email and a password between 8 and 72 characters are required.",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const existingUser = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (existingUser) {
      return res.status(409).json({
        message: "An account with this email already exists.",
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const user = await prisma.user.create({
      data: {
        name: typeof name === "string" ? name.trim() || null : null,
        email: normalizedEmail,
        passwordHash,
      },
      select: {
        id: true,
        name: true,
        email: true,
        createdAt: true,
      },
    });

    return res.status(201).json({
      message: "Registration successful.",
      user,
    });
  } catch (error) {
    console.error("Register error:", error);

    if (isUniqueConstraintError(error)) {
      return res.status(409).json({
        message: "An account with this email already exists.",
      });
    }

    if (isDatabaseUnavailableError(error)) {
      return res.status(503).json({
        message: "Unable to connect to the database. Please try again in a moment.",
      });
    }

    return res.status(500).json({
      message: "Registration could not be completed. Please try again.",
    });
  }
});

router.post("/login", async (req, res) => {
  try {
    const { email, password } = (req.body ?? {});

    if (
      typeof email !== "string" ||
      typeof password !== "string" ||
      !email.trim() ||
      !password
    ) {
      return res.status(400).json({
        message: "Email and password are required.",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (!user || !user.passwordHash) {
      return res.status(401).json({
        message: "Invalid email or password.",
      });
    }

    const isPasswordValid = await bcrypt.compare(
      password,
      user.passwordHash
    );

    if (!isPasswordValid) {
      return res.status(401).json({
        message: "Invalid email or password.",
      });
    }

    const jwtSecret = process.env.JWT_SECRET;

    if (!jwtSecret) {
      return res.status(500).json({
        message: "JWT_SECRET is not configured.",
      });
    }

    const token = jwt.sign(
      { userId: user.id },
      jwtSecret,
      { expiresIn: "1h" }
    );

    return res.status(200).json({
      message: "Login successful.",
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        avatarUrl: user.avatarUrl,
      },
    });
  } catch (error) {
    console.error("Login error:", error);

    if (isDatabaseUnavailableError(error)) {
      return res.status(503).json({
        message: "Unable to connect to the database. Please try again in a moment.",
      });
    }

    return res.status(500).json({
      message: "Login could not be completed. Please try again.",
    });
  }
});
router.get(
  "/me",
  authenticateToken,
  async (req: AuthRequest, res) => {
    try {
      const userId = req.userId;

      if (!userId) {
        return res.status(401).json({
          message: "Authentication required.",
        });
      }

      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          name: true,
          email: true,
          avatarUrl: true,
          createdAt: true,
        },
      });

      if (!user) {
        return res.status(404).json({
          message: "User not found.",
        });
      }

      return res.status(200).json({
        message: "User profile fetched successfully.",
        user,
      });
    } catch (error) {
      console.error("Profile error:", error);

      return res.status(500).json({
        message: "Failed to fetch profile.",
      });
    }
  }
);




/**
 * Starts the Google Authorization Code + PKCE flow via a top-level redirect.
 */
router.get("/google", (req, res) => {
  const frontendUrl = googleAuth.getFrontendUrl();

  try {
    const config = googleAuth.getGoogleConfig();
    if (!config) {
      return res.redirect(`${frontendUrl}/login?oauth_error=not_configured`);
    }

    const returnTo = googleAuth.sanitizeReturnTo(req.query.returnTo);
    const { state, codeChallenge, nonce } = googleAuth.createOAuthTransaction(returnTo);
    const authUrl = googleAuth.buildGoogleAuthUrl({
      config,
      state,
      codeChallenge,
      nonce,
    });

    res.setHeader(
      "Set-Cookie",
      googleAuth.buildOAuthStateCookie(
        state,
        googleAuth.OAUTH_TRANSACTION_MAX_AGE_SECONDS
      )
    );

    return res.redirect(authUrl);
  } catch (error) {
    console.error(
      "Google OAuth start error:",
      error instanceof Error ? error.name : "UnknownError"
    );
    return res.redirect(`${frontendUrl}/login?oauth_error=oauth_failed`);
  }
});

/**
 * Handles Google's redirect back to the backend, verifies state and ID token,
 * resolves or creates the user without auto-linking unverified accounts, and
 * hands the browser a short-lived one-time code instead of tokens in URLs.
 */
router.get("/google/callback", async (req, res) => {
  const frontendUrl = googleAuth.getFrontendUrl();

  // Always expire the state cookie: one login attempt per state value.
  res.setHeader("Set-Cookie", googleAuth.buildOAuthStateCookie("", 0));

  const cookies = googleAuth.parseCookies(req.headers.cookie);
  const cookieState = cookies[googleAuth.OAUTH_STATE_COOKIE];
  const queryState = typeof req.query.state === "string" ? req.query.state : "";
  const transaction = queryState
    ? googleAuth.consumeOAuthTransaction(queryState)
    : null;

  if (
    !googleAuth.verifyOAuthState(cookieState, queryState) ||
    !transaction
  ) {
    return res.redirect(`${frontendUrl}/login?oauth_error=invalid_state`);
  }

  if (typeof req.query.error === "string" && req.query.error) {
    const oauthError =
      req.query.error === "access_denied" ? "cancelled" : "oauth_failed";
    return res.redirect(`${frontendUrl}/login?oauth_error=${oauthError}`);
  }

  const code = typeof req.query.code === "string" ? req.query.code : "";
  if (!code) {
    return res.redirect(`${frontendUrl}/login?oauth_error=oauth_failed`);
  }

  try {
    const idToken = await googleAuth.exchangeCodeForIdToken(
      code,
      transaction.codeVerifier
    );
    const verified = await googleAuth.verifyGoogleIdToken(
      idToken,
      transaction.nonce
    );

    if (!verified.ok) {
      return res.redirect(`${frontendUrl}/login?oauth_error=${verified.reason}`);
    }

    const profile = verified.profile;
    const userSelect = {
      id: true,
      name: true,
      email: true,
      avatarUrl: true,
    } as const;

    // 1. Returning Google user matched by immutable Google subject (sub).
    const linkedUser = await prisma.user.findUnique({
      where: { googleId: profile.sub },
    });

    if (linkedUser) {
      const token = signSessionToken(linkedUser.id);
      const grantCode = googleAuth.createOneTimeGrant({
        kind: "session",
        token,
        user: {
          id: linkedUser.id,
          name: linkedUser.name,
          email: linkedUser.email,
          avatarUrl: linkedUser.avatarUrl,
        },
        returnTo: transaction.returnTo,
      });
      return res.redirect(buildCallbackRedirectUrl(frontendUrl, grantCode));
    }

    // 2. Email already exists in IssueFlow. Never auto-link without proof of ownership.
    const emailUser = await prisma.user.findUnique({
      where: { email: profile.email },
    });

    if (emailUser) {
      if (emailUser.googleId && emailUser.googleId !== profile.sub) {
        return res.redirect(`${frontendUrl}/login?oauth_error=account_conflict`);
      }

      if (emailUser.googleId === profile.sub) {
        const token = signSessionToken(emailUser.id);
        const grantCode = googleAuth.createOneTimeGrant({
          kind: "session",
          token,
          user: {
            id: emailUser.id,
            name: emailUser.name,
            email: emailUser.email,
            avatarUrl: emailUser.avatarUrl,
          },
          returnTo: transaction.returnTo,
        });
        return res.redirect(buildCallbackRedirectUrl(frontendUrl, grantCode));
      }

      const linkId = googleAuth.createPendingGoogleLink({
        userId: emailUser.id,
        googleSub: profile.sub,
        email: profile.email,
        returnTo: transaction.returnTo,
      });
      const grantCode = googleAuth.createOneTimeGrant({
        kind: "link",
        linkId,
      });
      return res.redirect(buildCallbackRedirectUrl(frontendUrl, grantCode));
    }

    // 3. New Google user — create a User record (no password set).
    try {
      const newUser = await prisma.user.create({
        data: {
          name: profile.name,
          email: profile.email,
          googleId: profile.sub,
          avatarUrl: profile.picture,
          passwordHash: null,
        },
        select: userSelect,
      });

      const token = signSessionToken(newUser.id);
      const grantCode = googleAuth.createOneTimeGrant({
        kind: "session",
        token,
        user: newUser,
        returnTo: transaction.returnTo,
      });
      return res.redirect(buildCallbackRedirectUrl(frontendUrl, grantCode));
    } catch (createError) {
      if (isUniqueConstraintError(createError)) {
        // Concurrent signup race: only log in directly if the row is bound to this Google sub.
        const racedUser = await prisma.user.findUnique({
          where: { googleId: profile.sub },
        });
        if (racedUser) {
          const token = signSessionToken(racedUser.id);
          const grantCode = googleAuth.createOneTimeGrant({
            kind: "session",
            token,
            user: {
              id: racedUser.id,
              name: racedUser.name,
              email: racedUser.email,
              avatarUrl: racedUser.avatarUrl,
            },
            returnTo: transaction.returnTo,
          });
          return res.redirect(buildCallbackRedirectUrl(frontendUrl, grantCode));
        }
        return res.redirect(`${frontendUrl}/login?oauth_error=email_exists`);
      }
      throw createError;
    }
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return res.redirect(`${frontendUrl}/login?oauth_error=database_unavailable`);
    }

    if (error instanceof googleAuth.GoogleTokenExchangeError) {
      // oauthError is restricted to safe OAuth error codes, never tokens or secrets.
      console.error("Google token exchange failed:", error.oauthError);
      const reason =
        error.oauthError === "not_configured" ? "not_configured" : "token_exchange";
      return res.redirect(`${frontendUrl}/login?oauth_error=${reason}`);
    }

    console.error(
      "Google OAuth callback error:",
      error instanceof Error ? error.name : "UnknownError"
    );
    return res.redirect(`${frontendUrl}/login?oauth_error=oauth_failed`);
  }
});

/**
 * Exchanges the single-use browser callback code for a session or a pending link handle.
 */
router.post("/google/exchange", (req, res) => {
  const { code } = (req.body ?? {});

  if (typeof code !== "string" || !code) {
    return res.status(400).json({
      message: "A valid Google sign-in code is required.",
    });
  }

  const grant = googleAuth.consumeOneTimeGrant(code);
  if (!grant) {
    return res.status(401).json({
      message: "This Google sign-in session is invalid or has expired. Please try again.",
    });
  }

  if (grant.kind === "session") {
    return res.status(200).json({
      message: "Login successful.",
      token: grant.token,
      user: grant.user,
      returnTo: grant.returnTo,
    });
  }

  const pending = googleAuth.getPendingGoogleLink(grant.linkId);
  if (!pending) {
    return res.status(401).json({
      message: "This Google sign-in session has expired. Please try again.",
    });
  }

  return res.status(200).json({
    message: "An account with this email already exists. Enter your password to link Google sign-in.",
    linkRequired: true,
    linkId: grant.linkId,
    email: pending.email,
    returnTo: pending.returnTo,
  });
});

/**
 * Links Google to an existing password account ONLY after verifying its password.
 */
router.post("/google/link", async (req, res) => {
  const { linkId, password } = (req.body ?? {});

  if (typeof linkId !== "string" || !linkId) {
    return res.status(400).json({
      message: "Invalid link request. Please start Google sign-in again.",
    });
  }

  if (typeof password !== "string" || !password) {
    return res.status(400).json({
      message: "Your current password is required to link Google sign-in.",
    });
  }

  try {
    const pending = googleAuth.getPendingGoogleLink(linkId);
    if (!pending) {
      return res.status(401).json({
        message: "This Google sign-in request has expired. Please start Google sign-in again.",
      });
    }

    if (!googleAuth.consumePendingLinkAttempt(linkId)) {
      return res.status(429).json({
        message: "Too many incorrect attempts. Please start Google sign-in again.",
      });
    }

    const user = await prisma.user.findUnique({
      where: { id: pending.userId },
    });

    if (!user) {
      googleAuth.deletePendingGoogleLink(linkId);
      return res.status(401).json({
        message: "This Google sign-in request is no longer valid.",
      });
    }

    if (user.googleId && user.googleId !== pending.googleSub) {
      googleAuth.deletePendingGoogleLink(linkId);
      return res.status(409).json({
        message: "This account is already linked to a different Google account.",
      });
    }

    if (user.googleId !== pending.googleSub) {
      if (
        !user.passwordHash ||
        !(await bcrypt.compare(password, user.passwordHash))
      ) {
        return res.status(401).json({
          message: "Incorrect password. Please try again.",
        });
      }
    }

    googleAuth.deletePendingGoogleLink(linkId);

    const updatedUser = user.googleId
      ? {
          id: user.id,
          name: user.name,
          email: user.email,
          avatarUrl: user.avatarUrl,
        }
      : await prisma.user.update({
          where: { id: user.id },
          data: { googleId: pending.googleSub },
          select: { id: true, name: true, email: true, avatarUrl: true },
        });

    const token = signSessionToken(updatedUser.id);

    return res.status(200).json({
      message: "Google account linked. Login successful.",
      token,
      user: updatedUser,
      returnTo: pending.returnTo,
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return res.status(409).json({
        message: "This Google account is already linked to another account.",
      });
    }

    if (isDatabaseUnavailableError(error)) {
      return res.status(503).json({
        message: "Unable to connect to the database. Please try again in a moment.",
      });
    }

    console.error(
      "Google account link error:",
      error instanceof Error ? error.name : "UnknownError"
    );
    return res.status(500).json({
      message: "Unable to link your Google account right now. Please try again.",
    });
  }
});

export default router;
