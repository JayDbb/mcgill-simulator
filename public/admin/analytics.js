/** FEAT-308 admin dashboard. Bearer = SERVER_ADMIN_TOKEN (or a moderator session). */

const TOKEN_KEY = "mcgill.admin.analytics.token.v1";

const tokenInput = document.getElementById("token");
const authError = document.getElementById("auth-error");
const filters = document.getElementById("filters");
const main = document.getElementById("main");
const status = document.getElementById("status");
const rangeSelect = document.getElementById("range");

tokenInput.value = sessionStorage.getItem(TOKEN_KEY) ?? "";

function rangeMs() {
  const now = Date.now();
  const value = rangeSelect.value;
  if (value === "all") return { from: 0, to: now };
  if (value === "1") {
    const start = Date.UTC(new Date(now).getUTCFullYear(), new Date(now).getUTCMonth(), new Date(now).getUTCDate());
    return { from: start, to: now };
  }
  if (value === "2") {
    const start = Date.UTC(new Date(now).getUTCFullYear(), new Date(now).getUTCMonth(), new Date(now).getUTCDate()) - 86_400_000;
    return { from: start, to: start + 86_400_000 };
  }
  const days = Number(value);
  return { from: now - days * 86_400_000, to: now };
}

async function api(section) {
  const token = tokenInput.value.trim();
  const { from, to } = rangeMs();
  const url = `/api/mod/analytics?section=${encodeURIComponent(section)}&from=${from}&to=${to}`;
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err = new Error(body.error ?? `http-${response.status}`);
    err.status = response.status;
    throw err;
  }
  return body;
}

function metric(label, value, def, live) {
  const el = document.createElement("div");
  el.className = "metric";
  el.innerHTML = `
    <div class="label">${label}${live ? ' <span class="live">live</span>' : ' <span class="live" style="color:var(--muted)">historical</span>'}</div>
    <div class="value">${value}</div>
    ${def ? `<div class="def">${def}</div>` : ""}
  `;
  return el;
}

function fillTable(tbody, rows, emptyCols) {
  tbody.replaceChildren();
  if (!rows.length) {
    const tr = document.createElement("tr");
    tr.innerHTML = `<td class="empty" colspan="${emptyCols}">0 — no data in this range</td>`;
    tbody.append(tr);
    return;
  }
  for (const row of rows) tbody.append(row);
}

async function refresh() {
  authError.hidden = true;
  status.hidden = false;
  status.textContent = "Loading…";
  try {
    const [overviewBody, funnelBody, breakdownBody, areasBody, retentionBody] = await Promise.all([
      api("overview"),
      api("funnel"),
      api("breakdown"),
      api("areas"),
      api("retention"),
    ]);
    sessionStorage.setItem(TOKEN_KEY, tokenInput.value.trim());
    filters.hidden = false;
    main.hidden = false;

    const overview = overviewBody.overview;
    const defs = overview.definitions ?? {};
    const grid = document.getElementById("overview");
    grid.replaceChildren(
      metric("Visitors", overview.visitors, defs.visitors),
      metric("Unique visitors", overview.uniqueVisitors, defs.uniqueVisitors),
      metric("Players", overview.players, defs.players),
      metric("Online now", overview.onlineNow, defs.onlineNow, true),
      metric("Peak online", overview.peakOnline, defs.peakOnline, true),
      metric("Avg active play (ms)", overview.averageActivePlayMs, defs.averageActivePlayMs),
      metric("Visit → play", `${(overview.visitToPlayRate * 100).toFixed(1)}%`, defs.visitToPlayRate),
      metric("Return %", `${(overview.percentReturn * 100).toFixed(1)}%`, defs.percentReturn),
      metric("Landmarks discovered", overview.landmarksDiscovered, defs.landmarksDiscovered),
      metric("Avg load (ms)", overview.averageLoadMs, defs.averageLoadMs),
      metric("Avg FPS", overview.averageFps ?? "—", defs.averageFps),
    );

    const funnelRows = (funnelBody.funnel ?? []).map((step) => {
      const tr = document.createElement("tr");
      tr.innerHTML = `<td>${step.step}</td><td>${step.name}</td><td>${step.count}</td>
        <td>${(step.rateFromFirst * 100).toFixed(1)}%</td><td>${(step.dropFromPrevious * 100).toFixed(1)}%</td>`;
      return tr;
    });
    fillTable(document.getElementById("funnel"), funnelRows, 5);

    const breakdownRows = (breakdownBody.rows ?? []).map((row) => {
      const tr = document.createElement("tr");
      tr.innerHTML = `<td>${row.key}</td><td>${row.count}</td>`;
      return tr;
    });
    fillTable(document.getElementById("breakdown"), breakdownRows, 2);

    const areaRows = (areasBody.areas ?? []).map((row) => {
      const tr = document.createElement("tr");
      tr.innerHTML = `<td>${row.areaX},${row.areaZ}</td><td>${row.mode}</td><td>${row.count}</td>`;
      return tr;
    });
    fillTable(document.getElementById("areas"), areaRows, 3);

    const retentionRows = (retentionBody.retention ?? []).map((row) => {
      const tr = document.createElement("tr");
      tr.innerHTML = `<td>${row.cohortDay}</td><td>${row.size}</td><td>${row.day1}</td><td>${row.day7}</td><td>${row.day30}</td>`;
      return tr;
    });
    fillTable(document.getElementById("retention"), retentionRows, 5);

    status.textContent = `Updated ${new Date().toLocaleString()} · public traffic only`;
  } catch (error) {
    filters.hidden = true;
    main.hidden = true;
    authError.hidden = false;
    authError.textContent = error.status === 401
      ? "401 unauthorized — set SERVER_ADMIN_TOKEN on the server and paste that value here."
      : error.status === 403
        ? "403 forbidden — this token is a signed-in account without moderator access."
        : error.status === 503
          ? "503 — social is off and no matching SERVER_ADMIN_TOKEN was accepted."
          : String(error.message ?? error);
    status.hidden = true;
  }
}

document.getElementById("load").addEventListener("click", () => void refresh());
document.getElementById("refresh").addEventListener("click", () => void refresh());
rangeSelect.addEventListener("change", () => void refresh());
document.getElementById("csv").addEventListener("click", async () => {
  try {
    const body = await api("csv");
    const blob = new Blob([body.csv ?? ""], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "analytics.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  } catch (error) {
    authError.hidden = false;
    authError.textContent = String(error.message ?? error);
  }
});
