# My Abucaynon App: Build Checklist

Tracks progress on [docs/IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md), which has the details. The scope is defined in [docs/SPEC.md](docs/SPEC.md).

How to use: when an item is done (merged, CI green, QA-checked), change `- [ ]` to `- [x]`. Add a date or PR number at the end if useful, e.g. `- [x] Item (#12, 2026-11-03)`.

---

## Prerequisites (outside the code)

- [ ] Confirm the defense date and sprint length (assumed: ~6 months, 2-week sprints)
- [ ] Confirm the monthly budget (assumed: $10–25/month + $99/yr Apple)
- [x] Confirm team members and roles (assumed: 3 people, Larkken on QA)
- [x] Barangay: real list of puroks -> (Purok 1 - 9)
- [x] Barangay: hall office hours -> Monday to Friday (8-12Noon and 1-5pm)
- [ ] Barangay: Kagawad / committee list
- [ ] Barangay: required fields for Clearance, Residency, Indigency (proposal in `DEFAULT_DOCUMENT_FIELDS`, 2026-12-12: Clearance cedula no.; Residency years lived here; Indigency household size, income source, income range. Civil status is on the profile. Waiting for the hall to confirm)
- [ ] Barangay: equipment inventory counts (chairs, tables, tents)
- [ ] Barangay + adviser: privacy policy text, Data Protection Officer name, retention approval
- [ ] Apple Developer account ($99/yr) and Expo account
- [x] Service accounts: Clerk (dev + prod), Neon, ImageKit, Inngest, Upstash, Sentry, Railway/Render (keys in `.env`, 2026-12-08)

---

## Sprint 0: Foundation

### Monorepo

- [ ] Commit the template cleanup currently in the working tree
- [x] Move the Expo app into `apps/mobile/` (git mv), remove npm lockfile and `reset-project` script (2026-12-08, not yet committed)
- [x] Root `package.json` with pnpm + turbo scripts (`dev`, `build`, `lint`, `typecheck`, `test`) (2026-12-08, not yet committed)
- [x] `pnpm-workspace.yaml`, `turbo.json`, `tsconfig.base.json` (strict) (2026-12-08, not yet committed)
- [ ] Verify a single copy of react-native (`pnpm why react-native`) and the app boots from the monorepo (single copy, 0.88.1, confirmed 2026-12-08; boot check left)

### Shared packages

- [x] `packages/shared`: permission keys + default role bundles (2026-12-08, not yet committed)
- [x] `packages/shared`: status enums + allowed-transition tables (2026-12-08, not yet committed)
- [x] `packages/shared`: EN/FIL i18n files + key-parity test (2026-12-12, not yet committed)
- [x] `packages/db`: Drizzle setup, `drizzle.config.ts`, migrations folder (2026-12-08, not yet committed)
- [ ] `packages/db`: local Postgres via docker-compose (files added 2026-12-12; tick after the first successful `pnpm db:up`)
- [x] `packages/db`: seed script (puroks, roles, permissions, document types, categories, committees, inventory, Super Admin) (2026-12-08, not yet committed)

### API skeleton

- [x] `apps/api` Express 5 app with Helmet, CORS, pino logging (2026-12-08, not yet committed)
- [x] Error middleware + standard error shape (2026-12-08, not yet committed)
- [x] `GET /healthz` (2026-12-08, not yet committed)
- [x] Vitest + Supertest setup against a test database (2026-12-08, not yet committed)

### Mobile baseline

- [x] Install core libraries with `npx expo install` (Clerk, TanStack Query, Zustand, RHF, i18next, Sentry, lucide) (2026-12-08, not yet committed)
- [ ] NativeWind spike on iOS / Android / web (fallback: StyleSheet tokens, record ADR)
- [ ] Update `app.json`: name, bundle IDs, `web.output` for staff SPA, `web.bundler: metro` (bundle IDs and `web.bundler` done; name is still `My_Abucaynon_App` and `web.output` is `server`)
- [x] Root layout with providers (Query, i18n, Sentry) (2026-12-08, not yet committed)

### Delivery

