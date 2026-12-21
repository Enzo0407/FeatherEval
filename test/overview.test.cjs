// Render the overview against in-memory projects. No local project files or model calls.
const test = require("node:test");
const assert = require("node:assert/strict");
const { blankProject } = require("../lib/store.cjs");

let overview, S;
test.before(async () => {
  // Only resize/unload registration runs during module initialization.
  globalThis.document = { querySelector: () => null };
  globalThis.window = new EventTarget();
  globalThis.addEventListener = window.addEventListener.bind(window);
  globalThis.FeatherEvalSchema = require("../lib/schema.cjs");
  ({ S } = await import("../web/js/core.js"));
  ({ default: overview } = await import("../web/js/pages/overview.js"));
});
test.beforeEach(() => {
  S.project = { ...blankProject({ id: "my-project", name: "测试 <示例>" }), runs: [] };
});
test.afterEach(() => overview.leave());

const primary = () => overview.render().match(/class="heroActions"><a [^>]*href="([^"]+)"/)[1];
const pipeline = "#/my-project/pipeline/";

test("empty overview starts at import without fabricating results", () => {
  const html = overview.render();
  assert.equal(primary(), pipeline + "import");
  assert.doesNotMatch(html, /class="recentRun"|class="donut"|<示例>/);
  assert.match(html, /&#60;示例&#62;/);
});
test("after offline import the next action stays on the consent page", () => {
  const pl = S.project.pipeline;
  S.project.prd.text = "准备进行评测的需求文档";
  pl.import.state = "done";
  assert.equal(primary(), pipeline + "import");
  pl.consent = true;
  assert.equal(primary(), pipeline + "design");
  for (const stage of ["analyze", "cases", "checks"]) pl[stage].state = "done";
  assert.equal(primary(), pipeline + "run");
  pl.run.state = "done";
  pl.report.state = "review";
  assert.equal(primary(), pipeline + "report");
});
test("the chart groups draft cases by set or by type and links to each case", () => {
  S.project.draft.cases = [
    { id: "C01", set: "必过集", type: "红线", title: "越权" },
    { id: "C02", set: "必过集", type: "边界", title: "缺信息" },
    { id: "C03", set: "黄金集", type: "边界", title: "超出范围" },
  ];
  const bySet = overview.render();
  assert.match(bySet, /data-key="必过集".*?\n.*?67%/);
  assert.match(bySet, /pipeline\/design\/C01/);
  overview.actions.dimension({ dataset: { key: "type" } });
  assert.match(overview.render(), /data-key="红线".*?\n.*?33%/);
  overview.actions.filterGroup({ dataset: { key: "红线" } });
  assert.match(overview.render(), /pipeline\/design\/C01/);
  assert.doesNotMatch(overview.render(), /pipeline\/design\/C02/);
  overview.actions.resetGroup();
  assert.match(overview.render(), /pipeline\/design\/C02/);
  overview.actions.dimension({ dataset: { key: "set" } });
});
test("recent evaluation ignores pilot runs and links to the complete report", () => {
  S.project.runs = [
    { id: "run-pilot", status: "done", pilot: true, passRate: 1 },
    { id: "run-full", status: "done", pilot: false, passRate: 0.3, verdict: "待复核", judgeMode: "rules" },
  ];
  const html = overview.render();
  assert.match(html, /report\/run-full/);
  assert.doesNotMatch(html, /report\/run-pilot/);
  assert.match(html, /30\.0%/);
  assert.match(html, /仅规则裁判/);
});
