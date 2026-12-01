#!/usr/bin/env node
/**
 * TEST-501.4: after a push, confirm GitHub Actions for HEAD before more pushes.
 * Usage: node confirm-ci.mjs [sha]
 * Exit 0 when the latest check workflow for the sha concluded success.
 */
import { execSync } from "node:child_process";

function resolveSha(raw) {
  try {
    return execSync(`git rev-parse --verify ${raw}^{commit}`, { encoding: "utf8" }).trim();
  } catch {
    return raw;
  }
}

const sha = resolveSha(process.argv[2] ?? "HEAD");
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
let runs = Array.isArray(body.workflow_runs) ? body.workflow_runs : [];
if (runs.length === 0) {
  // head_sha filter can lag; fall back to recent CI runs matching this commit.
  const recent = await fetch(
    "https://api.github.com/repos/JayDbb/mcgill-simulator/actions/runs?per_page=20",
    { headers },
  );
  if (recent.ok) {
    const all = await recent.json();
    runs = (all.workflow_runs ?? []).filter((run) => run.head_sha === sha);
  }
}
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
