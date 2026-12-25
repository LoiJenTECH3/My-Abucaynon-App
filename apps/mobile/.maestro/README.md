# Maestro flows

End-to-end UI flows for [Maestro](https://maestro.dev). Install it once: `curl -fsSL "https://get.maestro.mobile.dev" | bash`.

| File | Flow |
| --- | --- |
| `02-request-a-clearance.yaml` | Flow 2: a verified resident requests a Barangay Clearance (Services → Clearances & Certificates → Send). |
| `03-file-a-report.yaml` | Flow 3: a verified resident files a report (Services → Report a Problem → Send). |
| `subflows/signed-in.yaml` | Gets past the dev menu and the Welcome screen, and signs in if needed. Every flow starts with it. |
| `subflows/sign-in.yaml` | Email + password sign-in, used by `signed-in.yaml`. |

## Before you run

- An emulator or simulator is running with the app installed.
- The test account is a **verified resident** that has accepted consent and has a profile.
- It has filed fewer than **5 reports today** (the daily limit). Each run of flow 3 files one.
- It has **no open Barangay Clearance request** (one open request per document type). Each run of flow 2 opens one, so have staff release or reject it before the next run.
- The app language is **English** (some steps match on-screen text).
- Point the app at the Neon **dev** branch API, never production.

## Run

Credentials come from your shell. Never commit them.

```bash
export MAESTRO_EMAIL='resident@example.com'
export MAESTRO_PASSWORD='...'
maestro test apps/mobile/.maestro/03-file-a-report.yaml
maestro test apps/mobile/.maestro/   # every flow
```

With a **development build**, also pass the Metro URL (URL-encoded) so the flow skips the dev launcher:

```bash
# iOS simulator
maestro test -e DEV_SERVER_URL=http%3A%2F%2Flocalhost%3A8081 apps/mobile/.maestro/03-file-a-report.yaml
# Android emulator
maestro test -e DEV_SERVER_URL=http%3A%2F%2F10.0.2.2%3A8081 apps/mobile/.maestro/03-file-a-report.yaml
```

Other overrides: `-e APP_ID=...`, `-e REPORT_TEXT=...`.
