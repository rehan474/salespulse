// SalesPulse analytics & scoring engine.
// Pure functions only — no DOM, no network — so every number on the
// dashboard can be unit-tested with `node --test`.

/** Deterministic PRNG (mulberry32) so the demo dataset is stable. */
export function seededRandom(seed = 42) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const STAGES = ["New", "Engaged", "Qualified", "Proposal", "Won"];
export const CHANNELS = ["WhatsApp", "Web chat", "Email", "Instagram"];

const COMPANIES = [
  "Northwind Retail", "Vertex Fitness", "Bluepeak Clinics", "Harbor Hotels",
  "Summit Legal", "Orbit Education", "Freshline Foods", "Atlas Logistics",
  "Nova Interiors", "Pulse Physio", "Cedar Realty", "Lumen Dental",
  "Metro Auto Care", "Willow Beauty", "Quantum Tutors", "Drift Travel",
];
const CONTACTS = [
  "Sara Mitchell", "James Carter", "Priya Nair", "Liam O'Connor",
  "Emma Wilson", "Noah Bennett", "Ava Thompson", "Lucas Meyer",
  "Mia Rossi", "Ethan Brooks", "Isla Grant", "Owen Hughes",
  "Ruby Clarke", "Leo Fischer", "Zoe Laurent", "Adam Novak",
];
const AGENT_NAMES = ["Aria", "Kai", "Nova", "Rex"];
const SNIPPETS = [
  "Can I get pricing for the annual plan?",
  "Do you offer a trial for our team?",
  "We need onboarding for 25 seats next month.",
  "Is there a discount if we pay upfront?",
  "Can someone walk me through the integration?",
  "Our current contract ends in two weeks.",
  "What does implementation usually take?",
  "Please send the proposal to our ops lead.",
];

/**
 * Generate a realistic, seeded demo dataset.
 * This is synthetic data for demonstration — not real customers.
 */
export function generateDataset({ seed = 42, days = 90 } = {}) {
  const rand = seededRandom(seed);
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const daily = [];
  for (let i = days - 1; i >= 0; i--) {
    const date = new Date(today);
    date.setDate(today.getDate() - i);
    const age = days - 1 - i;                       // 0 = oldest
    const growth = 1 + age / days * 0.85;           // steady upward trend
    const weekday = date.getDay();
    const weekendDip = weekday === 0 || weekday === 6 ? 0.55 : 1;
    const wave = 1 + Math.sin(age / 6.5) * 0.16;
    const leads = Math.round(38 * growth * weekendDip * wave * (0.82 + rand() * 0.36));
    const conversionRate = Math.min(0.42, 0.19 + age / days * 0.13 + (rand() - 0.5) * 0.04);
    const conversions = Math.max(1, Math.round(leads * conversionRate));
    const avgDeal = 640 + rand() * 520;
    daily.push({
      date: date.toISOString().slice(0, 10),
      leads,
      conversions,
      conversations: Math.round(leads * (1.7 + rand() * 0.7)),
      revenue: Math.round(conversions * avgDeal),
      resolvedByAi: Math.round(leads * (0.58 + rand() * 0.22)),
    });
  }

  const leads = COMPANIES.map((company, i) => {
    const engagement = Math.round(18 + rand() * 82);
    const intent = Math.round(10 + rand() * 90);
    const value = Math.round((900 + rand() * 14200) / 10) * 10;
    const recencyDays = Math.floor(rand() * 21);
    const stageIndex = Math.min(
      STAGES.length - 1,
      Math.floor(((engagement + intent) / 200) * STAGES.length + rand() * 0.6),
    );
    const lead = {
      id: `L-${1041 + i}`,
      company,
      contact: CONTACTS[i],
      channel: CHANNELS[Math.floor(rand() * CHANNELS.length)],
      stage: STAGES[stageIndex],
      value,
      engagement,
      intent,
      recencyDays,
      messages: 2 + Math.floor(rand() * 34),
      agent: AGENT_NAMES[Math.floor(rand() * AGENT_NAMES.length)],
    };
    lead.score = scoreLead(lead);
    lead.grade = gradeForScore(lead.score);
    return lead;
  }).sort((a, b) => b.score - a.score);

  const conversations = leads.slice(0, 8).map((lead, i) => ({
    id: `C-${2201 + i}`,
    contact: lead.contact,
    company: lead.company,
    channel: lead.channel,
    snippet: SNIPPETS[i % SNIPPETS.length],
    minutesAgo: 4 + Math.floor(rand() * 240),
    unread: i < 3,
    sentiment: ["positive", "positive", "neutral", "positive", "neutral", "positive", "neutral", "positive"][i],
    agent: lead.agent,
    score: lead.score,
  }));

  const agents = AGENT_NAMES.map((name, i) => {
    const handled = 320 + Math.floor(rand() * 420);
    return {
      name,
      role: ["Qualifier", "Closer", "Support + upsell", "Re-engagement"][i],
      handled,
      resolved: Math.round(handled * (0.66 + rand() * 0.26)),
      meetings: 18 + Math.floor(rand() * 46),
      revenue: Math.round((14000 + rand() * 38000) / 10) * 10,
      avgResponseSec: 6 + Math.floor(rand() * 22),
      satisfaction: Math.round((4.2 + rand() * 0.75) * 10) / 10,
    };
  }).map((a) => ({ ...a, resolutionRate: a.resolved / a.handled }))
    .sort((a, b) => b.revenue - a.revenue);

  return { daily, leads, conversations, agents };
}

