/** Server entry point: `node server/main.ts`. Local use only; nothing deploys it. */
import { createApp } from "./app.ts";
import { loadConfig } from "./config.ts";
import { consoleMailer } from "./mailer.ts";
import { SqliteStorage } from "./storage/sqlite.ts";

const config = loadConfig();
const app = createApp({ config, storage: new SqliteStorage(config.dbPath), mailer: consoleMailer });
const port = await app.listen();
console.log(`server listening on ${config.host}:${port}; social features ${config.socialEnabled ? "ON (local only)" : "OFF"}`);

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => {
    app.close().then(
      () => process.exit(0),
      () => process.exit(1),
    );
  });
}