- [ ] `eas.json` profiles: development, preview (APK / TestFlight), production
- [ ] GitHub Actions CI: install, lint, typecheck, test (with Postgres service)
- [ ] Husky + lint-staged + Prettier + ESLint
- [x] `.env.example` for API and mobile; secrets in EAS / host only (2026-12-08, not yet committed)
- [ ] Deploy API to staging with migrations on deploy
- [ ] Sentry receiving errors from app and API
- [ ] Root `CLAUDE.md` (stack, commands, conventions) + `docs/adr/0001-monorepo.md` (`CLAUDE.md` + `AGENTS.md` done; ADR not written)

---

## Sprint 1: Auth, consent, profile, permissions

- [x] Clerk sign-up / sign-in screens (custom, large text), matched to `design/Authentication-Flow.png`: email + password Log In with Remember me, Sign Up (name, email, mobile, password) + email code, Forgot Password (emailed code → new password), public Terms / Privacy pages (2026-12-08, not yet committed)
- [x] Google + Apple sign-in on the `(auth)` Sign In and Sign Up screens: one shared `useSocialSignIn` hook, native sheets in dev builds, browser SSO fallback (2026-12-08, not yet committed)
- [x] Facebook sign-in button on Log In via Clerk browser SSO (`oauth_facebook`), EN + FIL strings (2026-12-11, not yet committed; needs Facebook enabled on the Clerk instance)
- [x] API auth chain: Clerk middleware → load user (lazy upsert) → permission check → verified check (2026-12-08, not yet committed)
- [x] `GET /v1/me` (user, profile, role, permissions, verified, consentRequired) (2026-12-08, not yet committed)
- [x] Data privacy consent screen + `POST /v1/me/consent` (versioned) (2026-12-08, not yet committed)
- [x] Complete profile screen + `PUT /v1/me/profile` + `GET /v1/puroks` (2026-12-08, not yet committed)
- [x] Route guard: onboarding → consent → profile → home (2026-12-08, not yet committed)
- [x] Pending-verification banner + "Visit the hall to verify" screen (2026-12-08, not yet committed)
- [x] `useCan(permission)` hook; staff area hidden for non-staff: role-gated `(staff)` group + `GET /v1/staff/summary` (2026-12-08, not yet committed)
- [x] Language picker on first launch (persisted)
- [x] Clerk `user.created` webhook → Inngest `sync-clerk-user` job → upsert into `users` (dev mode, no Inngest keys) (2026-12-08, not yet committed)
- [x] Clerk `user.updated` + `user.deleted` webhooks → Inngest `sync-clerk-user` / `delete-clerk-user` jobs: profile, inbox and reminders erased, records kept under the pseudonymous id, audited; device tokens still to revoke once Sprint 3 adds them (2026-12-08, not yet committed)
- [x] Tests: permission matrix, consent gate, webhook signature (2026-12-08, not yet committed)
- [ ] QA checklist passed (iOS + Android)

## Sprint 2: Verification, audit, design system

- [x] Design system components (Button, Text, Card, ListItem, StatusBadge, Timeline, EmptyState, ErrorState, FormField, Screen) (Text + ListItem added 2026-12-14, plus `SearchBar`; not yet committed)
- [x] Staff web shell (sidebar on desktop, tabs on mobile) (2026-12-15, not yet committed: NativeTabs on phones, headless-tabs `_layout.web.tsx` on web, approved exception recorded in AGENTS.md; `web.output` is still `server`, tracked in Sprint 0)
- [x] `audit()` helper; audit entries on every staff write and on PII views (resident record view + verify, 2026-12-13, not yet committed; later staff tools must keep calling it)
- [x] Residents directory (search, filter by purok / verified) (2026-12-13, not yet committed)
- [x] Resident detail + Verify action (ID type + last 4 recorded) (2026-12-13, not yet committed; ID kept only in the audit entry, inbox notification sent, push waits for Sprint 3)
- [x] FIL translations for all existing strings (2026-12-13, parity test green; native-speaker review is in Sprint 11)
- [ ] QA checklist passed

## Sprint 3: Push, notifications, announcements

