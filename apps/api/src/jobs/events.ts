import { eventType } from "inngest";
import { z } from "zod";

const clerkUserData = z.object({
  clerkUserId: z.string().min(1),
  email: z.string().nullable(),
});

/** Sent by the Clerk webhook when someone signs up; consumed by `syncClerkUser`. */
export const clerkUserCreated = eventType("clerk/user.created", { schema: clerkUserData });

/** Sent when a user changes their name, email or avatar in Clerk; consumed by `syncClerkUser`. */
export const clerkUserUpdated = eventType("clerk/user.updated", { schema: clerkUserData });

/** Sent when a Clerk account is deleted; consumed by `deleteClerkUser`. */
export const clerkUserDeleted = eventType("clerk/user.deleted", {
  schema: z.object({ clerkUserId: z.string().min(1) }),
});

/**
 * One lock per Clerk user, shared by every user job (scope "env"), so a sync and a
 * delete for the same person never run at the same time.
 */
export const perClerkUser = {
  key: '"clerk-user-" + event.data.clerkUserId',
  limit: 1,
  scope: "env",
} as const;

/** Sent after a transaction adds inbox rows; the dispatcher pushes them (a 1-minute cron backs it up). */
export const notificationsCreated = eventType("notifications/created");

/** Sent when an urgent announcement is published; consumed by `broadcastUrgentAnnouncement`. */
export const announcementUrgent = eventType("announcements/urgent", {
  schema: z.object({ announcementId: z.uuid() }),
});
