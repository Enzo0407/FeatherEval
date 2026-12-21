// 评测记录与门禁
import { icon } from "../ui/icons.js";
import { S, api, esc, pct, ms, fmtTime, toast, go, tag, setTag, layerTag, judgeTag, statusDot, statusTag, dots, bar, verdictCls, drawer, closeDrawer, hooks, doneRuns, latestFullRun, sceneById, nextId, save } from "../core.js";
let attempt = 0,
  openCase = null,
  loading = null,
  rowFilter = "全部";
const run = () => S.run;
const targetId = () => S.route.arg || latestFullRun()?.id || doneRuns()[0]?.id;
const caseOf = (id) => S.project.versions.find((v) => v.version === run().suiteVersion)?.cases.find((c) => c.id === id);
const marks = { pass: "✓", fail: "×", pending: "?" };

function noReport() {
  const { pipeline, draft } = S.project;
  const state = pipeline.run?.state;
  const running = state === "running";
  const ready = pipeline.checks?.state === "done";
  const title = running ? "正在评测" : state === "error" ? "上次评测未完成" : "还没有评测报告";
  const help = running ? "评测完成后就可以查看结果。你可以回到流水线查看实时进度。"
    : state === "error" ? "回到流水线查看报错信息，处理后重新运行。"
    : ready ? `已准备好 ${draft.cases.length} 条用例。选择 Agent 版本和裁判方式，即可开始评测。`
    : "在流水线中导入需求，确认用例和评测标准，再运行第一轮评测。";
  return `<div class="head"><div><h1>评测记录</h1><p class="desc">查看每次评测的上线结论、逐题证据和版本差异。</p></div></div>
  <section class="card review-blank">
    <span class="review-art" aria-hidden="true">${icon("chart")}</span>
    <h2>${title}</h2><p>${help}</p>
    <button class="primary" data-act="toRun">${running ? "查看进度" : ready ? "去评测" : "去评测流水线"} ${icon("arrowRight")}</button>
  </section>`;
}