/**
 * Transparent lead score, 0–100:
 *   40 engagement · 30 buying intent · 15 deal value · 15 recency
 */
export function scoreLead(lead) {
  const engagement = clamp(lead.engagement, 0, 100) * 0.4;
  const intent = clamp(lead.intent, 0, 100) * 0.3;
  const value = clamp(lead.value / 15000, 0, 1) * 15;
  const recency = clamp(1 - lead.recencyDays / 21, 0, 1) * 15;
  return Math.round(engagement + intent + value + recency);
}

export function gradeForScore(score) {
  if (score >= 75) return "Hot";
  if (score >= 50) return "Warm";
  if (score >= 30) return "Cool";
  return "Cold";
}

const sum = (rows, key) => rows.reduce((total, r) => total + r[key], 0);

/** KPI totals for the last `range` days, with change vs the prior window. */
export function computeKpis(daily, range = 30) {
  const current = daily.slice(-range);
  const previous = daily.slice(-range * 2, -range);
  const metric = (key) => {
    const value = sum(current, key);
    const before = sum(previous, key);
    return { value, delta: before ? (value - before) / before : 0 };
  };
  const leads = metric("leads");
  const conversions = metric("conversions");
  const prevRate = previous.length
    ? sum(previous, "conversions") / Math.max(1, sum(previous, "leads"))
    : 0;
  const rate = conversions.value / Math.max(1, leads.value);
  const aiShare = sum(current, "resolvedByAi") / Math.max(1, sum(current, "leads"));
  const prevAiShare = previous.length
    ? sum(previous, "resolvedByAi") / Math.max(1, sum(previous, "leads"))
    : 0;
  return {
    revenue: metric("revenue"),
    leads,
    conversations: metric("conversations"),
    conversionRate: { value: rate, delta: prevRate ? rate / prevRate - 1 : 0 },
    aiResolution: { value: aiShare, delta: prevAiShare ? aiShare / prevAiShare - 1 : 0 },
  };
}

/** Pipeline funnel: how many leads sit at or beyond each stage. */
export function buildFunnel(leads) {
  return STAGES.map((stage, i) => {
    const count = leads.filter((l) => STAGES.indexOf(l.stage) >= i).length;
    const value = leads
      .filter((l) => STAGES.indexOf(l.stage) >= i)
      .reduce((total, l) => total + l.value, 0);
    return { stage, count, value };
  });
}

export function funnelConversion(funnel) {
  if (!funnel.length || !funnel[0].count) return 0;
  return funnel[funnel.length - 1].count / funnel[0].count;
}

/** Bucket daily rows into `points` evenly sized groups for charting. */
export function bucketSeries(daily, key, points = 14) {
  if (!daily.length) return [];
  const size = Math.ceil(daily.length / points);
  const out = [];
  for (let i = 0; i < daily.length; i += size) {
    out.push(sum(daily.slice(i, i + size), key));
  }
  return out;
}

