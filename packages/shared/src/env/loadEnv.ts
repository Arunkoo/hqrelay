// PURPOSE:
//   Pick the right "address book" (.env file) BEFORE anything connects
//   to Postgres, Redis or RabbitMQ.
//
//   APP_ENV=perf  -> load .env.perf (laptop's Docker containers)
//                    and REFUSE to start if any address is not localhost.
//   anything else -> load the normal .env (or nothing, in Docker, where
//                    env_file already put the values in process.env).
//
// WHY THERE IS NO FUNCTION HERE:
//   redis.ts, db/client.ts and rabbitmq.config.ts read process.env the
//   moment they are imported. So this file must DO its work the moment
//   IT is imported, and be imported before them.

import { config } from "dotenv";
import path from "path";

const target = process.env.APP_ENV ?? "prod";

// The three addresses that must point at local during a perf run.
const MUST_BE_LOCAL = ["DATABASE_URL", "REDIS_URL", "RABBITMQ_URL"] as const;
const LOCAL_HOSTS = ["localhost", "127.0.0.1"];

if (target === "perf") {
  const file = path.resolve(process.cwd(), ".env.perf");
  const result = config({ path: file, override: true, quiet: true });
  if (result.error) {
    // File missing or unreadable -> stop. Never fall back to .env here.
    throw new Error(`[env] perf: could not load ${file}`);
  }

  // Check every address. Crash on the first bad one: a perf run that
  // starts against production is far worse than one that doesn't start.
  const hosts: Record<string, string> = {};
  for (const name of MUST_BE_LOCAL) {
    const value = process.env[name];
    if (!value) {
      throw new Error(`[env] perf: ${name} is missing in ${file}`);
    }

    let host: string;
    try {
      host = new URL(value).hostname;
    } catch {
      throw new Error(`[env] perf: ${name} is not a valid URL`);
    }

    if (!LOCAL_HOSTS.includes(host)) {
      throw new Error(
        `[env] perf: ${name} points at "${host}", expected localhost. Refusing to start.`,
      );
    }
    hosts[name] = host;
  }

  console.log(
    `[env] target=perf db=${hosts.DATABASE_URL} redis=${hosts.REDIS_URL} mq=${hosts.RABBITMQ_URL}`,
  );
} else {
  config({
    path: path.resolve(process.cwd(), ".env"),
    override: false,
    quiet: true,
  });
  console.log(`[env] target=${target}`);
}

export {};