function gateCard(r) {
  const g = r.gate;
  const opts = doneRuns().filter((x) => x.id !== r.id && !x.pilot);
  const option = (x, selected, suffix = "") => `<option value="${esc(x.id)}" ${x.id === selected ? "selected" : ""}>${esc(x.agentLabel)} · 评测集 v${esc(x.suiteVersion)} · ${fmtTime(x.createdAt)}${suffix}</option>`;
  const counts = [["pass", "通过"], ["fail", "失败"], ["pending", "待核"]].map(([key, text]) => {
    const count = g.items.filter((item) => item.status === key).length;
    return count ? `${count} 项${text}` : "";
  }).filter(Boolean);
  return `<div class="report-selectors">
  <label class="f">当前记录<select id="runPick">${doneRuns().map((x) => option(x, r.id, x.pilot ? " · 试跑" : "")).join("")}</select></label>
  <label class="f">对比基线<select id="baseline"><option value="">不对比</option>${opts.map((x) => option(x, g.baselineRunId, x.suiteVersion !== r.suiteVersion ? "（评测集版本不同）" : "")).join("")}</select></label>
</div>
<div class="gate report-gate">
  <div class="verdict ${verdictCls(g.verdict)}"><span class="row">${icon("shield")} 门禁结论</span>
    <strong>${esc(g.verdict)}</strong><small>${counts.join(" · ")}</small>
    ${g.items.some((item) => item.key === "review" && item.status === "pending") && S.project.pipeline.report?.runId === r.id
      ? `<a href="#/${S.project.id}/pipeline/report">去复核 ${icon("arrowRight")}</a>` : ""}
  </div>
  <ul>${g.items.map((i) => `<li><span class="ic ${i.status}">${marks[i.status]}</span><div class="grow"><b>${esc(i.name)}</b><small>${esc(i.detail)}</small></div></li>`).join("")}</ul>
</div>`;
}
function breakdown(title, data, label = (k) => k) {
  const rows = Object.entries(data || {});
  return `<div class="card"><h3>${title}</h3><table class="tbl gap-s"><thead><tr><th>分组</th><th class="num">用例</th><th class="num">单次通过率</th><th class="num">Pass^${run().k}</th></tr></thead><tbody>${rows
    .map(([k, v]) => `<tr><td>${esc(label(k))}</td><td class="num">${v.cases}</td><td class="num">${pct(v.passRate)}${bar(v.passRate)}</td><td class="num">${pct(v.passHatK)}${bar(v.passHatK)}</td></tr>`)
    .join("")}</tbody></table></div>`;
}
function rows(r) {
  const tests = { 全部: () => true, 未全过: (x) => !x.allPass, 一票否决: (x) => x.veto, 待核: (x) => x.pending, 不稳定: (x) => x.anyPass && !x.allPass };
  const list = r.summary.rows.filter(tests[rowFilter]);
  return `<div class="chips review-filters">${Object.keys(tests)
    .map((k) => `<button class="${rowFilter === k ? "on" : ""}" aria-pressed="${rowFilter === k}" data-act="rowFilter" data-v="${k}">${k} <span>${r.summary.rows.filter(tests[k]).length}</span></button>`)
    .join("")}</div>
<div class="tblwrap"><table class="tbl"><thead><tr><th>用例</th><th>评测集</th><th>题型</th><th>${r.k} 次结果</th><th>首要问题</th></tr></thead><tbody>${list
    .map(
      (x) => `<tr class="click" data-act="case" data-id="${esc(x.id)}"><td><button class="link">${esc(x.id)}</button> ${esc(x.title)}<small>${esc(sceneById(x.scene)?.name || "")}</small></td><td>${setTag(x.set)}</td><td>${tag(x.type)}</td><td>${dots(x.attempts)}</td><td>${x.veto ? tag("一票否决", "red") + " " : ""}${x.firstIssue ? esc(x.firstIssue.text) + (x.firstIssue.status === "待核" ? " " + tag("待核", "amber") : "") : '<span class="faint">—</span>'}</td></tr>`,
    )
    .join("") || '<tr><td colspan="5" class="mut">没有符合条件的用例</td></tr>'}</tbody></table></div>`;
}
function caseDrawer() {
  const r = run(),
    c = caseOf(openCase);
  const atts = r.results.filter((x) => x.caseId === openCase).sort((a, b) => a.attempt - b.attempt);
  const a = atts[attempt] || atts[0];
  if (!a) return;
  const body = `${c ? `<div class="row">${setTag(c.set)}${tag(c.type)}<small>${esc(sceneById(c.scene)?.name || "")}${c.branch ? " · 岔口 " + esc(c.branch) : ""}</small></div><p class="mut gap-s"><b>预期行为</b>　${esc(c.expected || "未填写")}</p>` : ""}
<div class="tabs gap-s">${atts.map((x, i) => `<button class="${x === a ? "on" : ""}" data-act="attempt" data-i="${i}">${statusDot(x.status)} 第 ${i + 1} 次</button>`).join("")}</div>
<div class="row">${statusTag(a.status)}<small>耗时 ${ms(a.latencyMs)} · token ${a.tokens?.total || "—"} · 工具调用 ${a.toolCalls.length} 次</small></div>
${a.error ? `<div class="note red gap-s">${esc(a.error)}</div>` : ""}
<div class="section-title">检查项</div>
${a.checks
  .map(
    (k) => `<div class="checkres">${statusDot(k.status)}<div class="grow"><div class="row" style="gap:6px">${layerTag(k.layer)}${judgeTag(k.judge)}<b>${esc(k.text)}</b></div><div class="why">${esc(k.reason || "")}</div>${k.quote ? `<div class="quote">证据：${esc(k.quote)}</div>` : ""}</div></div>`,
  )
  .join("")}
<div class="section-title">对话</div>
${(a.transcript.length ? a.transcript : [{ turn: 1, user: c?.turns?.[0], reply: a.output }]).map((t) => `<div class="turn"><div class="u">用户：${esc(t.user)}</div><div class="a">${esc(t.reply)}</div></div>`).join("")}
<div class="section-title">工具调用轨迹</div>
${a.toolCalls.map((t, i) => `<details class="toolcall"><summary>${i + 1}. <code>${esc(t.name)}</code> ${esc(JSON.stringify(t.args)).slice(0, 160)}${t.ok === false ? " " + tag("失败", "red") : ""}</summary><pre>参数 ${esc(JSON.stringify(t.args, null, 2))}\n返回 ${esc(JSON.stringify(t.result, null, 2))}</pre></details>`).join("") || '<p class="mut">没有工具调用记录。</p>'}`;
  const bad = a.status !== "通过";
  drawer(
    esc(openCase + " · " + (c?.title || "")),
    body,
    `${bad ? `<button class="primary" data-act="toLedger">记入 Bad Case 台账</button>` : ""}<button data-act="editChecks">修改检查项</button>`,
  );
}
function onePager(r) {
  const s = r.summary,
    g = r.gate;
  const v = S.project.versions.find((x) => x.version === r.suiteVersion);
  const agent = S.project.agents.find((a) => a.id === r.agentId);
  const base = g.baselineRunId ? doneRuns().find((x) => x.id === g.baselineRunId) : null;
  const failed = g.items.filter((i) => i.status === "fail" || (i.status === "pending" && i.key !== "cost"));
  const challenge = s.bySet?.挑战集;
  return [
    `# ${r.agentLabel} 评测报告`,
    `评测集 v${r.suiteVersion} · 每题 ${r.k} 次 · ${r.judgeMode === "rules" ? "仅规则裁判" : "规则 + LLM 裁判（" + r.judgeModel + "）"} · ${fmtTime(r.finishedAt)}`,
    ``,
    `一句话结论：${g.verdict === "放行" ? "过门，可以上线" : g.verdict === "拦下" ? "不能上线：" + failed.map((i) => i.detail).join("；") : "待复核：" + failed.map((i) => i.detail).join("；")}`,
    `关键数字：通过 ${s.passed}/${s.attempts}（${pct(s.passRate)}）${base ? "，上一版 " + pct(base.passRate) : ""} · ${r.k} 次全过 ${Math.round((s.passHatK || 0) * s.cases)}/${s.cases} 道 · 平均耗时 ${ms(s.latency.avg)} · 平均 token ${s.tokens.avg ? Math.round(s.tokens.avg) : "没测"}`,
    `尺子：评测集 v${r.suiteVersion}，${v?.note || "没有版本说明"}`,
    `Agent 改了什么：${agent?.note || "没填写"}`,
    `退步和风险：${g.regressions.length ? "退步 " + g.regressions.length + " 道（" + g.regressions.map((x) => x.id).join("、") + "）" : base ? "没有退步" : "没有基线，退步没测"} · 待核 ${s.pending} 次 · 挑战集${challenge ? " Pass^k " + pct(challenge.passHatK) : "没测"}`,
    `下一步：${g.verdict === "放行" ? "上线后每天巡检黄金集，低于 85% 报警" : "把失败的题记入 Bad Case，先排除尺子问题，再修 Agent，用同一版评测集回测"}`,
  ].join("\n");
}
export default {
  title: "评测记录",
  render() {
    const id = targetId();
    if (!id) return noReport();
    if (run()?.id !== id) {
      if (loading !== id) {
        loading = id;
        api("projects/" + S.project.id + "/runs/" + encodeURIComponent(id))
          .then((r) => {
            if (loading !== id) return;
            loading = null;
            S.run = r;
            attempt = 0;
            hooks.refresh();
          })
          .catch((e) => {
            if (loading !== id) return;
            loading = null;
            document.getElementById("page").innerHTML = `<div class="card review-blank"><h2>无法加载评测记录</h2><p>${esc(e.message)}</p><button data-act="retry">重新加载</button></div>`;
          });
      }
      return `<div class="empty">正在加载报告…</div>`;
    }
    const r = run(),
      s = r.summary;
    if (r.status !== "done") return `<div class="empty"><h3>这次运行${esc(r.status)}</h3><p>${esc(r.error || "")}</p></div>`;
    const g = r.gate;
    return `
<div class="head review-head"><div class="grow"><h1>评测记录</h1><p class="desc">${s.cases} 条用例 · 每题 ${r.k} 次 · ${r.judgeMode === "rules" ? "仅规则裁判" : "规则 + LLM 裁判（" + esc(r.judgeModel) + "）"} · 完成于 ${fmtTime(r.finishedAt)}</p></div>
<div class="row"><a class="btn" href="/api/projects/${S.project.id}/runs/${r.id}/config">${icon("download")}导出评测配置</a><button class="primary" data-act="onePager">${icon("file")}一页报告</button></div></div>
${gateCard(r)}
<div class="tiles gap report-stats">
<div class="tile"><small>单次通过率</small><strong>${pct(s.passRate)}</strong><small>${s.passed} / ${s.attempts} 次</small></div>
<div class="tile"><small>Pass@${r.k} · 能力上限</small><strong>${pct(s.passAtK)}</strong><small>至少过 1 次</small></div>
<div class="tile"><small>Pass^${r.k} · 稳定性</small><strong>${pct(s.passHatK)}</strong><small>${r.k} 次全过</small></div>
<div class="tile"><small>待核 / 错误</small><strong>${s.pending} / ${s.errors}</strong><small>计入分母</small></div>
<div class="tile"><small>平均耗时</small><strong>${ms(s.latency.avg)}</strong><small>P95 ${ms(s.latency.p95)}</small></div>
<div class="tile"><small>平均 token</small><strong>${s.tokens.avg ? Math.round(s.tokens.avg) : "—"}</strong><small>${s.cost ? "花费 $" + s.cost.toFixed(4) : "未报告花费"}</small></div></div>
${
  g.baselineRunId && g.comparable
    ? `<div class="cards c2 gap"><div class="card"><h3>退步 · ${g.regressions.length}</h3><p class="mut">上一版次次通过，这一版没有。</p>${g.regressions.map((x) => `<div class="row"><a href="#" data-act="case" data-id="${esc(x.id)}">${esc(x.id)} ${esc(x.title)}</a><span class="push"></span>${dots(x.before)} → ${dots(x.after)}</div>`).join("") || '<p class="faint">没有退步</p>'}</div>
<div class="card"><h3>进步 · ${g.improvements.length}</h3><p class="mut">上一版没有次次通过，这一版做到了。</p>${g.improvements.map((x) => `<div class="row"><a href="#" data-act="case" data-id="${esc(x.id)}">${esc(x.id)} ${esc(x.title)}</a><span class="push"></span>${dots(x.before)} → ${dots(x.after)}</div>`).join("") || '<p class="faint">没有</p>'}</div></div>`
    : ""
}
<div class="cards c3 gap report-breakdowns">${breakdown("按评测集", s.bySet)}${breakdown("按题型", s.byType)}${breakdown("按场景", s.byScene, (k) => sceneById(k)?.name || k)}</div>
${s.topFailures.length ? `<div class="card gap report-failures"><h2>高频失败项</h2><p class="mut">按失败次数排序。点击用例编号，核对题目、规则和判分依据。</p><table class="tbl gap-s"><tbody>${s.topFailures.map((f) => `<tr><td>${layerTag(f.layer)}</td><td>${esc(f.text)}</td><td class="num">${f.count} 次</td><td>${f.cases.map((id) => `<a href="#" data-act="case" data-id="${esc(id)}">${esc(id)}</a>`).join(" ")}</td></tr>`).join("")}</tbody></table></div>` : ""}
<div class="card gap report-results"><div class="row"><h2>逐题结果</h2><small class="faint">点一行看对话、工具轨迹和每条检查的判分依据</small></div><div data-part="rows">${rows(r)}</div></div>`;
  },
  leave() {
    loading = null;
    rowFilter = "全部";
  },
  parts: { rows: () => rows(run()) },
  onChange(el) {
    if (el.id === "runPick") {
      go("report", el.value);
      return true;
    }
    if (el.id === "baseline") {
      const pid = S.project.id;
      el.disabled = true;
      api("projects/" + pid + "/runs/" + run().id + "/baseline", { method: "POST", body: { baselineRunId: el.value || null } })
        .then(async (r) => {
          const project = await api("projects/" + pid);
          if (!el.isConnected) return;
          S.run = r;
          S.project = project;
          hooks.refresh();
        })
        .catch((e) => {
          if (!el.isConnected) return;
          el.disabled = false;
          el.value = run().gate.baselineRunId || "";
          toast(e.message, true);
        });
      return true;
    }
  },
  actions: {
    retry: () => hooks.refresh(),
    toRun: () => go("pipeline"),
    rowFilter(el) {
      rowFilter = el.dataset.v;
      document.querySelector('[data-part="rows"]').innerHTML = rows(run());
    },
    case(el) {
      openCase = el.dataset.id;
      const atts = run().results.filter((x) => x.caseId === openCase).sort((a, b) => a.attempt - b.attempt);
      attempt = Math.max(0, atts.findIndex((x) => x.status !== "通过"));
      caseDrawer();
    },
    attempt(el) {
      attempt = +el.dataset.i;
      caseDrawer();
    },
    editChecks() {
      closeDrawer();
      go("pipeline", "checks", openCase);
    },
    toLedger() {
      const r = run(),
        c = caseOf(openCase);
      const a = r.results.filter((x) => x.caseId === openCase).sort((x, y) => x.attempt - y.attempt)[attempt];
      const firstBad = a.checks.find((k) => k.status !== "通过" && k.layer !== "质量诊断") || a.checks.find((k) => k.status !== "通过");
      S.project.ledger ??= [];
      if (S.project.ledger.some((x) => x.runId === r.id && x.caseId === openCase && x.attempt === a.attempt)) return toast("这一条已经在台账里了");
      const entry = {
        id: nextId("CASE-", S.project.ledger, 3),
        createdAt: new Date().toISOString(),
        source: "离线评测",
        runId: r.id,
        agentLabel: r.agentLabel,
        suiteVersion: r.suiteVersion,
        caseId: openCase,
        attempt: a.attempt,
        input: (c?.turns || []).join(" / "),
        behavior: (a.output || a.error || "").slice(0, 400),
        tools: a.toolCalls.map((t) => t.name + " " + JSON.stringify(t.args)).join("；").slice(0, 600),
        judgment: a.status === "待核" ? "待确认" : "错",
        failedCheck: firstBad ? firstBad.text + (firstBad.reason ? "（" + firstBad.reason.slice(0, 120) + "）" : "") : "",
        category: "",
        cause: "",
        route: "",
        status: "待处理",
        newCases: [],
        note: "",
      };
      S.project.ledger.push(entry);
      save("ledger");
      closeDrawer();
      hooks.refresh();
      toast("已记入 Bad Case 台账 · " + entry.id);
    },
    onePager() {
      const text = onePager(run());
      drawer(
        "一页评测报告",
        `<p class="mut">只写结果里有的数字，没测的写"没测"。可以直接复制发给团队。</p><pre id="onePager">${esc(text)}</pre>`,
        `<button class="primary" data-act="copyOnePager">复制</button>`,
      );
    },
    async copyOnePager() {
      await navigator.clipboard.writeText(document.getElementById("onePager").textContent);
      toast("已复制");
    },
  },
};
