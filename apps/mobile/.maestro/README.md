# Maestro flows

End-to-end UI flows for [Maestro](https://maestro.dev). Install it once: `curl -fsSL "https://get.maestro.mobile.dev" | bash`.

| File | Flow |
| --- | --- |
| `03-file-a-report.yaml` | Flow 3: a verified resident files a report (Services → Report a Problem → Send). |
| `subflows/sign-in.yaml` | Email + password sign-in, used when the app starts signed out. |

## Before you run

- An emulator or simulator is running with the app installed.
- The test account is a **verified resident** that has accepted consent and has a profile.
- It has filed fewer than **5 reports today** (the daily limit). Each run files one.
- The app language is **English** (some steps match on-screen text).
- Point the app at the Neon **dev** branch API, never production.

## Run

Credentials come from your shell. Never commit them.

```bash
export MAESTRO_EMAIL='resident@example.com'
export MAESTRO_PASSWORD='...'
maestro test apps/mobile/.maestro/03-file-a-report.yaml
```

With a **development build**, also pass the Metro URL (URL-encoded) so the flow skips the dev launcher:

```bash
# iOS simulator
maestro test -e DEV_SERVER_URL=http%3A%2F%2Flocalhost%3A8081 apps/mobile/.maestro/03-file-a-report.yaml
# Android emulator
maestro test -e DEV_SERVER_URL=http%3A%2F%2F10.0.2.2%3A8081 apps/mobile/.maestro/03-file-a-report.yaml
```

Other overrides: `-e APP_ID=...`, `-e REPORT_TEXT=...`.
