#!/usr/bin/env node
/**
 * TEST-501.5: confirm pack validation is reproducible on this machine.
 * Runs data:check twice and compares stdout fingerprints.
 */
import { execSync } from "node:child_process";
import { createHash } from "node:crypto";

function run() {
  return execSync("npm run data:check", { encoding: "utf8" });
}

const first = run();
const second = run();
const a = createHash("sha256").update(first).digest("hex");
const b = createHash("sha256").update(second).digest("hex");
console.log(first.trim().split("\n").slice(-4).join("\n"));
if (a !== b) {
  console.error("Pack check output differed between consecutive runs.");
  process.exit(1);
}
console.log(`pack identity ok (${a.slice(0, 12)}…)`);
