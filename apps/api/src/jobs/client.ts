import { Inngest } from "inngest";

/**
 * The API's single Inngest client. Development mode only for now: it talks to the
 * local Inngest Dev Server (`npx inngest-cli@latest dev`) and needs no event or
 * signing keys. Production keys (INNGEST_EVENT_KEY / INNGEST_SIGNING_KEY) come later.
 */
export const inngest = new Inngest({ id: "abucaynon-api", isDev: true });
