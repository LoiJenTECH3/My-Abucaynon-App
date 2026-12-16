import type { Database } from "@abucaynon/db";
import { cron } from "inngest";

import { broadcastAnnouncement, checkReceipts, dispatchPending, type PushSender } from "../lib/push";
import { inngest } from "./client";
import { announcementUrgent, notificationsCreated } from "./events";

/**
 * Pushes new inbox rows. Runs when a request nudges it and every minute as a
 * backstop (e.g. if the nudge was lost). Rows are claimed before sending, and
 * the singleton skips overlapping runs, so nothing is pushed twice.
 */
export function createDispatchNotifications(db: Database, sender: PushSender) {
  return inngest.createFunction(
    {
      id: "dispatch-notifications",
      singleton: { mode: "skip" },
      triggers: [notificationsCreated, cron("TZ=Asia/Manila * * * * *")],
    },
    async ({ step }) => step.run("dispatch", () => dispatchPending(db, sender)),
  );
}

/** Every 15 minutes: read Expo push receipts and drop tokens of uninstalled apps. */
export function createCheckPushReceipts(db: Database, sender: PushSender) {
  return inngest.createFunction(
    {
      id: "check-push-receipts",
      singleton: { mode: "skip" },
      triggers: [cron("TZ=Asia/Manila */15 * * * *")],
    },
    async ({ step }) => step.run("check", () => checkReceipts(db, sender)),
  );
}

/** Urgent announcement → push to every device, once (guarded by `broadcast_at`). */
export function createBroadcastUrgentAnnouncement(db: Database, sender: PushSender) {
  return inngest.createFunction(
    {
      id: "broadcast-urgent-announcement",
      triggers: [announcementUrgent],
      concurrency: { key: "event.data.announcementId", limit: 1 },
    },
    async ({ event, step }) => step.run("broadcast", () => broadcastAnnouncement(db, sender, event.data.announcementId)),
  );
}

/**
 * Nudges the dispatcher after a commit. Never fails the request: if Inngest is
 * unreachable the 1-minute cron still sends the push.
 */
export function requestPushDispatch() {
  inngest.send(notificationsCreated.create()).catch(() => undefined);
}
