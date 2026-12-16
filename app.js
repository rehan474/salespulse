import {
  generateDataset, computeKpis, buildFunnel, funnelConversion,
  bucketSeries, sparklinePoints, formatMoney, formatDelta,
  channelMix, activityHeatmap, buildReport, leadsToCsv,
} from "./src/engine.js";

const data = generateDataset({ seed: 42, days: 90 });
let range = 30;
const $ = (id) => document.getElementById(id);
const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const initials = (name) => name.split(" ").map((w) => w[0]).slice(0, 2).join("");

function renderKpis() {
  const k = computeKpis(data.daily, range);
  const windowRows = data.daily.slice(-range);
  const cards = [
    { label: "Revenue", num: k.revenue.value, fmt: formatMoney, delta: k.revenue.delta, series: bucketSeries(windowRows, "revenue", 14), color: "#38e1c6" },
    { label: "Conversion rate", num: k.conversionRate.value * 100, fmt: (v) => `${v.toFixed(1)}%`, delta: k.conversionRate.delta, series: windowRows.map((d) => d.conversions / d.leads), color: "#5b8cff" },
    { label: "Conversations", num: k.conversations.value, fmt: (v) => Math.round(v).toLocaleString(), delta: k.conversations.delta, series: bucketSeries(windowRows, "conversations", 14), color: "#9a7bff" },
    { label: "New leads", num: k.leads.value, fmt: (v) => Math.round(v).toLocaleString(), delta: k.leads.delta, series: bucketSeries(windowRows, "leads", 14), color: "#ffb454" },
  ];
  $("kpis").innerHTML = cards.map((c) => `
    <article class="kpi" style="--c:${c.color}">
      <small>${c.label}</small>
      <div class="value" data-num="${c.num}">0</div>
      <div class="delta ${c.delta >= 0 ? "up" : "down"}">${c.delta >= 0 ? "▲" : "▼"} ${formatDelta(c.delta)} <span>vs prior ${range}d</span></div>
      <svg viewBox="0 0 120 38" preserveAspectRatio="none" aria-hidden="true">
        <polyline points="${sparklinePoints(c.series, 120, 38)}" fill="none" stroke="${c.color}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>
      </svg>
    </article>`).join("");

  document.querySelectorAll(".kpi .value").forEach((el, i) => countUp(el, cards[i].num, cards[i].fmt));
  const ai = Math.round(k.aiResolution.value * 100);
  $("side-ai").textContent = `${ai}%`;
  $("side-ai-meter").style.width = `${ai}%`;
  $("rev-total").textContent = `${formatMoney(k.revenue.value)} · ${range} days`;
}

function renderChart() {
  const rows = data.daily.slice(-range);
  const revenue = bucketSeries(rows, "revenue", Math.min(15, range));
  const leads = bucketSeries(rows, "leads", Math.min(15, range));
  const conv = bucketSeries(rows, "conversions", Math.min(15, range));
  const rates = conv.map((c, i) => c / Math.max(1, leads[i]));

  const W = 720, H = 260, pad = 34;
  const maxRev = Math.max(...revenue) * 1.12;
  const maxRate = Math.max(...rates) * 1.25;
  const step = (W - pad * 2) / revenue.length;
  const barW = Math.min(30, step * 0.58);
  const y = (v) => H - pad - (v / maxRev) * (H - pad * 2);
  const ry = (v) => H - pad - (v / maxRate) * (H - pad * 2);

  const grid = [0.25, 0.5, 0.75, 1].map((f) => {
    const gy = H - pad - f * (H - pad * 2);
    return `<line x1="${pad}" x2="${W - pad}" y1="${gy}" y2="${gy}" stroke="#1c2a3f" stroke-dasharray="3 5"/>
            <text x="${pad - 6}" y="${gy + 4}" fill="#8fa3bb" font-size="10.5" text-anchor="end">${formatMoney(maxRev * f)}</text>`;
  }).join("");

  const bars = revenue.map((v, i) => {
    const x = pad + i * step + (step - barW) / 2;
    return `<rect x="${x.toFixed(1)}" y="${y(v).toFixed(1)}" width="${barW}" height="${(H - pad - y(v)).toFixed(1)}" rx="5" fill="url(#barGrad)"><title>${formatMoney(v)} revenue</title></rect>`;
  }).join("");

  const line = rates.map((v, i) =>
    `${(pad + i * step + step / 2).toFixed(1)},${ry(v).toFixed(1)}`).join(" ");
  const dots = rates.map((v, i) =>
    `<circle cx="${(pad + i * step + step / 2).toFixed(1)}" cy="${ry(v).toFixed(1)}" r="3.2" fill="#070b12" stroke="#38e1c6" stroke-width="2"><title>${(v * 100).toFixed(1)}% conversion</title></circle>`).join("");

  $("revenue-chart").innerHTML = `
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Revenue and conversion chart">
      <defs><linearGradient id="barGrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#5b8cff"/><stop offset="1" stop-color="#27457e"/>
      </linearGradient></defs>
      ${grid}${bars}
      <polyline points="${line}" fill="none" stroke="#38e1c6" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>
      ${dots}
    </svg>`;
}

