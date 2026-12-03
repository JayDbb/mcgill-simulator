/** Server entry point: `node server/main.ts`. Serves API (+ optional dist/) on one port. */
import { createApp } from "./app.ts";
import { loadConfig } from "./config.ts";
import { createMailer } from "./mailer.ts";
import { openStorage } from "./storage/open.ts";

const config = loadConfig();
const storage = await openStorage(config);
const app = await createApp({ config, storage, mailer: createMailer(config) });
// Handlers go in before listening, so a signal sent as soon as the server reports ready is not lost.
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => {
    // Let startup finish first: closing storage underneath it would fail. Handlers run from the
    // event loop, so `started` below is always set by then.
    started
      .then(() => app.close())
      .then(
        () => process.exit(0),
        () => process.exit(1),
      );
  });
}

const started = app.listen();
const port = await started;
const site = config.staticRoot ? `; static ${config.staticRoot}` : "";
const db = config.databaseUrl ? "postgres" : "sqlite";
console.log(
  `server listening on ${config.host}:${port}; social features ${
    config.socialEnabled ? (config.publicHost ? "ON (public host)" : "ON (local only)") : "OFF"
  }; storage ${db}${site}`,
);
