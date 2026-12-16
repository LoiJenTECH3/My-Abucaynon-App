# App Store privacy checklist: My Abucaynon App

For the team filling in App Store Connect. Based on what the app collects in v1 (SPEC.md) and the Privacy Policy in [PRIVACY_POLICY.md](PRIVACY_POLICY.md). Re-check this list whenever a sprint adds a new kind of data (push tokens in Sprint 3, photos in Sprints 5–10, map pins in Sprint 6).

## Before submitting

| Apple requirement (App Review Guidelines) | Status |
| --- | --- |
| 5.1.1(i): privacy policy link in App Store Connect | Publish `PRIVACY_POLICY.md` (and the Filipino copy) at a public URL, then paste the URL in App Information → Privacy Policy URL. |
| 5.1.1(i): privacy policy easy to find inside the app | Done: Sign Up, Data Privacy Consent and Profile → Privacy Policy. Readable before sign-in. |
| 5.1.1(ii): consent before collecting personal data | Done: versioned consent screen before the profile is created. |
| 5.1.1(v): account deletion inside the app | **Not done.** Profile → Delete Account only shows a "visit the hall" message. Apple requires the app itself to start the deletion. The backend part (Clerk `user.deleted` → scrub job) is done. |
| 4.8: Sign in with Apple when Google sign-in is offered | Done. |
| App Tracking Transparency | Not needed: no tracking, no ads, no advertising identifier. |

## App Privacy answers ("nutrition label")

Tracking: **No**. None of the data below is used to track users across other companies' apps or websites.

| Apple data type | Collected | Linked to the user | Purpose |
| --- | --- | --- | --- |
| Contact Info: Name | Yes | Yes | App Functionality |
| Contact Info: Email Address | Yes | Yes | App Functionality |
| Contact Info: Phone Number | Yes | Yes | App Functionality |
| Contact Info: Physical Address (purok, street) | Yes | Yes | App Functionality |
| Identifiers: User ID | Yes | Yes | App Functionality |
| User Content: Photos or Videos (report, lost & found, attachments) | Yes, from Sprint 5 | Yes | App Functionality |
| User Content: Other User Content (requests, reports, posts) | Yes | Yes | App Functionality |
| Location: Precise Location (optional report pin) | Yes, from Sprint 6 | Yes | App Functionality |
| Usage Data: Product Interaction (last active date) | Yes | Yes | Analytics |
| Diagnostics: Crash Data | Yes (Sentry) | Yes (internal user id) | App Functionality |
| Diagnostics: Performance Data / Other Diagnostic Data | Yes (Sentry) | Yes (internal user id) | App Functionality |
| Other Data: birthdate, sex, ID type + last 4 characters | Yes | Yes | App Functionality |

Not collected: Health & Fitness, Financial Info, Contacts, Browsing History, Search History (lost & found searches are not stored), Sensitive Info as Apple defines it, Advertising Data, Purchases.

## Philippine requirements (RA 10173) still open

These are outside the code and come from PLAN.md prerequisites:

1. The barangay names its Data Protection Officer and registers with the NPC if required. Put the DPO's official email in `DPO_EMAIL` (`packages/shared/src/constants.ts`).
2. The barangay and the adviser approve the policy text and the retention periods in section 8.
3. Sign data processing agreements (or accept the providers' DPAs) with Clerk, Neon, ImageKit, Inngest, Upstash, Sentry and the API host, since they process data for the barangay (RA 10173 Sec. 14 and 21).
4. Keep a record of processing activities and a breach response plan (72-hour notice to the NPC and affected residents).

Any change to the policy text: bump `PRIVACY_POLICY_VERSION`, update `PRIVACY_POLICY_EFFECTIVE`, update the two Markdown copies to match, and republish the URL.