function renderFunnel() {
  const funnel = buildFunnel(data.leads);
  const colors = [["#38e1c6", "#2bb39e"], ["#4fd8e8", "#38a8c6"], ["#5b8cff", "#4166c9"], ["#9a7bff", "#7156d6"], ["#ffb454", "#e08a2e"]];
  const max = funnel[0].count || 1;
  $("funnel-note").textContent =
    `${funnel[0].count} active leads · ${(funnelConversion(funnel) * 100).toFixed(0)}% reach Won`;
  $("funnel").innerHTML = funnel.map((f, i) => `
    <div class="funnel-row">
      <div class="meta"><b>${f.stage}</b><span>${f.count} leads · ${formatMoney(f.value)} pipeline</span></div>
      <div class="funnel-bar" style="width:${Math.max(16, (f.count / max) * 100)}%;--c1:${colors[i][0]};--c2:${colors[i][1]}">${Math.round((f.count / max) * 100)}%</div>
    </div>`).join("");
}

function renderInbox() {
  const unread = data.conversations.filter((c) => c.unread).length;
  $("unread-pill").textContent = unread;
  $("inbox-tag").textContent = `${unread} unread`;
  $("inbox-list").innerHTML = data.conversations.map((c, i) => `
    <div class="thread ${i === 0 ? "selected" : ""}" data-thread="${c.id}" tabindex="0">
      <div class="avatar">${initials(c.contact)}</div>
      <div class="body">
        <div class="top"><b>${esc(c.contact)} · ${esc(c.company)}</b><time>${c.minutesAgo < 60 ? `${c.minutesAgo}m` : `${Math.round(c.minutesAgo / 60)}h`} ago</time></div>
        <p>${esc(c.snippet)}</p>
        <div class="sub"><span class="chip">${esc(c.channel)}</span><span class="chip ${c.sentiment === "positive" ? "pos" : ""}">${c.sentiment}</span><span>Agent ${esc(c.agent)} · score ${c.score}</span></div>
      </div>
      ${c.unread ? '<span class="unread-dot" title="Unread"></span>' : ""}
    </div>`).join("");
  document.querySelectorAll(".thread").forEach((el) => {
    const select = () => {
      document.querySelectorAll(".thread").forEach((t) => t.classList.remove("selected"));
      el.classList.add("selected");
      const thread = data.conversations.find((c) => c.id === el.dataset.thread);
      if (thread?.unread) { thread.unread = false; renderInbox(); }
    };
    el.addEventListener("click", select);
    el.addEventListener("keydown", (e) => { if (e.key === "Enter") select(); });
  });
}

