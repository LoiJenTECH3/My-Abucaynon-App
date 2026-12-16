import { config } from "dotenv";
import { defineConfig } from "drizzle-kit";

// Neon writes DATABASE_URL* to the repo-root .env (`neon deploy`).
config({ path: "../../.env", quiet: true });

// Migrations use the direct (unpooled) connection; the API uses the pooled one.
const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
if (!url) throw new Error("Set DATABASE_URL_UNPOOLED (or DATABASE_URL) in the repo-root .env");

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/schema.ts",
  out: "./migrations",
  dbCredentials: { url },
  strict: true,
  verbose: true,
});
