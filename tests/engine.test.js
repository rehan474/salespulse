import { test } from "node:test";
import assert from "node:assert/strict";
import {
  generateDataset, scoreLead, gradeForScore, computeKpis,
  buildFunnel, funnelConversion, bucketSeries, sparklinePoints,
  formatMoney, formatDelta, STAGES,
} from "../src/engine.js";

test("dataset is deterministic for a given seed", () => {
  const a = generateDataset({ seed: 7, days: 30 });
  const b = generateDataset({ seed: 7, days: 30 });
  assert.deepEqual(a.daily, b.daily);
  assert.equal(a.daily.length, 30);
  assert.ok(a.leads.length > 0 && a.agents.length === 4);
});

test("daily rows are internally consistent", () => {
  const { daily } = generateDataset({ seed: 42, days: 90 });
  for (const day of daily) {
    assert.ok(day.conversions <= day.leads);
    assert.ok(day.revenue > 0);
    assert.ok(day.resolvedByAi <= day.leads);
  }
});

test("lead score is bounded and rewards engagement + intent", () => {
  const strong = scoreLead({ engagement: 100, intent: 100, value: 15000, recencyDays: 0 });
  const weak = scoreLead({ engagement: 0, intent: 0, value: 0, recencyDays: 21 });
  assert.equal(strong, 100);
  assert.equal(weak, 0);
  const mid = scoreLead({ engagement: 50, intent: 50, value: 7500, recencyDays: 10 });
  assert.ok(mid > weak && mid < strong);
});

test("grades map from score bands", () => {
  assert.equal(gradeForScore(90), "Hot");
  assert.equal(gradeForScore(60), "Warm");
  assert.equal(gradeForScore(40), "Cool");
  assert.equal(gradeForScore(10), "Cold");
});

test("leads come back sorted by score with valid stages", () => {
  const { leads } = generateDataset();
  for (let i = 1; i < leads.length; i++) {
    assert.ok(leads[i - 1].score >= leads[i].score);
  }
  for (const lead of leads) assert.ok(STAGES.includes(lead.stage));
});

test("KPIs aggregate the requested window and compare to the prior one", () => {
  const { daily } = generateDataset({ seed: 42, days: 90 });
  const kpis = computeKpis(daily, 30);
  const expectedRevenue = daily.slice(-30).reduce((s, d) => s + d.revenue, 0);
  assert.equal(kpis.revenue.value, expectedRevenue);
  assert.ok(kpis.conversionRate.value > 0 && kpis.conversionRate.value < 1);
  assert.ok(kpis.aiResolution.value > 0 && kpis.aiResolution.value <= 1);
  assert.ok(Number.isFinite(kpis.revenue.delta));
});

test("funnel is non-increasing and conversion is a ratio", () => {
  const { leads } = generateDataset();
  const funnel = buildFunnel(leads);
  assert.equal(funnel.length, STAGES.length);
  for (let i = 1; i < funnel.length; i++) {
    assert.ok(funnel[i].count <= funnel[i - 1].count);
  }
  const rate = funnelConversion(funnel);
  assert.ok(rate >= 0 && rate <= 1);
});

test("bucketSeries preserves the total", () => {
  const { daily } = generateDataset({ days: 90 });
  const buckets = bucketSeries(daily.slice(-30), "revenue", 10);
  const total = daily.slice(-30).reduce((s, d) => s + d.revenue, 0);
  assert.equal(buckets.reduce((s, v) => s + v, 0), total);
});

test("sparkline points stay inside the box", () => {
  const points = sparklinePoints([1, 5, 3, 9, 4], 120, 36).split(" ");
  assert.equal(points.length, 5);
  for (const p of points) {
    const [x, y] = p.split(",").map(Number);
    assert.ok(x >= 0 && x <= 120 && y >= 0 && y <= 36);
  }
  assert.equal(sparklinePoints([]), "");
});

test("formatting helpers", () => {
  assert.equal(formatMoney(950), "$950");
  assert.equal(formatMoney(12400), "$12.4k");
  assert.equal(formatMoney(12000), "$12k");
  assert.equal(formatDelta(0.124), "+12.4%");
  assert.equal(formatDelta(-0.03), "−3.0%");
});

test("channel mix shares sum to one", async () => {
  const { channelMix } = await import("../src/engine.js");
  const { leads } = generateDataset();
  const mix = channelMix(leads);
  assert.equal(mix.reduce((s, m) => s + m.count, 0), leads.length);
  assert.ok(Math.abs(mix.reduce((s, m) => s + m.share, 0) - 1) < 1e-9);
});

test("activity heatmap is a bounded 7x12 grid, quieter at night", async () => {
  const { activityHeatmap } = await import("../src/engine.js");
  const grid = activityHeatmap();
  assert.equal(grid.length, 7);
  for (const row of grid) {
    assert.equal(row.length, 12);
    for (const v of row) assert.ok(v >= 0 && v <= 1);
  }
  assert.ok(grid[1][6] > grid[1][0]); // weekday midday beats weekday 00:00
});

test("report contains KPIs, pipeline and the demo-data disclaimer", async () => {
  const { buildReport } = await import("../src/engine.js");
  const report = buildReport(generateDataset(), 30);
  assert.match(report, /SalesPulse report — last 30 days/);
  assert.match(report, /No real customers/);
  assert.match(report, /## Pipeline/);
  assert.match(report, /## Top leads/);
});

test("leads CSV has a header, one row per lead, and safe quoting", async () => {
  const { leadsToCsv } = await import("../src/engine.js");
  const { leads } = generateDataset();
  const csv = leadsToCsv(leads);
  const lines = csv.trimEnd().split("\r\n");
  assert.equal(lines.length, leads.length + 1);
  assert.match(lines[0], /^ID,Company,Contact,Channel,Stage,/);
  assert.ok(lines[1].startsWith(leads[0].id + ","));
  const tricky = leadsToCsv([{ id: "L-1", company: 'Acme, "Inc"', contact: "=cmd", channel: "Email", stage: "New", value: 100, score: 10, grade: "Cold", messages: 1, agent: "Aria", recencyDays: 3 }]);
  assert.match(tricky, /"Acme, ""Inc""/);
  assert.match(tricky, /'=cmd/);
  assert.equal(leadsToCsv([]).trimEnd().split("\r\n").length, 1);
});