- [x] Notification permission prompt after onboarding + `POST /v1/devices` (2026-12-15, not yet committed; not yet tried on a phone); also `DELETE /v1/devices` on sign-out, tokens revoked on account deletion
- [ ] APNs / FCM credentials configured via EAS (needs `npx eas-cli@latest init` first: app.json has no EAS projectId, so no push token can be issued yet)
- [x] `notify()` outbox + Expo push dispatcher (chunks of 100) (2026-12-15, not yet committed; not yet tried on a phone); Inngest nudge + 1-minute cron backstop
- [x] Push receipts job (remove invalid tokens) (2026-12-15, not yet committed; not yet tried on a phone)
- [x] Deep links from push to the right screen (2026-12-15, not yet committed; not yet tried on a phone)
- [x] Notifications inbox (list, mark read, unread badge) (2026-12-08, not yet committed)
- [x] R2 presigned upload helper (ImageKit upload auth instead of R2, per the AGENTS.md stack; IMPLEMENTATION_PLAN.md still says R2)
- [x] Announcements manager (create, edit, pin, urgent, image) (2026-12-15, not yet committed; not yet tried on a phone); delete added 2026-12-16 (audited, image removed)
- [x] Urgent announcement broadcast push to all devices (2026-12-15, not yet committed; not yet tried on a phone); once per announcement
- [x] Resident announcements feed + detail (2026-12-08, not yet committed)
- [x] Verification push now sent when staff verify a resident (2026-12-15, not yet committed; not yet tried on a phone)
- [x] Tests: chunking, re-dispatch idempotency, token cleanup (2026-12-15, `apps/api/test/push.test.ts`)
- [ ] QA checklist passed

## Sprint 4: Requests (resident side)

- [x] Document types catalog with `required_fields` definitions
- [x] Reference number generator `ABC-YYYY-NNNNNN`
- [x] One-open-request-per-type rule (partial unique index)
- [x] Idempotency-Key middleware (shared `lib/idempotency.ts`; DB-backed key per row, not Redis; staff announcements included)
- [x] Dynamic request form (purpose + type-specific fields)
- [x] Submit → reference number confirmation
- [x] My Requests list
- [x] Request detail: status timeline + QR code
- [x] Needs Info: edit and resubmit
- [ ] QA checklist passed

## Sprint 5: Requests (staff side)

