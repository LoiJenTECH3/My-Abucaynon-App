import { users, rolePermissions, roles, type Database } from "@abucaynon/db";
import { effectivePermissions, isPermission, type Permission, VERIFIED_ONLY } from "@abucaynon/shared";
import { eq } from "drizzle-orm";
import type { NextFunction, Request, RequestHandler, Response } from "express";

import { errors } from "../lib/errors";
import type { CurrentUser } from "../types";

/**
 * How the API learns who is calling. Production uses Clerk; tests pass a fake
 * so they don't need real session tokens.
 */
export type AuthAdapter = {
  /** Runs first on every /v1 request (Clerk's middleware in production). */
  middleware: RequestHandler[];
  getClerkUserId: (req: Request) => string | null;
  /** Only called the first time a user is seen, to store their email. */
  getEmail: (clerkUserId: string) => Promise<string | null>;
};

/**
 * requireAuth + loadUser: rejects anonymous calls, then loads (or lazily creates
 * as an unverified Resident) the user's row and role permissions from Postgres.
 */
export function loadUser(db: Database, auth: AuthAdapter): RequestHandler {
  return async (req: Request, _res: Response, next: NextFunction) => {
    const clerkUserId = auth.getClerkUserId(req);
    if (!clerkUserId) throw errors.unauthenticated();
    req.user = await findOrCreateUser(db, auth, clerkUserId);
    next();
  };
}

async function findOrCreateUser(db: Database, auth: AuthAdapter, clerkUserId: string): Promise<CurrentUser> {
  let row = await selectUser(db, clerkUserId);
  if (!row) {
    const email = await auth.getEmail(clerkUserId);
    const [resident] = await db.select({ id: roles.id }).from(roles).where(eq(roles.key, "resident"));
    if (!resident) throw new Error("Resident role missing: run the seed");
    await db.insert(users).values({ clerkUserId, email, roleId: resident.id }).onConflictDoNothing();
    row = await selectUser(db, clerkUserId);
    if (!row) throw new Error("user upsert failed");
  }
  if (row.deletedAt) throw errors.unauthenticated();

  const perms = await db
    .select({ key: rolePermissions.permissionKey })
    .from(rolePermissions)
    .where(eq(rolePermissions.roleId, row.roleId));
  const rolePerms = perms.map((p) => p.key).filter(isPermission);
  const verified = row.verifiedAt !== null;

  return {
    id: row.id,
    clerkUserId,
    email: row.email,
    role: row.roleKey as CurrentUser["role"],
    rolePermissions: rolePerms,
    permissions: effectivePermissions(rolePerms, verified),
    verified,
    verifiedAt: row.verifiedAt,
    flagged: row.flaggedAt !== null,
    locale: row.locale,
  };
}

async function selectUser(db: Database, clerkUserId: string) {
  const [row] = await db
    .select({
      id: users.id,
      email: users.email,
      roleId: users.roleId,
      roleKey: roles.key,
      verifiedAt: users.verifiedAt,
      flaggedAt: users.flaggedAt,
      deletedAt: users.deletedAt,
      locale: users.locale,
    })
    .from(users)
    .innerJoin(roles, eq(users.roleId, roles.id))
    .where(eq(users.clerkUserId, clerkUserId));
  return row;
}

export function currentUser(req: Request): CurrentUser {
  if (!req.user) throw errors.unauthenticated();
  return req.user;
}

/**
 * Permission gate. An unverified resident whose role has the key gets
 * NOT_VERIFIED (the app shows "Visit the hall to verify"); anyone else FORBIDDEN.
 */
export function requirePermission(key: Permission): RequestHandler {
  return (req, _res, next) => {
    const user = currentUser(req);
    if (user.permissions.includes(key)) return next();
    if (!user.verified && VERIFIED_ONLY.includes(key) && user.rolePermissions.includes(key)) {
      throw errors.notVerified();
    }
    throw errors.forbidden();
  };
}

/** Gate for the staff area: the caller needs at least one of the keys (FORBIDDEN otherwise). */
export function requireAnyPermission(keys: readonly Permission[]): RequestHandler {
  return (req, _res, next) => {
    const user = currentUser(req);
    if (keys.some((key) => user.permissions.includes(key))) return next();
    throw errors.forbidden();
  };
}

/** Explicit verified check for protected resident actions (used with requirePermission). */
export const requireVerified: RequestHandler = (req, _res, next) => {
  if (!currentUser(req).verified) throw errors.notVerified();
  next();
};
