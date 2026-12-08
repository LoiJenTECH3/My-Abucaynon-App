import { ERROR_CODES } from "@abucaynon/shared";
import { verifyWebhook } from "@clerk/express/webhooks";
import express, { Router } from "express";

import { inngest } from "../../jobs/client";
import { clerkUserCreated, clerkUserDeleted, clerkUserUpdated } from "../../jobs/events";
import { AppError } from "../../lib/errors";

/**
 * POST /api/webhooks/clerk. Public on purpose: Clerk deliveries carry no session,
 * so the Svix signature (`verifyWebhook`) is the only check. Needs the raw body,
 * so it is mounted before `express.json()`. It only queues work in Inngest and
 * answers fast; the database writes happen in the `sync-clerk-user` and
 * `delete-clerk-user` jobs.
 */
export function clerkWebhookRoutes({ signingSecret }: { signingSecret?: string }) {
  const router = Router();

  router.post("/clerk", express.raw({ type: "application/json", limit: "1mb" }), async (req, res) => {
    let evt;
    try {
      // Falls back to CLERK_WEBHOOK_SIGNING_SECRET when no secret is passed.
      evt = await verifyWebhook(req, signingSecret ? { signingSecret } : undefined);
    } catch {
      req.log.warn("Clerk webhook signature verification failed");
      throw new AppError(400, ERROR_CODES.VALIDATION, "errors.validation");
    }

    // Svix retries reuse the same svix-id, so Inngest drops duplicate deliveries.
    const dedupe = { id: req.header("svix-id") ?? undefined };

    if (evt.type === "user.created" || evt.type === "user.updated") {
      const u = evt.data;
      const primary = u.email_addresses.find((e) => e.id === u.primary_email_address_id) ?? u.email_addresses[0];
      const data = {
        clerkUserId: u.id,
        email: primary?.email_address ?? null,
        name: [u.first_name, u.last_name].filter(Boolean).join(" ") || null,
        imageUrl: u.image_url || null,
      };
      await inngest.send(
        evt.type === "user.created" ? clerkUserCreated.create(data, dedupe) : clerkUserUpdated.create(data, dedupe),
      );
    } else if (evt.type === "user.deleted" && evt.data.id) {
      await inngest.send(clerkUserDeleted.create({ clerkUserId: evt.data.id }, dedupe));
    }

    // 2xx tells Svix the delivery succeeded; an error above makes it retry.
    res.json({ received: true });
  });

  return router;
}
