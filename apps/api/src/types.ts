import type { Permission, RoleKey } from "@abucaynon/shared";

/** The signed-in user as loaded from OUR database (never from Clerk metadata). */
export type CurrentUser = {
  id: string;
  clerkUserId: string;
  email: string | null;
  role: RoleKey;
  /** The role's bundle, before the verified filter. */
  rolePermissions: Permission[];
  /** What the user may do right now (role bundle minus verified-only keys if unverified). */
  permissions: Permission[];
  verified: boolean;
  verifiedAt: Date | null;
  flagged: boolean;
  locale: "en" | "fil" | null;
};

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: CurrentUser;
    }
  }
}
