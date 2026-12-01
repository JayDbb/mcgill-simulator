/** Server entry point: `node server/main.ts`. Local use only; nothing deploys it. */
import { createApp } from "./app.ts";
import { loadConfig } from "./config.ts";
import { consoleMailer } from "./mailer.ts";
import { SqliteStorage } from "./storage/sqlite.ts";

const config = loadConfig();
const app = createApp({ config, storage: new SqliteStorage(config.dbPath), mailer: consoleMailer });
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
console.log(`server listening on ${config.host}:${port}; social features ${config.socialEnabled ? "ON (local only)" : "OFF"}`);
