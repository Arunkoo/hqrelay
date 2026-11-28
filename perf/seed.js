// Seeds 150 projects + endpoints into the LOCAL perf Postgres. Refuses any non-local host.
const path = require("node:path");
const fs = require("node:fs");
const crypto = require("node:crypto");
require("dotenv").config({ path: path.join(__dirname, "../apps/receiver/.env.perf") });
const postgres = require("postgres");

const PROJECT_COUNT = 150;
const ENDPOINT_URL = "http://localhost:4000/hook";

// Safety guard: never touch anything but a local database.
const dbUrl = new URL(process.env.DATABASE_URL);
if (!["localhost", "127.0.0.1"].includes(dbUrl.hostname)) {
  console.error(`Refusing to seed: DATABASE_URL host is "${dbUrl.hostname}", not localhost.`);
  process.exit(1);
}

async function main() {
  const sql = postgres(process.env.DATABASE_URL);
  const runTs = Date.now();

  try {
    const result = await sql.begin(async (tx) => {
      const projectRows = Array.from({ length: PROJECT_COUNT }, (_, i) => ({
        name: `perf-${runTs}-${i}`,
        api_key: `perf-${runTs}-${i}`,
      }));
      const projects = await tx`
        INSERT INTO projects ${tx(projectRows, "name", "api_key")} RETURNING id`;

      const endpointRows = projects.map((p) => ({
        project_id: p.id,
        url: ENDPOINT_URL,
        secret: crypto.randomBytes(32).toString("hex"),
      }));
      await tx`INSERT INTO endpoints ${tx(endpointRows, "project_id", "url", "secret")}`;

      return endpointRows.map((e) => ({ projectId: e.project_id, secret: e.secret }));
    });

    fs.writeFileSync(path.join(__dirname, "projects.json"), JSON.stringify(result, null, 2));
    console.log(`DB: ${dbUrl.hostname}:${dbUrl.port || 5432}`);
    console.log(`Created ${result.length} projects -> perf/projects.json`);
  } finally {
    await sql.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
