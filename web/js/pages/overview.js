// The overview and the pipeline use the same four steps and the same selection logic.
import { S, esc, fmtTime, pct, api, hooks, latestFullRun, tag, setTag, toast } from "../core.js";
import { icon } from "../ui/icons.js";
import { STAGES, stateOf, defaultStage } from "./pipeline.js";

let dimension = "set", filter = null, limit = 5, timer;
const colors = ["#406af8", "#27c3ac", "#ffab4c", "#946def", "#51b2fc", "#ef738f", "#8795ad"];
const base = () => "#/" + S.project.id + "/";
const cases = () => S.project.draft.cases;
const group = c => c[dimension] || "未分类";

function hero(p, next) {
  const demo = p.id === "demo-leave";
  const title = demo ? p.name.replace(/（演示）$/, "") : p.name;
  const v = p.versions.at(-1);
  const needsConsent = next === "design" && !p.analysis.scenes.length && !p.pipeline.consent && !p.aiRunning;
  const action = needsConsent ? "查看导入设置" : stateOf(next) === "running" ? "查看进度"
    : { import: "导入需求", design: "继续设计", run: "开始评测", report: "查看报告" }[next];
  const secondary = next === "report" ? ["pipeline/run", "再次评测", "play"]
    : next === "design" || !cases().length ? ["agents", "接入 Agent", "agents"] : ["pipeline/design", "查看用例", "layers"];
  return `<section class="projectHero">
    <div class="heroTitle"><h1 title="${esc(title)}">${esc(title || "未命名项目")}</h1>${demo ? "<span>演示项目</span>" : ""}</div>
    <div class="heroMeta"><a href="${base()}versions">${icon("layers",16)}${v ? "评测集 v" + esc(v.version) : "评测集未发布"}</a>
    <span>${icon("clock",15)}更新于 ${fmtTime(p.updatedAt || p.createdAt)}</span></div>
    <div class="heroActions"><a class="btn primary ${action === "开始评测" ? "play" : ""}" href="${base()}pipeline/${needsConsent ? "import" : next}">${icon(action === "开始评测" ? "play" : next === "report" ? "report" : "arrowRight",17)}${action}</a>
    <a class="btn" href="${base() + secondary[0]}">${icon(secondary[2],16)}${secondary[1]}</a></div>
  </section>`;
}

function metrics(p, n, checks) {
  const data = [
    ["box", "业务场景", p.analysis.scenes.length, "pipeline/design"],
    ["file", "评测用例", n, "pipeline/design"],
    ["list", "检查项", checks, "pipeline/design"],
    ["agents", "Agent 版本", p.agents.length, "agents"]
  ];
  return `<div class="overviewMetrics">${data.map(([symbol, label, value, path]) => `
    <a href="${base() + path}"><span class="metricIcon">${icon(symbol,24)}</span>
      <span><small>${label}</small><strong>${value.toLocaleString()}</strong></span>${icon("chevronRight",16)}
    </a>`).join("")}</div>`;
}

function progress(p, next, n, checks) {
  const last = latestFullRun();
  const hints = {
    import: p.prd.name || "上传文件、粘贴文本或导入飞书文档",
    design: n ? `${n} 条用例 · ${checks} 个检查项` : "确认场景、用例和评测标准",
    run: p.pipeline.run?.state === "running" ? "正在执行本轮评测" : last ? last.agentLabel : "选择 Agent 版本与评测参数",
    report: last ? "门禁" + (last.verdict || "待确认") + " · 单次通过率 " + pct(last.passRate) : "查看评测结果，复核问题用例",
  };
  const states = { todo: "未开始", done: "已完成", current: "待开始", running: "进行中", review: "待确认", error: "异常" };
  return `<section class="overviewPanel progressPanel">
    <div class="panelHead"><h2>评测流程</h2><a href="${base()}pipeline">进入流水线 ${icon("arrowRight",15)}</a></div>
    <div class="milestones">${STAGES.map(([key,title], i) => {
      const state = key === next && stateOf(key) === "todo" ? "current" : stateOf(key);
      return `<a class="mile ${state}" href="${base()}pipeline/${key}">
        <span class="index">${state === "done" ? icon("check",15) : i+1}</span>
        <span class="grow"><b>${title}</b><small class="clip">${esc(hints[key])}</small></span>
        <span class="phase">${states[state]}</span>${icon("chevronRight",16)}
      </a>`;
    }).join("")}</div></section>`;
}

