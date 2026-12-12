import {
  bookings,
  consents,
  documentRequests,
  documentTypes,
  profiles,
  puroks,
  reportCategories,
  reports,
  users,
  type Database,
} from "@abucaynon/db";
import {
  ACTIVE_BOOKING_STATUSES,
  ACTIVE_REPORT_STATUSES,
  ACTIVE_REQUEST_STATUSES,
  PRIVACY_POLICY_VERSION,
  STAFF_PERMISSIONS,
  type ActiveItem,
  type Me,
  type ProfileData,
} from "@abucaynon/shared";
import { and, desc, eq, inArray } from "drizzle-orm";

import { errors } from "../../lib/errors";
import type { CurrentUser } from "../../types";

export async function hasCurrentConsent(db: Database, userId: string) {
  const [row] = await db
    .select({ id: consents.id })
    .from(consents)
    .where(and(eq(consents.userId, userId), eq(consents.policyVersion, PRIVACY_POLICY_VERSION)));
  return Boolean(row);
}

export async function getMe(db: Database, user: CurrentUser): Promise<Me> {
  const [profileRow] = await db
    .select({ profile: profiles, purokName: puroks.name })
    .from(profiles)
    .innerJoin(puroks, eq(profiles.purokId, puroks.id))
    .where(eq(profiles.userId, user.id));

  return {
    id: user.id,
    email: user.email,
    locale: user.locale,
    role: user.role,
    permissions: user.permissions,
    verified: user.verified,
    verifiedAt: user.verifiedAt?.toISOString() ?? null,
    consentRequired: !(await hasCurrentConsent(db, user.id)),
    policyVersion: PRIVACY_POLICY_VERSION,
    isStaff: user.permissions.some((p) => STAFF_PERMISSIONS.includes(p)),
    profile: profileRow
      ? {
          firstName: profileRow.profile.firstName,
          middleName: profileRow.profile.middleName,
          lastName: profileRow.profile.lastName,
          suffix: profileRow.profile.suffix,
          birthdate: profileRow.profile.birthdate,
          sex: profileRow.profile.sex,
          civilStatus: profileRow.profile.civilStatus,
          purokId: profileRow.profile.purokId,
          purokName: profileRow.purokName,
          addressLine: profileRow.profile.addressLine,
          phone: profileRow.profile.phone,
        }
      : null,
  };
}

export async function acceptConsent(db: Database, userId: string) {
  await db
    .insert(consents)
    .values({ userId, policyVersion: PRIVACY_POLICY_VERSION })
    .onConflictDoNothing();
}

/** Consent comes first (RA 10173): no profile PII is stored before it. */
/** Stores the account email Clerk reports (Clerk owns it; we keep a copy for staff and notices). */
export async function setEmail(db: Database, userId: string, email: string) {
  await db.update(users).set({ email, updatedAt: new Date() }).where(eq(users.id, userId));
}

export async function saveProfile(db: Database, userId: string, data: ProfileData) {
  if (!(await hasCurrentConsent(db, userId))) throw errors.consentRequired();
  const values = {
    firstName: data.firstName,
    middleName: data.middleName ?? null,
    lastName: data.lastName,
    suffix: data.suffix ?? null,
    birthdate: data.birthdate,
    sex: data.sex,
    civilStatus: data.civilStatus,
    purokId: data.purokId,
    addressLine: data.addressLine,
    phone: data.phone,
  };
  await db
    .insert(profiles)
    .values({ userId, ...values })
    .onConflictDoUpdate({ target: profiles.userId, set: values });
}

export async function setLocale(db: Database, userId: string, locale: "en" | "fil") {
  await db.update(users).set({ locale }).where(eq(users.id, userId));
}

/** The resident's open requests, reports and bookings, newest first (max 20). */
export async function activeItems(db: Database, userId: string): Promise<ActiveItem[]> {
  const [requestRows, reportRows, bookingRows] = await Promise.all([
    db
      .select({
        id: documentRequests.id,
        referenceNo: documentRequests.referenceNo,
        code: documentTypes.code,
        status: documentRequests.status,
        date: documentRequests.createdAt,
      })
      .from(documentRequests)
      .innerJoin(documentTypes, eq(documentRequests.documentTypeId, documentTypes.id))
      .where(
        and(
          eq(documentRequests.userId, userId),
          inArray(documentRequests.status, [...ACTIVE_REQUEST_STATUSES]),
        ),
      )
      .orderBy(desc(documentRequests.createdAt))
      .limit(20),
    db
      .select({
        id: reports.id,
        code: reportCategories.code,
        status: reports.status,
        date: reports.createdAt,
      })
      .from(reports)
      .innerJoin(reportCategories, eq(reports.categoryId, reportCategories.id))
      .where(and(eq(reports.userId, userId), inArray(reports.status, [...ACTIVE_REPORT_STATUSES])))
      .orderBy(desc(reports.createdAt))
      .limit(20),
    db
      .select({ id: bookings.id, kind: bookings.kind, status: bookings.status, paidAt: bookings.paidAt, date: bookings.startsAt })
      .from(bookings)
      .where(and(eq(bookings.userId, userId), inArray(bookings.status, [...ACTIVE_BOOKING_STATUSES])))
      .orderBy(desc(bookings.startsAt))
      .limit(20),
  ]);

  const items: ActiveItem[] = [
    ...requestRows.map(
      (r): ActiveItem => ({
        kind: "request",
        id: r.id,
        referenceNo: r.referenceNo,
        subject: r.code,
        status: r.status,
        date: r.date.toISOString(),
      }),
    ),
    ...reportRows.map(
      (r): ActiveItem => ({
        kind: "report",
        id: r.id,
        referenceNo: null,
        subject: r.code,
        status: r.status,
        date: r.date.toISOString(),
      }),
    ),
    ...bookingRows.map(
      (b): ActiveItem =>
        b.kind === "court"
          ? {
              kind: "court_booking",
              id: b.id,
              referenceNo: null,
              subject: "court",
              status: b.status,
              paid: b.paidAt !== null,
              date: b.date.toISOString(),
            }
          : {
              kind: "equipment_booking",
              id: b.id,
              referenceNo: null,
              subject: "equipment",
              status: b.status,
              paid: b.paidAt !== null,
              date: b.date.toISOString(),
            },
    ),
  ];
  return items.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 20);
}