let visibleLeads = data.leads;
function renderLeads(filter = "") {
  const q = filter.trim().toLowerCase();
  const rows = data.leads.filter((l) =>
    !q || `${l.company} ${l.contact} ${l.channel} ${l.stage} ${l.grade}`.toLowerCase().includes(q));
  visibleLeads = rows;
  const barColor = { Hot: "#ff6b81", Warm: "#ffb454", Cool: "#5b8cff", Cold: "#8fa3bb" };
  $("lead-rows").innerHTML = rows.length ? rows.map((l) => `
    <tr>
      <td class="lead-name"><b>${esc(l.company)}</b><small>${esc(l.contact)} · ${l.messages} msgs · agent ${esc(l.agent)}</small></td>
      <td>${esc(l.channel)}</td>
      <td>${esc(l.stage)}</td>
      <td>${formatMoney(l.value)}</td>
      <td><div class="score-cell"><span class="score-track"><i style="width:${l.score}%;background:${barColor[l.grade]}"></i></span><b>${l.score}</b></div></td>
      <td><span class="badge ${l.grade}">${l.grade}</span></td>
    </tr>`).join("")
    : `<tr><td colspan="6" class="empty">No leads match “${esc(filter)}”.</td></tr>`;
}

function renderAgents() {
  $("agent-grid").innerHTML = data.agents.map((a) => `
    <article class="agent">
      <div class="head"><div class="avatar">${a.name[0]}</div><div><b>${esc(a.name)}</b><small>${esc(a.role)}</small></div></div>
      <div class="rev">${formatMoney(a.revenue)} <small>attributed revenue</small></div>
      <div class="row"><span>Resolution rate</span><b>${Math.round(a.resolutionRate * 100)}%</b></div>
      <div class="meter"><i style="width:${Math.round(a.resolutionRate * 100)}%"></i></div>
      <div class="row"><span>Conversations</span><b>${a.handled.toLocaleString()}</b></div>
      <div class="row"><span>Meetings booked</span><b>${a.meetings}</b></div>
      <div class="row"><span>Avg response</span><b>${a.avgResponseSec}s</b></div>
      <div class="row"><span>Satisfaction</span><b>${a.satisfaction.toFixed(1)} / 5</b></div>
    </article>`).join("");
}

function renderRange() { renderKpis(); renderChart(); }

document.querySelectorAll(".range button").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".range button").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    range = Number(btn.dataset.range);
    renderRange();
  });
});
$("lead-search").addEventListener("input", (e) => renderLeads(e.target.value));

// Press "/" anywhere to jump to lead search; Escape clears it.
function focusLeadSearch() { $("lead-search").focus(); $("lead-search").select(); }
document.addEventListener("keydown", (e) => {
  const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || "");
  if (e.key === "/" && !typing) { e.preventDefault(); focusLeadSearch(); }
  if (e.key === "Escape" && document.activeElement === $("lead-search")) {
    $("lead-search").value = ""; renderLeads(""); $("lead-search").blur();
  }
});
document.querySelectorAll("#nav a").forEach((link) => {
  link.addEventListener("click", () => {
    document.querySelectorAll("#nav a").forEach((a) => a.classList.remove("active"));
    link.classList.add("active");
  });
});

renderRange();
renderFunnel();
renderInbox();
renderLeads();
renderAgents();

