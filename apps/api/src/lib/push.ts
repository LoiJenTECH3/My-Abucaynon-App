import { announcements, deviceTokens, notifications, pushTickets, users, type Database, type Tx } from "@abucaynon/db";
import { en, fil } from "@abucaynon/shared/i18n";
import { and, eq, inArray, isNull, lt, sql } from "drizzle-orm";

// ── Expo push service (plain HTTP API, so tests can swap in a fake) ──

export type PushMessage = { to: string; title: string; body: string; data: { url: string | null }; sound: "default" };
export type PushTicket = { status: "ok"; id: string } | { status: "error"; message?: string; details?: { error?: string } };
export type PushReceipt = { status: "ok" } | { status: "error"; message?: string; details?: { error?: string } };

export type PushSender = {
  /** At most 100 messages per call (Expo's limit). Tickets come back in the same order. */
  send(messages: PushMessage[]): Promise<PushTicket[]>;
  /** Receipts by ticket id; ids with no receipt yet are missing from the result. */
  getReceipts(ids: string[]): Promise<Record<string, PushReceipt>>;
};

const EXPO_PUSH = "https://exp.host/--/api/v2/push";
export const PUSH_CHUNK = 100;
const RECEIPT_CHUNK = 300;

export function createExpoPushSender(accessToken?: string): PushSender {
  const post = async (path: string, body: unknown) => {
    const res = await fetch(`${EXPO_PUSH}/${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`Expo push ${path} failed: HTTP ${res.status}`);
    return (await res.json()) as { data?: unknown };
  };
  return {
    send: async (messages) => ((await post("send", messages)).data ?? []) as PushTicket[],
    getReceipts: async (ids) => ((await post("getReceipts", { ids })).data ?? {}) as Record<string, PushReceipt>,
  };
}

export function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

const isDeviceGone = (t: PushTicket | PushReceipt) => t.status === "error" && t.details?.error === "DeviceNotRegistered";

/**
 * Sends messages in chunks of 100. Keeps ok tickets for the receipt check, drops
 * tokens Expo already says are gone, and reports which tokens' chunks failed.
 */
async function sendAll(db: Database, sender: PushSender, messages: PushMessage[]) {
  const failedTokens = new Set<string>();
  for (const part of chunk(messages, PUSH_CHUNK)) {
    let tickets: PushTicket[];
    try {
      tickets = await sender.send(part);
    } catch {
      for (const m of part) failedTokens.add(m.to);
      continue;
    }
    const ok: { id: string; token: string }[] = [];
    const gone: string[] = [];
    tickets.forEach((ticket, i) => {
      const token = part[i]?.to;
      if (!token) return;
      if (ticket.status === "ok") ok.push({ id: ticket.id, token });
      else if (isDeviceGone(ticket)) gone.push(token);
    });
    if (ok.length) await db.insert(pushTickets).values(ok).onConflictDoNothing();
    if (gone.length) await db.delete(deviceTokens).where(inArray(deviceTokens.token, gone));
  }
  return failedTokens;
}

// ── Translation (push text is rendered on the server, in each user's language) ──

const DICTS = { en, fil } as const;

/** Looks up a dotted i18n key and fills {{params}}; falls back to English, then the key. */
export function translate(key: string, params: Record<string, string>, locale: "en" | "fil" | null): string {
  const find = (dict: unknown) =>
    key.split(".").reduce<unknown>((node, part) => (node && typeof node === "object" ? (node as Record<string, unknown>)[part] : undefined), dict);
  const raw = find(DICTS[locale ?? "en"]) ?? find(en);
  const text = typeof raw === "string" ? raw : key;
  return text.replace(/\{\{(\w+)\}\}/g, (_, name: string) => params[name] ?? "");
}

// ── Inbox + push outbox ──

export type NotificationInput = {
  type: string;
  entityType?: string;
  entityId?: string;
  titleKey: string;
  bodyKey: string;
  params?: Record<string, string>;
  /** App path opened from the inbox or the push, e.g. `/requests/<id>`. */
  url?: string;
};

/**
 * Adds inbox rows inside the caller's transaction. Push goes out after commit:
 * the dispatcher picks up every row whose `push_status` is still null.
 */
export async function notify(tx: Tx, userIds: string[], n: NotificationInput) {
  if (userIds.length === 0) return;
  await tx.insert(notifications).values(
    userIds.map((userId) => ({
      userId,
      type: n.type,
      entityType: n.entityType ?? null,
      entityId: n.entityId ?? null,
      titleKey: n.titleKey,
      bodyKey: n.bodyKey,
      params: n.params ?? {},
      url: n.url ?? null,
    })),
  );
}

/**
 * Pushes waiting inbox rows. Rows are claimed (null → "sending") under
 * SKIP LOCKED before anything is sent, so a retry or a second run never sends
 * the same row twice. Every row ends "sent", "no_device" or "failed"; the inbox
 * keeps it either way.
 */
export async function dispatchPending(db: Database, sender: PushSender, batch = 500) {
  let sent = 0;
  for (;;) {
    const claimed = await db
      .update(notifications)
      .set({ pushStatus: "sending" })
      .where(
        inArray(
          notifications.id,
          db
            .select({ id: notifications.id })
            .from(notifications)
            .where(isNull(notifications.pushStatus))
            .orderBy(notifications.createdAt)
            .limit(batch)
            .for("update", { skipLocked: true }),
        ),
      )
      .returning();
    if (claimed.length === 0) return { sent };

    const userIds = [...new Set(claimed.map((n) => n.userId))];
    const devices = await db
      .select({ token: deviceTokens.token, userId: deviceTokens.userId, locale: users.locale })
      .from(deviceTokens)
      .innerJoin(users, eq(users.id, deviceTokens.userId))
      .where(and(inArray(deviceTokens.userId, userIds), isNull(users.deletedAt)));

    const messages: { notificationId: string; message: PushMessage }[] = [];
    for (const n of claimed) {
      for (const d of devices.filter((x) => x.userId === n.userId)) {
        messages.push({
          notificationId: n.id,
          message: {
            to: d.token,
            title: translate(n.titleKey, n.params, d.locale),
            body: translate(n.bodyKey, n.params, d.locale),
            data: { url: n.url },
            sound: "default",
          },
        });
      }
    }

    const failedTokens = await sendAll(db, sender, messages.map((m) => m.message));
    const failed = new Set(messages.filter((m) => failedTokens.has(m.message.to)).map((m) => m.notificationId));
    const withDevice = new Set(messages.map((m) => m.notificationId));
    const status = (id: string) => (failed.has(id) ? "failed" : withDevice.has(id) ? "sent" : "no_device");
    for (const value of ["sent", "no_device", "failed"] as const) {
      const ids = claimed.filter((n) => status(n.id) === value).map((n) => n.id);
      if (ids.length) await db.update(notifications).set({ pushStatus: value }).where(inArray(notifications.id, ids));
    }
    sent += messages.filter((m) => !failedTokens.has(m.message.to)).length;
    if (claimed.length < batch) return { sent };
  }
}

/**
 * Urgent announcement → push to every registered device, without inbox rows
 * (residents read it in the announcements feed). `broadcast_at` is claimed
 * first, so each announcement is broadcast at most once.
 */
export async function broadcastAnnouncement(db: Database, sender: PushSender, announcementId: string) {
  const [a] = await db
    .update(announcements)
    .set({ broadcastAt: new Date() })
    .where(and(eq(announcements.id, announcementId), eq(announcements.urgent, true), isNull(announcements.broadcastAt)))
    .returning({ id: announcements.id, title: announcements.title, body: announcements.body });
  if (!a) return { sent: 0 };

  const tokens = await db
    .select({ token: deviceTokens.token })
    .from(deviceTokens)
    .innerJoin(users, eq(users.id, deviceTokens.userId))
    .where(isNull(users.deletedAt));
  const body = a.body.length > 160 ? `${a.body.slice(0, 157)}…` : a.body;
  const failed = await sendAll(
    db,
    sender,
    tokens.map(({ token }) => ({ to: token, title: a.title, body, data: { url: `/announcements/${a.id}` }, sound: "default" })),
  );
  return { sent: tokens.length - failed.size };
}

/**
 * Checks receipts for tickets older than 15 minutes (Expo's advice) and deletes
 * tokens whose device is gone. Checked tickets are removed, and so are tickets
 * past Expo's 24h receipt lifetime.
 */
export async function checkReceipts(db: Database, sender: PushSender, now = new Date()) {
  const due = await db
    .select()
    .from(pushTickets)
    .where(lt(pushTickets.createdAt, new Date(now.getTime() - 15 * 60_000)))
    .orderBy(pushTickets.createdAt)
    .limit(3000);
  let removed = 0;
  for (const part of chunk(due, RECEIPT_CHUNK)) {
    const receipts = await sender.getReceipts(part.map((t) => t.id));
    const gone = part.filter((t) => receipts[t.id] && isDeviceGone(receipts[t.id] as PushReceipt)).map((t) => t.token);
    if (gone.length) {
      const deleted = await db.delete(deviceTokens).where(inArray(deviceTokens.token, gone)).returning({ token: deviceTokens.token });
      removed += deleted.length;
    }
    await db.delete(pushTickets).where(inArray(pushTickets.id, part.map((t) => t.id)));
  }
  await db.delete(pushTickets).where(lt(pushTickets.createdAt, sql`now() - interval '24 hours'`));
  return { checked: due.length, removed };
}
