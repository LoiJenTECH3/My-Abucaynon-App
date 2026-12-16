import { clerkMiddleware, createClerkClient, getAuth } from "@clerk/express";

import type { AuthAdapter } from "./middleware/auth";

/** Production auth: Clerk session tokens (Authorization: Bearer … from the app). */
export function clerkAuth(keys: { secretKey: string; publishableKey?: string }): AuthAdapter {
  const clerkClient = createClerkClient(keys);
  return {
    middleware: [clerkMiddleware({ clerkClient, ...keys })],
    getClerkUserId: (req) => getAuth(req).userId ?? null,
    getEmail: async (clerkUserId) => {
      const user = await clerkClient.users.getUser(clerkUserId);
      return user.primaryEmailAddress?.emailAddress ?? null;
    },
  };
}
