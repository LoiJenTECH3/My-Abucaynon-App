# AGENTS.md: My Abucaynon App

"Every barangay service in one tap." This is a capstone project (ACLC College Ormoc City): a mobile-first Barangay Management System for residents and officials of **Brgy. Abucay, Tacloban City, Leyte**.

This file is the canonical guide for every coding agent (Claude Code, Codex, Cursor, Copilot, …). Tool-specific files such as `CLAUDE.md` import it and add only tool-specific notes.

## Source of truth: read before working

- [docs/SPEC.md](docs/SPEC.md): approved v1 scope, roles and permission matrix, feature rules, data model, assumptions, risks.
- [docs/IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md): conventions plus the technical design for each sprint.
- [PLAN.md](PLAN.md): the progress checklist.
  - When you finish a task, change its `- [ ]` to `- [x]`. Tick only finished work, never ahead.
  - Work only on what the user asks for, in sprint order unless told otherwise.

If a request conflicts with SPEC.md (for example, something marked out of scope), say so and ask before building it. If this file and SPEC.md disagree on the **stack**, this file wins (it is newer). Point out the mismatch so the docs get updated.

## Tech stack (pinned: never swap a tool silently)

Propose any change and let the user decide. Use exactly these packages:

| Area | Choice | Notes |
| --- | --- | --- |
| Language | **TypeScript**, strict everywhere | No `any` without a comment explaining why. |
| App | **Expo SDK 58**, React Native 0.88, React 19.3, **Expo Router** | Development builds (`expo-dev-client`), not Expo Go. |
| Navigation | **Native tabs** (`expo-router/native-tabs`) + native stacks | See [Navigation](#navigation-native-tabs-only). |
| Styling | NativeWind 4 + Tailwind 3 | Fall back to a StyleSheet token system only if the Sprint 0 spike fails. |
| Client data | TanStack Query (server state), Zustand (UI state), React Hook Form + Zod (forms) | |
| i18n / icons | i18next (EN + FIL); lucide-react-native for in-screen icons | Tab bar icons use SF Symbols / Material Symbols. |
| Auth | **Clerk**: `@clerk/expo` (app), `@clerk/express` (API) | Not the old `@clerk/clerk-expo`. Sign-in is **email + password** (the email is confirmed with a 6-digit code at sign-up; Forgot Password uses an emailed code), plus Google, Apple and Facebook (Facebook always uses Clerk's browser SSO). The mobile number is profile data, not a login: phone OTP is deferred because Clerk's free plan has no SMS. |
| API | Node + **Express 5**, REST under `/v1` | Zod validation, Helmet, CORS, Upstash Redis rate limits. |
| Database | **PostgreSQL on Neon** | Use the pooled connection string for the API and the direct one for migrations. |
| ORM | **Drizzle ORM + Drizzle Kit** | Schema, migrations and seed live in `packages/db`. |
| Images & files | **ImageKit** | Upload, storage, CDN delivery and on-the-fly transforms. |
| Background jobs | **Inngest** | Scheduled (cron) and event-driven functions served from the API. No BullMQ. |
| Push | Expo Push via `expo-notifications` | |
| Errors & monitoring | **Sentry**: `@sentry/react-native` (app), `@sentry/node` (API) | |
| Delivery | EAS Build / EAS Update | Android APK + iOS TestFlight. No store publishing in v1. |

### Stack rules

- **Check current docs first.** Expo, Clerk, Drizzle, Neon, ImageKit, Inngest and Sentry all ship breaking changes. Read the docs for the installed version before using an API, and never write one from memory (see [Expo has changed](#expo-has-changed-do-not-trust-your-training-data)).
- **Neon + Drizzle**
  - All schema changes go through Drizzle Kit: `drizzle-kit generate`, then `migrate`. Never hand-edit applied migrations.
  - Run multi-row writes inside `db.transaction(...)`. The Neon driver you pick must support interactive transactions; the HTTP-only driver does not.
  - Postgres enforces integrity: exclusion constraints, `FOR UPDATE` locks and unique indexes (see Architecture).
- **ImageKit**
  - The app never holds the ImageKit private key. The API issues short-lived upload auth params (token, expire, signature) after checking permission and verified status. The app then uploads straight to ImageKit.
  - Compress on the device before upload: about 1280px on the long edge, JPEG at about 70%. Retry failed uploads.
  - Store the ImageKit `fileId` and path in Postgres, not just a URL.
  - Request display sizes with ImageKit URL transforms (width, quality, format auto) so weak connections get small images.
  - Private files (report photos, request attachments, claim evidence) use **private files + signed URLs** with a short expiry. Only announcement and activity images may be public.
  - Validate the size limit and an allowed content-type list on the server.
- **Inngest**
  - Functions live in `apps/api/src/jobs/`, are registered with one Inngest client, and are served by the Express handler at `/api/inngest`.
  - Scheduled jobs use cron triggers in **Asia/Manila** (`TZ=Asia/Manila ...`). These include: expire pending bookings after 48h, auto-archive lost & found posts after 30 days plus the 3-day warning, "Remind me" pushes the day before an activity, and Expo push receipt checks.
  - Jobs must be **idempotent**, and each `step` must be safe to retry. Use Inngest concurrency / singleton or idempotency settings so the same job never runs twice at once. Don't hand-roll Postgres advisory locks.
  - Job status changes still go through `transition()` (same transaction, history, audit and notification).
- **Clerk**
  - Clerk only proves *who* the user is. Roles, permissions and verified status come from **our database**, never from Clerk metadata.
  - Sync users through Clerk webhooks (verified with `verifyWebhook`) and on first API call.
- **Sentry**
  - Initialize Sentry on both app and API. Wrap the root layout and attach the Express error handler.
  - Never send PII (names, addresses, phone numbers, report contents) in events or breadcrumbs. Scrub in `beforeSend`, and tag events with the internal user id only.
  - Upload source maps / debug symbols on EAS release builds (`SENTRY_AUTH_TOKEN` is an EAS secret).

## Repo layout

- A pnpm + Turborepo monorepo (`pnpm-lock.yaml`). Install from the repo root with pnpm; never npm or yarn.
- Env: the API and `packages/db` read the repo-root `.env` (Neon writes `DATABASE_URL*` there). The app reads `apps/mobile/.env`, which holds only `EXPO_PUBLIC_*` values.

```
apps/mobile      Expo app: routes in src/app/, features in src/features/<module>/
apps/api         Express 5 REST API (/v1): modules/<module>/{routes,service,repo}.ts, jobs/ (Inngest)
packages/db      Drizzle schema, migrations, seed
packages/shared  Zod schemas, status enums + transition tables, permission keys, i18n (en/fil)
```

Inside the app:

- `src/app/` holds **only route files and `_layout.tsx` files**, kept thin. Components, hooks and utils live outside it.
- Feature code lives in `src/features/<module>/` (`api.ts` for TanStack Query hooks, `components/`, `screens/`).
- Every server read and write goes through a TanStack Query hook. Never call `fetch` inside a component.
- Forms use React Hook Form with the Zod schema from `packages/shared`. Never redefine a schema on the client.
- Use `expo-image`, not React Native's `Image`.

## Navigation: native tabs only

This project **always** uses native tabs. **JavaScript tabs are not allowed anywhere.**

- Every tab navigator uses `NativeTabs` from **`expo-router/native-tabs`** (the stable SDK 58 path, not `unstable-native-tabs`).
- **Never** use `Tabs` from `expo-router`, `@react-navigation/bottom-tabs`, material-top-tabs, or a custom JS/headless tab bar. Never nest JS tabs inside native tabs.
- Inside a tab, navigate with a native **Stack** (`expo-router` `Stack`).
- **Five tabs at most.** That is Android's hard limit. Put extra destinations on screens within a tab (for example a "Services" hub), not in more tabs.
- **Every tab shows a visible text label** taken from an i18n key, never `hidden`. Seniors need text next to icons.
- Tab icons use `NativeTabs.Trigger.Icon` with `sf` (iOS) and `md` (Android) symbols, with optional `{ default, selected }` variants. lucide icons are for in-screen UI only.
- **The tab set is fixed.** Never add, remove or reorder tabs at runtime based on role, sign-in or verified status, because NativeTabs remounts and loses state. Instead:
  - Unverified residents see the same tabs. Submit actions send them to the "Visit the hall to verify" screen.
  - Staff/admin tools live in the role-gated `(staff)` route group with its **own** layout, not as extra resident tabs. If `(staff)` needs tabs, they are NativeTabs too (and never nested inside the resident NativeTabs).
- Don't style the tab bar with NativeWind; use NativeTabs props. Don't try to measure the tab bar height. On iOS 26+ the bar takes its look from the content behind it, so background props have no effect.
- Long lists inside a tab: set `disableTransparentOnScrollEdge` if the bar looks transparent over a `FlatList`.
- **Web (hall desktop export):** use the NativeTabs web fallback. Don't add a `_layout.web.tsx` with JS or headless tabs unless the user approves it.
  - Approved exception (2026-12-15): `(staff)/_layout.web.tsx` uses Expo Router headless tabs (`expo-router/ui`) as a sidebar at ≥1024px and a bottom bar below. Phones still use the NativeTabs in `(staff)/_layout.tsx`; keep both tab sets identical.
  - Approved exception (2026-12-16): `(tabs)/_layout.web.tsx` (the resident app) does the same, with the left sidebar on web. Phones still use the NativeTabs in `(tabs)/_layout.tsx`; keep both tab sets identical. Both web layouts share `components/navigation/WebTabsShell.tsx`.
- Use badges (`NativeTabs.Trigger.Badge`) for counts such as unread notifications, kept short like "9+".

Docs: https://docs.expo.dev/router/advanced/native-tabs/

## Architecture rules

- **Business logic lives in the API service layer.** The client only reflects state.
- **Permissions**
  - Keys are fixed in `packages/shared/permissions.ts`. Roles are editable bundles of those keys stored in the database.
  - Every API call checks the permission **and** the resident's verified status.
  - System roles (Resident, Super Admin) can't be deleted, and the last Super Admin can't be demoted.
- **Status changes** go only through `transition()` (`apps/api/src/lib/state-machine.ts`), which validates against `TRANSITIONS` in `packages/shared`. In one database transaction it writes the history row, the audit entry and the notification.
- **Audit:** every staff/admin write calls `audit()` in the same transaction. Viewing resident PII or a hidden reporter's identity also writes an audit entry.
- **Double booking is prevented in Postgres, not just in the UI.**
  - Court: a `btree_gist` exclusion constraint on `tstzrange`. Blocked periods are rows covered by the same constraint.
  - Equipment: `SELECT … FOR UPDATE` on inventory rows (locked in id order), then a quantity check.
  - SQLSTATE `23P01` maps to `BOOKING_CONFLICT`.
- **Create endpoints** take an `Idempotency-Key` header. Lists use cursor pagination.
- **Errors** use the shape `{ error: { code, message_key, details? } }`. The app translates `message_key`, so never hard-code English error text.
- **Status freshness:** push notification plus a TanStack Query refetch on focus, foreground, or pull-to-refresh. No websockets and no polling.

## Domain rules (quick reference; details in SPEC.md)

- **Unverified residents** can only browse announcements, activities, and lost & found. Every submit action sends them to "Visit the hall to verify". Verification happens in person, and staff tick Verified.
- **Documents (v1):** Barangay Clearance, Certificate of Residency, Certificate of Indigency.
  - No fees in the app.
  - Reference number format: `ABC-YYYY-NNNNNN`.
  - One open request per document type per resident.
- **Reports:**
  - Up to 3 photos; purok required; map pin optional.
  - The reporter can hide their name from the assigned official (staff still see it).
  - Limit of 5 reports per day.
  - Assignment goes by committee, and Tanod see only reports assigned to them.
- **Lost & Found:** claims are staff-mediated and residents never see each other's PII. Posts auto-archive after 30 days and can be renewed once.
- **Bookings:**
  - Court in 1-hour slots from 7:00 AM to 1:00 AM (the last slot ends the next day).
  - Equipment by whole days, picked up at the hall.
  - Reservation → paid at the hall (staff mark `paid_at`, no amounts) → approved, shown as **Booked**. Staff approve only paid bookings.
  - Pending bookings hold the slot; unpaid ones expire after 48h, paid ones never do.
  - Book 1–60 days ahead. Residents cancel only unpaid reservations, at least 24h before; paid ones are cancelled at the hall.
  - At most 2 active court bookings and 1 active equipment booking per resident.
- **Activities:** a "Remind me" toggle sends a push the day before. No RSVP.
- **Privacy (RA 10173):** versioned consent before the profile is created. Deleting an account scrubs PII (including ImageKit files that belong to the user) and keeps records under a pseudonymous ID.
- **Barangay facts:** Puroks **1–9**. Hall hours **Mon–Fri, 8:00–12:00 and 13:00–17:00**. Timezone **Asia/Manila**.

## UI / UX rules

- **Bilingual:** every user-facing string goes through an i18next key and must exist in both `en` and `fil`. Waray-Waray comes later, so nothing should be hard-coded.
- **Built for seniors and low digital literacy:**
  - Respect system font scaling; minimum 48dp tap targets; WCAG AA contrast.
  - Every pressable has `accessibilityRole` and an `accessibilityLabel` from an i18n key.
  - Icons are always paired with text.
  - Less-text UI (approved 2026-12-16): buttons, tabs and cards keep a short text label, but intros, hints and helper notes go behind an "i" (`components/ui/InfoButton.tsx`: `InfoButton`, `HeaderInfo`, `SectionHeader info`, `FormField hint`). Errors, statuses and deadlines stay on screen. Phones and web share one look (sky-blue backdrop, raised beveled cards, the deep-blue seal banner on Home, Services, Notifications and Profile); `MINIMAL` in `theme` only trims phone text and makes the services grid two columns.
- **Weak connections:** paginated lists, compressed images, ImageKit-sized thumbnails, upload retry, and clear error, empty and loading states on every screen.

## Expo has changed: do not trust your training data

Expo ships breaking changes every SDK release. Before writing code that touches an Expo, EAS or React Native API:

1. Read the major version of `expo` in `package.json` (currently **58**).
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v58.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt and follow its links to the specific page you need.

Rules:

- `ios/` and `android/` are generated (Continuous Native Generation). Never create or edit them by hand. Configure native behavior in `app.json` and config plugins.
- After adding a library with native code, the app needs a new development build. Tell the user it's needed and let them run it (`npx expo run:ios|android` or `npx eas-cli@latest build --profile development`). Don't start it yourself.
- Prefer Expo modules over third-party libraries.
- Use EAS CLI as `npx eas-cli@latest <command>` (or `bunx eas-cli` if `bun.lock` exists).

## Commands

> **Never run the app yourself.** The user already runs the dev server in a separate terminal. Do **not** run `npx expo start`, `npm start`, `npx expo run:ios|android`, `pnpm dev`, the API dev server, `inngest-cli dev`, or any other long-running dev or watch process. Don't start a build to "test" a change either. When a change needs checking in the running app, tell the user what to reload or look at and ask them to report back. Lint, typecheck, tests and one-off scripts are fine to run.

The commands below are for reference; the dev-server ones are for the user to run.

```bash
# run from the repo root
pnpm lint | pnpm typecheck | pnpm test                    # via turbo
pnpm --filter mobile exec expo install <pkg>             # ALWAYS for app deps
pnpm --filter mobile exec expo install --fix             # fix incompatible versions
(cd apps/mobile && npx expo-doctor)                     # diagnose dependency/config issues
pnpm db:generate                                         # drizzle-kit generate, then:
pnpm db:migrate                                          # apply migrations (unpooled URL)
pnpm db:up                                               # local Docker Postgres 17 (pnpm db:down to stop)
pnpm db:seed                                             # reference data (puroks, roles, ...)
pnpm --filter @abucaynon/db seed:demo                    # DEMO data; refuses the production branch

# dev servers (the user runs these, never the agent)
pnpm --filter mobile start                               # Expo, from apps/mobile
pnpm --filter api dev                                    # API on :4000
npx inngest-cli@latest dev                               # local Inngest dev server
```

**Definition of done:** lint and typecheck pass (and tests, once they exist), the PLAN.md item is ticked, and new strings exist in both `en` and `fil`.

## Workflow

- Branch from `main` and use Conventional Commits. Commit or push only when the user asks.
- Never put secrets in git. Add every new env var to `.env.example` with an empty value. Real values live in EAS secrets and the API host's environment settings.
  - Public in the app (`EXPO_PUBLIC_*`): Clerk publishable key, Sentry DSN, ImageKit URL endpoint and public key.
  - Server only: Clerk secret key, `DATABASE_URL` (Neon), ImageKit private key, `INNGEST_SIGNING_KEY`, `INNGEST_EVENT_KEY`, Upstash credentials, `SENTRY_AUTH_TOKEN`.
- Team: 3 members, with **Larkken on QA**. Each sprint ends with Larkken's QA checklist on Android and iOS builds.
