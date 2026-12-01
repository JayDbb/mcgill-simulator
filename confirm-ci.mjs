#!/usr/bin/env node
/**
 * TEST-501.4: after a push, confirm GitHub Actions for HEAD before more pushes.
 * Usage: node confirm-ci.mjs [sha]
 * Exit 0 when the latest check workflow for the sha concluded success.
 */
import { execSync } from "node:child_process";

const sha = process.argv[2] ?? execSync("git rev-parse HEAD", { encoding: "utf8" }).trim();
const url = `https://api.github.com/repos/JayDbb/mcgill-simulator/actions/runs?head_sha=${sha}&per_page=5`;
const headers = {
  Accept: "application/vnd.github+json",
  "User-Agent": "mcgill-simulator-confirm-ci",
};
if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

const res = await fetch(url, { headers });
if (!res.ok) {
  console.error(`CI status unread for ${sha}: HTTP ${res.status}`);
  console.error("Run npm run check locally in a fresh clone if the API is unavailable.");
  process.exit(2);
}
const body = await res.json();
const runs = Array.isArray(body.workflow_runs) ? body.workflow_runs : [];
const check = runs.find((run) => run.name === "CI" || run.path?.includes("ci.yml")) ?? runs[0];
if (!check) {
  console.error(`No Actions runs yet for ${sha}. Wait and retry.`);
  process.exit(3);
}
console.log(`${check.name}: ${check.status}/${check.conclusion ?? "pending"} → ${check.html_url}`);
if (check.status !== "completed") process.exit(4);
if (check.conclusion !== "success") {
  console.error("CI failed. Fix or revert before pushing more (AGENT.md Green main).");
  process.exit(1);
}
