import { config } from "dotenv";
import { defineConfig } from "drizzle-kit";

const envFiles = {
  perf: "apps/receiver/.env.perf",
  prod: "apps/receiver/.env",
} as const;

const target = (process.env.APP_ENV ?? "perf") as keyof typeof envFiles;
const path = envFiles[target];
if (!path) throw new Error(`Unknown APP_ENV "${target}" (use perf | prod)`);

config({ path, override: true });

if (!process.env.DATABASE_URL)
  throw new Error(`DATABASE_URL missing in ${path}`);

// Guard: perf must only ever touch a local database.
// Allowlist (not a blocklist of cloud domains) so any new provider is rejected too.
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", "::1"]);
let dbHost: string;
try {
  dbHost = new URL(process.env.DATABASE_URL).hostname;
} catch {
  throw new Error(`DATABASE_URL in ${path} is not a valid URL`);
}
if (target === "perf" && !LOCAL_HOSTS.has(dbHost)) {
  throw new Error(
    `Refusing to run: APP_ENV=perf but DATABASE_URL host is "${dbHost}" (expected localhost). Check ${path}.`,
  );
}

console.log(`drizzle → ${target} (${path}) host=${dbHost}`);

export default defineConfig({
  out: "./drizzle",
  schema: "./packages/shared/src/db/schema.ts",
  dialect: "postgresql",
  dbCredentials: { url: process.env.DATABASE_URL },
});
