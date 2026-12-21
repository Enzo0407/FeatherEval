// Agent 接入：版本 + 接入方式 + 连通测试。
import { S, api, esc, field, area, save, flush, hooks, go, ms } from "../core.js";
import { icon } from "../ui/icons.js";
const ADAPTERS = { http: "HTTP 接口", openai: "OpenAI 兼容接口", module: "本地模块" };
const list = () => S.project.agents;
const idx = () => Math.max(0, list().findIndex((a) => a.id === S.route.arg));
let probe = null,
  probeMsg = "",
  probeProject = null;
function adapterFields(i, a) {
  const P = "agents." + i + ".config";
  if (a.adapter === "http")
    return `<div class="fields">
<label class="f wide">接口地址${field(P + ".url", { ph: "https://your-agent/api/chat" })}</label>
<label class="f">回复字段路径${field(P + ".outputPath", { ph: "reply" })}</label>
<label class="f">工具调用字段路径${field(P + ".toolCallsPath", { ph: "tool_calls" })}</label>
<label class="f">密钥环境变量名（可选）${field(P + ".keyEnv", { ph: "AGENT_API_KEY" })}</label>
<label class="f">Token 用量字段路径${field(P + ".usagePath", { ph: "usage" })}</label>
</div>
<details class="fold gap"><summary>高级设置 <small>请求字段、超时与请求头</small></summary>
<div class="fields"><label class="f">输入字段名${field(P + ".inputField", { ph: "message" })}</label>
<label class="f">历史字段名${field(P + ".historyField", { ph: "history" })}</label>
<label class="f">上下文字段名${field(P + ".contextField", { ph: "context" })}</label>
<label class="f">超时（毫秒）${field(P + ".timeoutMs", { type: "number", ph: "120000" })}</label>
<label class="f wide">额外请求头（JSON）${field(P + ".headers", { type: "json", ph: '{"X-Env":"staging"}' })}</label>
</div></details>`;
  if (a.adapter === "openai")
    return `<div class="fields">
<label class="f">接口地址${field(P + ".baseUrl", { ph: "https://aihubmix.com/v1" })}</label>
<label class="f">模型${field(P + ".model", { ph: "gpt-4.1-mini" })}</label>
<label class="f">密钥环境变量名${field(P + ".keyEnv", { ph: "AIHUBMIX_API_KEY" })}</label>
<label class="f wide">系统提示词${area(P + ".system", { rows: 4 })}</label></div>
<p class="note amber gap-s">OpenAI 兼容接口只能拿到回复和模型发起的 tool_calls，拿不到工具的真实执行结果，工具类规则检查会受限。</p>`;
  return `<div class="fields"><label class="f wide">模块路径（相对项目根目录，或绝对路径）${field(P + ".path", { ph: "my-agent/adapter.cjs" })}</label></div>
<pre>module.exports = async ({ message, history, context }) => ({
  reply: "回复文本",
  tool_calls: [{ name: "工具名", args: {...}, result: {...} }],
  usage: { prompt_tokens: 0, completion_tokens: 0 }
});</pre>`;
}
function probeView() {
  if (!probe) return "";
  if (!probe.ok) return `<div class="note red gap-s">连不上：${esc(probe.error)}</div>`;
  return `<div class="note ${probe.hasTrajectory ? "green" : "amber"} gap-s">${probe.hasTrajectory ? "✓ 连通，并返回了工具调用记录，可以做过程评测。" : "连通了，但没有返回工具调用记录：只能做端到端评测，工具类规则检查都会失败。"} 耗时 ${ms(probe.latencyMs)}</div>
<div class="turn"><div class="u">Agent 回复</div><div class="a">${esc(probe.output)}</div></div>
${probe.toolCalls.map((t) => `<div class="toolcall"><code>${esc(t.name)}</code> ${esc(JSON.stringify(t.args))}</div>`).join("")}`;
}
function editor() {
  const i = idx();
  const a = list()[i];
  return `<div class="panel">
<section>
<div class="row"><h2>版本信息</h2><code class="mut">${esc(a.id)}</code><button class="small danger push" data-act="del">${icon("trash")} 删除</button></div>
<div class="fields">
<label class="f">名称${field("agents." + i + ".name", { ph: "请假助手" })}</label>
<label class="f">版本${field("agents." + i + ".version", { ph: "v2" })}</label>
<label class="f wide">版本说明（写入评测报告）${field("agents." + i + ".note", { ph: "例如，修正请假日期的计算方式" })}</label></div></section>
<section><div class="row"><h2 class="grow">接入方式</h2>
<div class="seg">${Object.entries(ADAPTERS).map(([k, l]) => `<button class="${a.adapter === k ? "on" : ""}" aria-pressed="${a.adapter === k}" data-act="adapter" data-v="${k}">${l}</button>`).join("")}</div></div>
${adapterFields(i, a)}</section>
<section><h2>连通测试</h2>
<div class="row gap-s"><input id="probeMsg" class="grow" aria-label="测试消息" value="${esc(probeMsg)}" placeholder="输入测试消息，留空发送「你好」"><button class="primary" data-act="probe">发送测试 ${icon("arrowRight")}</button></div>
<div id="probeOut" aria-live="polite">${probeView()}</div>
<details class="fold gap"><summary>羽测 HTTP 协议</summary><p class="mut">每轮 POST 请求</p><pre>{ "message": "本轮用户输入",
  "history": [{"role":"user","content":"..."},{"role":"assistant","content":"..."}],
  "context": { "today": "2026-12-15" },
  "session_id": "..." }</pre><p class="mut">Agent 返回示例，可在上方配置字段路径</p><pre>{ "reply": "回复文本",
  "tool_calls": [{ "name": "submit_leave_request", "args": {"start_date":"2026-12-21"}, "result": {...}, "ok": true }],
  "usage": { "prompt_tokens": 1200, "completion_tokens": 300 } }</pre><p class="mut">要做过程评测（工具、参数、顺序），必须返回 tool_calls。密钥只填环境变量名，值写在项目根目录的 .env 文件里。</p></details></section>
</div>`;
}
export default {
  title: "Agent 接入",
  render() {
    if (probeProject !== S.project.id) {
      probeMsg = "";
      probeProject = S.project.id;
    }
    const index = idx();
    const add = `<button class="primary" data-act="add">${icon("plus")} 添加 Agent 版本</button>`;
    return `<div class="mg mg-agents"><div class="head"><div class="grow"><h1>Agent 接入</h1><p class="desc">为每个版本单独配置接口，使用同一评测集对比表现。</p></div>
${list().length ? `<button data-act="toRun">${icon("play")} 去评测</button>${add}` : ""}</div>
${!list().length ? `<div class="empty"><span class="mg-symbol">${icon("agents")}</span><h2>接入第一个 Agent</h2><p>支持 HTTP 接口、OpenAI 兼容接口和本地模块。</p>${add}</div>` : `<div class="mg-split">
<div class="card mg-picker"><div class="row"><h3>Agent 版本</h3><span class="tag">${list().length}</span></div>
<div class="mg-options">${list().map((a, i) =>
  `<button aria-pressed="${i === index}" data-act="open" data-id="${esc(a.id)}">
  ${icon("agents")}<span><b>${esc(a.name || "未命名")} ${esc(a.version)}</b><small>${esc(ADAPTERS[a.adapter] || a.adapter)}</small>${a.note ? `<small title="${esc(a.note)}">${esc(a.note)}</small>` : ""}</span>${icon("chevronRight")}</button>`
).join("")}</div></div>${editor()}</div>`}</div>`;
  },
  leave() {
    probe = null;
  },
  mount() {
    const button = document.querySelector('.mg-options [aria-pressed="true"]');
    if (button) button.scrollIntoView({ block: "nearest", inline: "nearest" });
  },
  onInput(el) {
    if (el.id === "probeMsg") probeMsg = el.value;
    if (!el.dataset.path) return;
    const a = list()[idx()];
    const selected = document.querySelector('.mg-options [aria-pressed="true"]');
    if (!selected) return;
    if (/\.(name|version)$/.test(el.dataset.path)) selected.querySelector("b").textContent = (a.name || "未命名") + " " + (a.version || "");
    if (el.dataset.path.endsWith(".note")) {
      const span = selected.querySelector("span");
      const note = span.querySelector("small:nth-of-type(2)") || span.appendChild(document.createElement("small"));
      note.textContent = note.title = a.note;
    }
    probe = null;
    document.getElementById("probeOut").replaceChildren();
  },
  actions: {
    open(el) {
      go("agents", el.dataset.id);
    },
    toRun: () => go("pipeline", "run"),
    add() {
      const last = list().at(-1);
      const a = last
        ? { ...structuredClone(last), id: "a-" + Math.random().toString(36).slice(2, 8), version: "", note: "" }
        : { id: "a-" + Math.random().toString(36).slice(2, 8), name: "", version: "v1", adapter: "http", note: "", config: { outputPath: "reply", toolCallsPath: "tool_calls", usagePath: "usage" } };
      list().push(a);
      save("agents");
      probe = null;
      go("agents", a.id);
    },
    del(el) {
      if (el.textContent !== "确认删除？") return (el.textContent = "确认删除？");
      list().splice(idx(), 1);
      save("agents");
      probe = null;
      if (!S.route.arg) hooks.refresh();
      else go("agents", list()[0]?.id || "");
    },
    adapter(el) {
      const a = list()[idx()];
      probe = null;
      a.adapter = el.dataset.v;
      a.config ??= {};
      save("agents");
      hooks.refresh();
    },
    async probe(el) {
      const dest = "projects/" + S.project.id + "/agents/" + list()[idx()].id + "/probe";
      const message = probeMsg || "你好";
      const out = document.getElementById("probeOut");
      el.disabled = true;
      out.innerHTML = '<p class="mut">发送中…</p>';
      let result;
      try {
        await flush();
        if (!el.isConnected || !out.hasChildNodes()) return;
        result = await api(dest, { method: "POST", body: { message } });
      } catch (e) {
        result = { ok: false, error: e.message };
      } finally {
        el.disabled = false;
      }
      if (!el.isConnected || !out.hasChildNodes()) return;
      probe = result;
      out.innerHTML = probeView();
    },
  },
};
