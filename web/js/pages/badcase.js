import { icon } from "../ui/icons.js";
import { S, SCHEMA, esc, field, area, pick, save, hooks, toast, go, tag, fmtTime, drawer, closeDrawer, nextId, latestVersion, doneRuns } from "../core.js";
const ROUTES = SCHEMA.ROUTES;
const JUDGMENTS = ["错", "对（判错了）", "尺子问题", "待确认"];
const SOURCES = ["离线评测", "人工抽查", "用户点踩", "线上监控", "同学试用"];
const STATES = ["待处理", "处理中", "已关闭"];
let statusFilter = "全部";
const ledger = () => (S.project.ledger ??= []);
const stCls = { 待处理: "red", 处理中: "amber", 已关闭: "green" };

function editor(i) {
  const e = ledger()[i],
    P = "ledger." + i;
  const cats = [...new Set(ledger().map((x) => x.category).filter(Boolean))];
  const body = `<div class="row"><span class="tag navy">${esc(e.id)}</span>${e.runId ? `<a href="#/${S.project.id}/report/${e.runId}">来自 ${esc(e.agentLabel || "")} 的报告 →</a>` : ""}<small class="push faint">${fmtTime(e.createdAt)}</small></div>
<div class="section-title">问题与处理记录</div>
<div class="fields">
<label class="f wide">用户原话${area(P + ".input", { rows: 2 })}</label>
<label class="f">问题来源${pick(P + ".source", SOURCES)}</label>
<label class="f">关联用例${field(P + ".caseId", { ph: "例如 C07" })}</label>
<label class="f wide">Agent 的实际表现${area(P + ".behavior", { rows: 3 })}</label>
${e.tools ? `<p class="faint wide" style="margin:0">工具：${esc(e.tools)}</p>` : ""}
<label class="f">正确性判断${pick(P + ".judgment", JUDGMENTS)}</label>
<label class="f">未通过的检查项${field(P + ".failedCheck")}</label>
<label class="f">问题分类<input list="cats" data-path="${P}.category" value="${esc(e.category || "")}" placeholder="例如：相对日期算错"><datalist id="cats">${cats.map((c) => `<option value="${esc(c)}">`).join("")}</datalist></label>
<label class="f">归因${pick(P + ".cause", SCHEMA.LAYERS_OF_CAUSE, { blank: "请选择" })}</label>
<label class="f wide">处理方式${pick(P + ".route", ROUTES, { blank: "请选择" })}</label>
<label class="f wide">备注 / 改法${area(P + ".note", { rows: 2, ph: "例如：日期交给代码算（加 calc_date 工具），不让模型心算" })}</label>
<label class="f">状态${pick(P + ".status", STATES)}</label>
</div>
<div class="note gap">先核对题目、规则和裁判的判分依据。如果评测标准有误，将归因选为「尺子」，修改用例后重新发布评测集。</div>
<div class="section-title">扩展为新用例</div>
<p class="mut">一行一个新说法，会复制原题的检查项，放进错题集，等你在用例设计里核对。</p>
<textarea id="variants" rows="4" placeholder="下周三上午请半天年假，去银行，直接提交&#10;后天请一天年假，回老家，直接提交&#10;这周五下午请半天年假，孩子开家长会，直接提交"></textarea>
${e.newCases?.length ? `<p class="gap-s">已扩出：${e.newCases.map((id) => `<a href="#/${S.project.id}/pipeline/design/${id}">${esc(id)}</a>`).join("、")}</p>` : ""}`;
  drawer(
    "Bad Case · " + esc(e.id),
    body,
    `<button class="primary" data-act="expand" data-i="${i}">生成新用例</button><button data-act="fixRuler" data-i="${i}">修改原题或检查项</button><span class="push"></span><button class="danger" data-act="remove" data-i="${i}">删除</button>`,
  );
}
export default {
  title: "Bad Case 台账",
  render() {
    const entries = ledger();
    const hasReports = doneRuns().length > 0;
    const head = `<div class="head review-head"><div class="grow"><h1>Bad Case 台账</h1><p class="desc">记录失败用例和线上反馈，跟进归因、修复与回测。</p></div>
      ${entries.length ? `<button class="primary" data-act="add">${icon("plus")}手动记一条</button>` : ""}</div>`;
    if (!entries.length) return head + `
      <section class="card review-blank">
        <span class="review-art" aria-hidden="true">${icon("book")}</span>
        <h2>还没有问题记录</h2>
        <p>${hasReports ? "在评测记录中打开失败用例，选择「记入 Bad Case 台账」。" : "完成评测后，可以从逐题结果中把失败用例记入台账。"}线上反馈和人工抽查发现的问题可以手动添加。</p>
        <div class="row">
          <button class="primary" data-act="add">${icon("plus")}手动记一条</button>
          <a class="btn" href="#/${S.project.id}/${hasReports ? "report" : "pipeline"}">${hasReports ? "查看评测记录" : "去评测流水线"} ${icon("arrowRight")}</a>
        </div>
      </section>`;
    const causes = SCHEMA.LAYERS_OF_CAUSE.map((c) => [c, entries.filter((x) => x.cause === c).length]).filter(([, n]) => n);
    const unassigned = entries.filter((x) => !x.cause).length;
    const filters = ["全部", ...STATES].map((status) => {
      const n = status === "全部" ? entries.length : entries.filter((e) => e.status === status).length;
      return `<button class="${statusFilter === status ? "on" : ""}" aria-pressed="${statusFilter === status}" data-act="filter" data-status="${status}">${status}<span>${n}</span></button>`;
    });
    const rows = entries.map((e, i) => {
      if (statusFilter !== "全部" && statusFilter !== e.status) return "";
      return `<tr class="click" data-act="open" data-i="${i}">
        <td><button class="link">${esc(e.id)}</button><small>${esc(e.caseId || "")}</small></td>
        <td>${esc((e.input || "").slice(0, 40) || "待补充原话")}</td>
        <td>${esc(e.source)}<small>${esc(e.agentLabel || "")}</small></td>
        <td>${esc((e.failedCheck || "").slice(0, 50) || "—")}</td>
        <td>${e.cause ? tag(e.cause, e.cause === "尺子" ? "amber" : "blue") : '<span class="mut">未归因</span>'}</td>
        <td>${esc((e.route || "").split("：")[0] || "—")}</td>
        <td>${tag(e.status, stCls[e.status])}</td></tr>`;
    }).join("");
    return head + `
      <div class="card row ledger-causes"><h2>归因分布</h2>
        ${causes.map(([c, n]) => tag(c + " " + n, c === "尺子" ? "amber" : "blue")).join("")}
        ${unassigned ? tag("未归因 " + unassigned) : ""}
      </div>
      <section class="card gap ledger-list">
        <div class="row"><h2>问题记录</h2><div class="chips review-filters push">${filters.join("")}</div></div>
        ${rows ? `<div class="tblwrap"><table class="tbl"><thead><tr>
          <th>编号</th><th>用户原话</th><th>来源</th><th>未通过的检查</th><th>归因</th><th>处理方式</th><th>状态</th>
        </tr></thead><tbody>${rows}</tbody></table></div>` : `<p class="empty">暂无「${statusFilter}」记录</p>`}
      </section>`;
  },
  leave() {
    statusFilter = "全部";
  },
  onChange() {
    hooks.refresh();
    return false;
  },
  actions: {
    open: (el) => editor(+el.dataset.i),
    filter(el) {
      statusFilter = el.dataset.status;
      hooks.refresh();
    },
    add() {
      statusFilter = "全部";
      ledger().push({ id: nextId("CASE-", ledger(), 3), createdAt: new Date().toISOString(), source: "人工抽查", input: "", behavior: "", judgment: "错", failedCheck: "", category: "", cause: "", route: "", status: "待处理", newCases: [], note: "" });
      save("ledger");
      hooks.refresh();
      editor(ledger().length - 1);
    },
    expand(el) {
      const e = ledger()[+el.dataset.i];
      const lines = document.getElementById("variants").value.split("\n").map((s) => s.trim()).filter(Boolean);
      if (!lines.length) return toast("先写至少一个新说法", true);
      const draft = S.project.draft.cases;
      const base = draft.find((c) => c.id === e.caseId) || latestVersion()?.cases.find((c) => c.id === e.caseId);
      const made = lines.map((text, k) => {
        const c = {
          ...(base ? structuredClone(base) : { scene: "", branch: "", type: "正常", context: {}, expected: "", checks: [] }),
          id: nextId("C", draft),
          title: (base?.title || e.category || "Bad Case") + " · 变体 " + ((e.newCases?.length || 0) + k + 1),
          turns: [text],
          set: "错题集",
          review: !!base?.checks?.length,
          source: "Bad Case " + e.id,
        };
        draft.push(c);
        return c.id;
      });
      e.newCases = [...(e.newCases || []), ...made];
      if (e.status === "待处理") e.status = "处理中";
      if (!e.route) e.route = ROUTES[2];
      save("draft", "ledger");
      closeDrawer();
      toast("已扩出 " + made.length + " 道新题（错题集）。检查项是从原题复制的，逐条核对后再发布新版本");
      go("pipeline", "checks", made[0]);
    },
    fixRuler(el) {
      const e = ledger()[+el.dataset.i];
      if (!e.caseId || !S.project.draft.cases.some((c) => c.id === e.caseId)) return toast("草稿里找不到关联用例 " + (e.caseId || ""), true);
      closeDrawer();
      go("pipeline", "checks", e.caseId);
    },
    remove(el) {
      if (el.textContent !== "确认删除？") return (el.textContent = "确认删除？");
      ledger().splice(+el.dataset.i, 1);
      save("ledger");
      closeDrawer();
      hooks.refresh();
    },
  },
};