/** Normalised SVG polyline points for a sparkline. */
export function sparklinePoints(values, width = 120, height = 36, pad = 3) {
  if (!values.length) return "";
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  return values
    .map((v, i) => {
      const x = pad + (i / Math.max(1, values.length - 1)) * (width - pad * 2);
      const y = height - pad - ((v - min) / span) * (height - pad * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
}

export function formatMoney(value) {
  if (Math.abs(value) >= 1000) return `$${(value / 1000).toFixed(1).replace(/\.0$/, "")}k`;
  return `$${Math.round(value)}`;
}

export function formatDelta(delta) {
  const sign = delta >= 0 ? "+" : "−";
  return `${sign}${Math.abs(delta * 100).toFixed(1)}%`;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

/** Lead count + pipeline value grouped by acquisition channel. */
export function channelMix(leads) {
  return CHANNELS.map((channel) => {
    const rows = leads.filter((l) => l.channel === channel);
    return {
      channel,
      count: rows.length,
      value: rows.reduce((total, l) => total + l.value, 0),
      share: leads.length ? rows.length / leads.length : 0,
    };
  }).sort((a, b) => b.count - a.count);
}

/**
 * Deterministic conversation-activity heatmap: 7 days x 12 two-hour
 * blocks, values 0..1, peaking in business hours on weekdays.
 */
export function activityHeatmap(seed = 99) {
  const rand = seededRandom(seed);
  return Array.from({ length: 7 }, (_, day) =>
    Array.from({ length: 12 }, (_, block) => {
      const hour = block * 2;
      const business = Math.exp(-((hour - 13) ** 2) / 26);
      const weekend = day >= 5 ? 0.42 : 1;
      return Math.min(1, Math.max(0.04, business * weekend * (0.72 + rand() * 0.45)));
    }));
}

/** Shareable Markdown summary of the current dashboard window. */
export function buildReport(data, range = 30) {
  const k = computeKpis(data.daily, range);
  const funnel = buildFunnel(data.leads);
  const top = data.leads.slice(0, 5);
  const lines = [
    `# SalesPulse report — last ${range} days`,
    "",
    "> Generated from the seeded demo dataset. No real customers.",
    "",
    "## KPIs",
    `- Revenue: ${formatMoney(k.revenue.value)} (${formatDelta(k.revenue.delta)} vs prior ${range}d)`,
    `- Conversion rate: ${(k.conversionRate.value * 100).toFixed(1)}% (${formatDelta(k.conversionRate.delta)})`,
    `- Conversations: ${k.conversations.value.toLocaleString()} (${formatDelta(k.conversations.delta)})`,
    `- New leads: ${k.leads.value.toLocaleString()} (${formatDelta(k.leads.delta)})`,
    `- AI resolution: ${Math.round(k.aiResolution.value * 100)}%`,
    "",
    "## Pipeline",
    ...funnel.map((f) => `- ${f.stage}: ${f.count} leads · ${formatMoney(f.value)}`),
    "",
    "## Top leads",
    ...top.map((l) => `- ${l.company} (${l.contact}) — score ${l.score} · ${l.grade} · ${formatMoney(l.value)} · ${l.stage}`),
    "",
    "## Agents",
    ...data.agents.map((a) => `- ${a.name} (${a.role}): ${formatMoney(a.revenue)} · ${Math.round(a.resolutionRate * 100)}% resolved · ${a.satisfaction.toFixed(1)}/5`),
    "",
  ];
  return lines.join("\n");
}

const CSV_COLUMNS = [
  ["id", "ID"], ["company", "Company"], ["contact", "Contact"],
  ["channel", "Channel"], ["stage", "Stage"], ["value", "Value (USD)"],
  ["score", "Score"], ["grade", "Grade"], ["messages", "Messages"],
  ["agent", "Agent"], ["recencyDays", "Days since activity"],
];

function csvCell(value) {
  let text = String(value ?? "");
  // Neutralise spreadsheet formula injection from text fields.
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** CSV for the leads table (e.g. the currently filtered rows). */
export function leadsToCsv(leads) {
  const header = CSV_COLUMNS.map(([, label]) => csvCell(label)).join(",");
  const rows = leads.map((lead) =>
    CSV_COLUMNS.map(([key]) => csvCell(lead[key])).join(","));
  return [header, ...rows].join("\r\n") + "\r\n";
}