- [x] `transition()` state machine helper (history + audit + notify in one transaction)
- [x] Requests queue (filters, oldest first, age shown)
- [x] Process request: allowed actions only, rejection reasons
- [x] Counter mode (web): search/scan reference → confirm ID → Release (the queue's search box; USB scanners type the reference; no camera scan)
- [x] Attachments: on-device compression, presigned upload, signed viewing
- [x] Tests: all valid/invalid transitions, notification + audit per action
- [ ] Maestro flow 2 (request a clearance)
- [ ] QA checklist passed

## Sprint 6: Reports (resident side)

- [x] Report form: category, description, purok, landmark, hide-identity toggle
- [x] Optional map pin (`expo-location` + `react-native-maps`)
- [x] Up to 3 photos, compressed; retry on failed uploads
- [x] Rate limit 5 reports/day; flagged users blocked (enforced in Postgres under a row lock instead of Upstash, which isn't set up yet)
- [x] My Reports list + report detail (timeline, public remarks): staff remarks show under their timeline step
- [ ] QA checklist passed

## Sprint 7: Reports (staff and officials)

- [x] Committees CRUD + members (Super Admin): Dashboard → Committees (delete only when no problem type uses the committee)
- [x] Category → default committee mapping (Dashboard → Committees → Problem types)
- [x] Staff reports board (filters) + assign / reassign (Staff Tools → Requests → Reports; assignees are the category committee's members, or every official/Tanod while that committee has none)
- [x] "Assigned to me" list for officials and Tanod (same board, scoped by the API; dashboard tile)
- [x] Public remarks vs internal notes (remarks with each status change; internal notes for staff and the assignee only)
- [x] Hidden reporter identity enforced in API + audited reveal
- [x] Close as invalid/duplicate + flag user (flag/unflag from the report or the resident record, `reports.assign`; flagged users can't send reports)
- [x] Tests: identity hiding, Tanod sees only assigned reports
- [ ] Maestro flow 3 (file a report)
- [ ] QA checklist passed

## Sprint 8: Court bookings

- [x] Migration: `btree_gist` + court exclusion constraint (incl. blocked periods)
- [x] Map conflict error (23P01) to `BOOKING_CONFLICT`
- [x] `GET /v1/court/availability` (served at `/v1/bookings/court/availability`)
- [ ] Calendar: month view → day view with hourly slots (7:00 AM – 1:00 AM)
- [x] Select consecutive slots + booking form
- [x] Settings-driven limits (1–60 days ahead, max 2 active, hours)
- [x] Staff block dates / slots (Court Schedule: close a free stretch with a reason, reopen a block; `POST/DELETE /v1/staff/bookings/court/blocks`, audited)
- [x] Test: 50 concurrent bookings for one slot → exactly 1 succeeds
- [ ] QA checklist passed

## Sprint 9: Equipment, holds, booking staff tools

- [ ] Inventory CRUD (staff)
- [x] Equipment booking: date range + item lines
- [x] Allocation with row locks (no over-allocation)
- [x] Pending holds inventory; 48h auto-expire job (Inngest singleton instead of an advisory lock, per AGENTS.md)
- [x] Resident cancel (≥24h before start)
- [x] My Bookings list + booking detail
- [ ] Staff bookings calendar: mark paid (at the hall) / approve (paid only) / reject / picked up / returned / completed (2026-12-16: Bookings tab with Court Schedule + Rentals Inventory; Approvals view done: mark paid / approve (paid only) / reject with reason, via transitionBooking() with booking_status_history. 2026-12-17: rental handover done in Rentals Inventory: Hand over (picked up) / Mark returned, overdue rentals stay counted as out. Still to do: court in use / completed)
- [x] Test: concurrent over-allocation, 48h expiry
- [ ] Maestro flow 5 (book court / rent equipment)
- [ ] QA checklist passed

## Sprint 10: Lost & Found and Activities

### Lost & Found

- [ ] Board with Lost/Found tabs, search, category/date filters
- [x] Post item (one photo)
- [ ] "This is mine" claim → staff queue → Returned (no PII shared)
- [ ] Moderation: hide/remove with reason
- [ ] Daily job: warn at 27 days, archive at 30, delete photos 90 days after archive
- [ ] Renew once
- [ ] Maestro flow 4 (lost & found)

### Activities

- [ ] Activities manager (staff CRUD)
- [ ] Resident list + month calendar + detail
- [x] "Remind me" toggle (2026-12-08, not yet committed)
- [ ] Daily reminder job (08:00 Asia/Manila, for next-day activities)
- [ ] QA checklist passed

## Sprint 11: Analytics, roles UI, hardening

- [ ] Analytics views: request turnaround, report resolution, booking counts, weekly active users
- [ ] Staff analytics dashboard (web) + CSV export
- [ ] Audit log viewer (Super Admin)
- [ ] Roles & users UI (edit bundles, assign roles, last-Super-Admin guard)
- [ ] Settings screen (booking limits, hours)
- [ ] Home dashboard finalized (6 tiles, announcements, my active items)
- [ ] Profile: delete account, privacy policy, help/user guide, about
- [ ] Accessibility pass (200% text, TalkBack, VoiceOver, contrast)
- [ ] Full Filipino review by a native speaker
- [ ] k6 load test (10k users seeded, p95 < 500ms on staging)
- [ ] Security review (auth on every route, IDOR tests, rate limits, secrets)
- [ ] QA checklist passed

## Sprint 12: Release and evaluation

- [ ] Demo seed data across all statuses
- [ ] Maestro suite for flows 1–7 passing
- [ ] Android APK (EAS preview) distributed
- [ ] iOS TestFlight build distributed to testers
- [ ] SUS evaluation with residents
- [ ] SUS evaluation with officials/staff
- [ ] SUS scores computed and written up
- [ ] Bug bash + fixes (EAS Update channel ready)
- [ ] Sentry: no unresolved crash groups
- [ ] Defense script + backup demo video