function distribution() {
  const all = cases();
  const counts = new Map();
  for (const c of all) counts.set(group(c), (counts.get(group(c)) || 0) + 1);
  const rows = [...counts].sort((a,b) => b[1]-a[1]);
  const tabs = [["set","评测集"], ["type","题型"]].map(([key,label]) =>
    `<button data-act="dimension" data-key="${key}" aria-pressed="${dimension === key}">${label}</button>`).join("");
  let offset = 0;
  const arcs = rows.map(([key,n],i) => {
    const length = n / all.length * 100;
    const gap = rows.length === 1 ? 0 : Math.min(length * .2, .65);
    const arc = `<circle cx="60" cy="60" r="52" pathLength="100" stroke="${colors[i%colors.length]}" stroke-dasharray="${length-gap} ${100-length+gap}" stroke-dashoffset="${-offset-gap/2}" opacity="${filter && filter !== key ? .2 : 1}"/>`;
    offset += length;
    return arc;
  }).join("");
  const legend = rows.map(([key,n],i) => `<button data-act="filterGroup" data-key="${esc(key)}" aria-pressed="${key === filter}" title="筛选用例">
    <i style="background:${colors[i%colors.length]}"></i><span class="clip">${esc(key)}</span><b>${n}</b><small>${pct(n/all.length,0)}</small></button>`).join("");
  return `<section class="overviewPanel distribution"><div class="panelHead"><h2>用例分布</h2><div class="chartTabs">${tabs}</div></div>
   ${rows.length ? `<div class="distBody"><div class="donut">
    <svg viewBox="0 0 120 120" aria-hidden="true" fill="none" stroke-width="15"><g transform="rotate(-90 60 60)">${arcs}</g></svg>
    <div><strong>${filter ? counts.get(filter) : all.length}</strong><small>${esc(filter || "用例总数")}</small></div></div>
    <div class="legend">${legend}</div></div>` : '<p class="noCases">设计用例后，可在这里查看各类用例的数量和占比。</p>'}
  </section>`;
}

function caseTable(p) {
  const rows = cases().filter(c => !filter || group(c) === filter);
  const scenes = new Map(p.analysis.scenes.map(s => [s.id, s.name]));
  const head = `<div class="panelHead"><h2>评测用例</h2>${filter ? `<button class="small" data-act="resetGroup">${esc(filter)} ${icon("close",13)}</button>` : ""}
  <a href="${base()}pipeline/design">管理用例 ${icon("arrowRight",15)}</a></div>`;
  if (!rows.length) return "";
  return `<section class="overviewPanel casePanel">${head}<div class="caseTable">
    <div class="caseCols columnNames"><span>用例名称</span><span>所属场景</span><span>评测集</span><span>题型</span><span>检查项</span></div>
    ${rows.slice(0,limit).map(c => `<a class="caseCols" href="${base()}pipeline/design/${encodeURIComponent(c.id)}">
    <span class="clip"><code>${esc(c.id)}</code>${esc(c.title || "未命名用例")}</span><span class="clip">${esc(scenes.get(c.scene) || "—")}</span><span>${setTag(c.set)}</span><span>${esc(c.type)}</span><span>${c.checks?.length || 0}</span>${icon("chevronRight",15)}</a>`).join("")}
  </div>${rows.length > 5 ? `<button class="link showCases" data-act="moreCases">${limit >= rows.length ? "收起" : "查看更多用例（" + (rows.length-limit) + "）"}</button>` : ""}</section>`;
}

function recent(p) {
  const r = latestFullRun();
  if (!r) return "";
  const tone = { 放行: "green", 拦下: "red", 待复核: "amber" }[r.verdict];
  return `<a class="recentRun" href="${base()}report/${r.id}">${icon("chart")}<b>最近评测</b>${tag(r.verdict || "待确认",tone)}
    <span class="clip">${esc(r.agentLabel)} · v${esc(r.suiteVersion)}</span>
    <span>单次通过率 <b>${pct(r.passRate)}</b></span>${r.k > 1 ? `<span>${r.k} 次全过率 <b>${pct(r.passHatK)}</b></span>` : ""}${r.judgeMode === "rules" ? "<small>仅规则裁判</small>" : ""}
    <small class="push">${fmtTime(r.createdAt)}</small>${icon("chevronRight",16)}</a>`;
}

export default {
  title: "项目概览",
  render() {
    const p = S.project, next = defaultStage(), n = cases().length;
    const checks = cases().reduce((sum,c) => sum + (c.checks?.length || 0),0);
    if (!cases().some(c => group(c) === filter)) filter = null;
    return `<div class="overview">${hero(p,next)}${metrics(p,n,checks)}${recent(p)}
    <div class="overviewGrid">${progress(p,next,n,checks)}${distribution()}</div>${caseTable(p)}</div>`;
  },
  mount() {
    clearTimeout(timer);
    const p = S.project;
    if (p.aiRunning || p.pipeline.run.state === "running") {
      timer = setTimeout(async () => {
        try {
          const fresh = await api("projects/" + p.id);
          if (S.project !== p || S.route.page !== "overview") return;
          S.project = fresh;
          hooks.refresh();
        } catch (e) { toast(e.message, true); }
      }, 3000);
    }
  },
  leave() { clearTimeout(timer); filter = null; limit = 5; },
  actions: {
    dimension(el) { dimension = el.dataset.key; filter = null; limit = 5; hooks.refresh(); },
    filterGroup(el) {
      filter = el.dataset.key === filter ? null : el.dataset.key;
      limit = 5;
      hooks.refresh();
      document.querySelector(".casePanel")?.scrollIntoView({block:"nearest"});
    },
    resetGroup() { filter = null; limit = 5; hooks.refresh(); },
    moreCases() { limit = limit === 5 ? Infinity : 5; hooks.refresh(); },
  },
};