function countUp(el, target, fmt) {
  const start = performance.now(), dur = 850;
  const tick = (now) => {
    const p = Math.min(1, (now - start) / dur);
    el.textContent = fmt(target * (1 - (1 - p) ** 3));
    if (p < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

function renderChannelMix() {
  const mix = channelMix(data.leads);
  const colors = ["#38e1c6", "#5b8cff", "#9a7bff", "#ffb454"];
  const R = 44, C = 2 * Math.PI * R;
  let offset = 0;
  const segments = mix.map((m, i) => {
    const len = m.share * C;
    const seg = `<circle cx="59" cy="59" r="${R}" fill="none" stroke="${colors[i]}" stroke-width="15"
      stroke-dasharray="${Math.max(0, len - 3)} ${C - len + 3}" stroke-dashoffset="${-offset}"
      transform="rotate(-90 59 59)"><title>${esc(m.channel)}: ${m.count} leads</title></circle>`;
    offset += len;
    return seg;
  }).join("");
  $("channel-mix").innerHTML = `
    <div class="donut-wrap">
      <svg viewBox="0 0 118 118" role="img" aria-label="Channel mix donut">${segments}
        <text x="59" y="56" text-anchor="middle" fill="#e8eef7" font-size="19" font-weight="750">${data.leads.length}</text>
        <text x="59" y="73" text-anchor="middle" fill="#8fa3bb" font-size="10">active leads</text>
      </svg>
      <div class="donut-legend">${mix.map((m, i) => `
        <div><i style="background:${colors[i]}"></i>${esc(m.channel)}<span>${m.count} · ${formatMoney(m.value)}</span></div>`).join("")}
      </div>
    </div>`;
}

function renderHeatmap() {
  const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const grid = activityHeatmap();
  $("heatmap").innerHTML = `<div class="heat">${grid.map((row, d) =>
    `<small>${days[d]}</small>` + row.map((v, b) =>
      `<i style="opacity:${(0.08 + v * 0.92).toFixed(2)}" title="${days[d]} ${String(b * 2).padStart(2, "0")}:00 — ${Math.round(v * 100)}% activity"></i>`).join("")
  ).join("")}</div>`;
}

// Simulated live feed (demo data) — rotates agent events.
const FEED_EVENTS = [
  ["✉", "<b>Aria</b> qualified a new lead from WhatsApp", "just now"],
  ["◎", "<b>Nova Interiors</b> score rose to 81 — Hot", "1m ago"],
  ["⬢", "<b>Kai</b> booked a demo meeting for tomorrow", "3m ago"],
  ["✉", "<b>Nova</b> resolved a pricing question on web chat", "5m ago"],
  ["◧", "<b>Harbor Hotels</b> moved to Proposal stage", "8m ago"],
  ["⬢", "<b>Rex</b> re-engaged 12 dormant leads by email", "12m ago"],
  ["◎", "<b>Vertex Fitness</b> opened the proposal twice", "16m ago"],
  ["✉", "<b>Aria</b> sent a follow-up on Instagram", "21m ago"],
];
let feedIndex = 0, feedTimer = null;
function pushFeedItem() {
  const [icon, text, when] = FEED_EVENTS[feedIndex % FEED_EVENTS.length];
  feedIndex++;
  const feed = $("live-feed");
  feed.insertAdjacentHTML("afterbegin",
    `<div class="feed-item"><span class="ic">${icon}</span><div><p>${text}</p><small>${when}</small></div></div>`);
  while (feed.children.length > 5) feed.lastElementChild.remove();
}
function startFeed() {
  for (let i = 0; i < 5; i++) pushFeedItem();
  feedTimer = setInterval(pushFeedItem, 6000);
}
$("live-toggle").addEventListener("click", (e) => {
  if (feedTimer) { clearInterval(feedTimer); feedTimer = null; e.target.textContent = "Resume"; }
  else { feedTimer = setInterval(pushFeedItem, 6000); e.target.textContent = "Pause"; }
});

// Accent themes, remembered between visits.
function setAccent(name) {
  document.documentElement.dataset.accent = name;
  document.querySelectorAll(".swatch").forEach((s) => s.classList.toggle("active", s.dataset.accent === name));
  try { localStorage.setItem("salespulse-accent", name); } catch { /* private mode */ }
}
document.querySelectorAll(".swatch").forEach((s) =>
  s.addEventListener("click", () => setAccent(s.dataset.accent)));
try { setAccent(localStorage.getItem("salespulse-accent") || "teal"); } catch { setAccent("teal"); }

// Markdown report export.
$("export-btn").addEventListener("click", () => {
  const blob = new Blob([buildReport(data, range)], { type: "text/markdown" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `salespulse-report-${range}d.md`;
  a.click();
  URL.revokeObjectURL(a.href);
});

renderChannelMix();
renderHeatmap();
startFeed();

// CSV export of the leads currently shown (respects the search filter).
$("leads-csv-btn").addEventListener("click", () => {
  const blob = new Blob([leadsToCsv(visibleLeads)], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "salespulse-leads.csv";
  a.click();
  URL.revokeObjectURL(a.href);
});
