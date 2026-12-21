import { S, api, esc, field, area, toast, save, hooks, flush } from "../core.js";
import { icon } from "../ui/icons.js";

const tabs = [
  ["general", "基本信息", "folder"],
  ["models", "模型服务", "cpu"],
  ["tools", "工具清单", "code"],
  ["gate", "上线门禁", "shield"],
];

function general(p) {
  return `<section class="card">
<h2>项目信息</h2>
<div class="fields">
<label class="f wide">项目名称${field("name")}</label>
<label class="f wide">项目说明${area("description", { rows: 2, ph: "这个 Agent 帮谁解决什么问题？" })}</label>
<label class="f wide">默认上下文（JSON）${field("context", { type: "json", ph: '{"today":"2026-12-15"}' })}<small>每次调用都会传给 Agent。用例中的同名字段优先。</small></label>
</div></section>
${p.id === "demo-leave" ? `<section class="card row"><div class="grow"><h2>恢复演示项目</h2><p class="mut">恢复初始评测集 v1.0 和两个 Agent 版本，会覆盖项目改动，保留运行记录。</p></div><button class="danger" data-act="reset">恢复演示项目</button></section>` : ""}`;
}
function models() {
  const model = (path, title, hint) => `<section class="card"><h2>${title}</h2><p class="mut">${hint}</p>
<div class="fields">
<label class="f wide">接口地址${field(path + ".baseUrl")}</label>
<label class="f">模型名称${field(path + ".model")}</label>
<label class="f">密钥环境变量名${field(path + ".keyEnv")}</label>
</div></section>`;
  return `<div class="mg-tip">${icon("shield")}<span>使用 OpenAI 兼容接口。请将密钥值写入项目根目录的 <code>.env</code> 文件，这里只填变量名。</span></div>
${model("analyzer", "AI 拆解模型", "从需求中提取指标、场景和流程，生成用例与检查项，并分析失败原因。")}
${model("judge", "LLM 裁判", "逐项引用证据判分。证据不足时标为待核，判定失败后会独立复核一次。")}`;
}
function tools(p) {
  const known = (p.knownTools || []).map((t) => {
    const args = p.toolSignatures?.[t] || [];
    return `<code>${esc(t + (args.length ? "(" + args.join(", ") + ")" : ""))}</code>`;
  });
  return `<section class="card"><h2>Agent 工具清单</h2><p class="mut">AI 生成评测规则时会参考这份清单和历史调用记录。每行填写一个工具，可附带参数。</p>
${area("tools", { rows: 8, type: "lines", ph: "get_order(order_id)\nrefund_order(order_id, amount)" })}
${known.length ? `<h3 class="gap">历史调用过的工具</h3><div class="mg-known row gap-s">${known.join("")}</div>` : ""}</section>`;
}
function gate(p) {
  const limit = (name, title, fallback, max) => `<label class="f">${title}（%）<input type="number" min="0" max="${max}" data-pct="${name}" value="${Math.round((p.gate?.[name] ?? fallback) * 100)}" required><small class="mg-invalid">请填写 0 至 ${max} 的整数</small></label>`;
  return `<section class="card"><h2>门禁阈值</h2>
<p class="mut">对比同一版评测集时，通过率不得低于基线，平均耗时、Token 用量和花费的涨幅分别受限。</p>
<div class="fields">${limit("passRate", "最低通过率", 0.85, 100)}${limit("maxIncrease", "最大允许涨幅", 0.2, 500)}</div></section>
<section class="card"><h2>必过条件</h2><p class="mut">除达到阈值外，还需满足以下要求。</p>
<div class="mg-rule">${icon("check")} 一票否决检查项全部通过</div>
<div class="mg-rule">${icon("check")} 必过集的每道题每次都通过</div></section>`;
}
export default {
  title: "项目设置",
  render() {
    const p = S.project;
    const active = tabs.find(([id]) => id === S.route.arg)?.[0] || "general";
    const render = { general, models, tools, gate }[active];
    return `<div class="mg mg-settings">
<div class="head"><div><h1>项目设置</h1><p class="desc">改动自动保存，仅对当前项目生效。</p></div></div>
<div class="mg-tabs">${tabs.map(([id, name, type]) => `<a href="#/${p.id}/settings/${id}" ${id === active ? 'aria-current="page"' : ""}>${icon(type)}${name}</a>`).join("")}</div>
${render(p)}</div>`;
  },
  onInput(el) {
    if (el.dataset.pct && el.validity.valid) {
      S.project.gate[el.dataset.pct] = Number(el.value) / 100;
      save("gate");
    }
    if (el.dataset.path === "name") {
      const project = S.projects.find((x) => x.id === S.project.id);
      if (project) project.name = S.project.name;
    }
  },
  actions: {
    async reset(el) {
      if (el.textContent !== "确认恢复？") return (el.textContent = "确认恢复？");
      el.disabled = true;
      try {
        await flush();
        await api("demo/reset", { method: "POST", body: {} });
        const demo = await api("projects/demo-leave");
        const project = S.projects.find((x) => x.id === demo.id);
        if (project) project.name = demo.name;
        if (S.project?.id === demo.id) {
          S.project = demo;
          hooks.render();
        }
        toast("演示项目已恢复");
      } finally {
        el.disabled = false;
      }
    },
  },
};
