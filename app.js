import {
  generateDataset, computeKpis, buildFunnel, funnelConversion,
  bucketSeries, sparklinePoints, formatMoney, formatDelta,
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
    { label: "Revenue", value: formatMoney(k.revenue.value), delta: k.revenue.delta, series: bucketSeries(windowRows, "revenue", 14), color: "#38e1c6" },
    { label: "Conversion rate", value: `${(k.conversionRate.value * 100).toFixed(1)}%`, delta: k.conversionRate.delta, series: windowRows.map((d) => d.conversions / d.leads), color: "#5b8cff" },
    { label: "Conversations", value: k.conversations.value.toLocaleString(), delta: k.conversations.delta, series: bucketSeries(windowRows, "conversations", 14), color: "#9a7bff" },
    { label: "New leads", value: k.leads.value.toLocaleString(), delta: k.leads.delta, series: bucketSeries(windowRows, "leads", 14), color: "#ffb454" },
  ];
  $("kpis").innerHTML = cards.map((c) => `
    <article class="kpi">
      <small>${c.label}</small>
      <div class="value">${c.value}</div>
      <div class="delta ${c.delta >= 0 ? "up" : "down"}">${c.delta >= 0 ? "▲" : "▼"} ${formatDelta(c.delta)} <span>vs prior ${range}d</span></div>
      <svg viewBox="0 0 120 38" preserveAspectRatio="none" aria-hidden="true">
        <polyline points="${sparklinePoints(c.series, 120, 38)}" fill="none" stroke="${c.color}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>
      </svg>
    </article>`).join("");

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

function renderLeads(filter = "") {
  const q = filter.trim().toLowerCase();
  const rows = data.leads.filter((l) =>
    !q || `${l.company} ${l.contact} ${l.channel} ${l.stage} ${l.grade}`.toLowerCase().includes(q));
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
