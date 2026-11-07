# CLAUDE.md: My Abucaynon App

@AGENTS.md

AGENTS.md is the canonical guide for this repo: stack, navigation (native tabs only), architecture, domain and UI rules, commands, and workflow. Put project rules there, not here, so every agent sees the same rules.

## Claude Code notes

- Use the installed skills when they fit, e.g. `clerk-expo` for Clerk work in the app and `clerk-webhooks` for user sync. Still check current docs as AGENTS.md says.
- Run lint and typecheck before saying a task is done.
