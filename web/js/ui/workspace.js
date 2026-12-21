import { S, esc, fmtTime } from "../core.js";
import { icon } from "./icons.js";

const menu = [
  ["评测工作台", "overview", "pipeline", "report", "badcase"],
  ["管理与配置", "versions", "agents", "settings"],
];
const popup = document.querySelector("#popup");
const mobile = matchMedia("(max-width: 860px)");
const side = document.querySelector("#side");
const nameKey = "feathereval.workspace";
let name = "我的工作区";
try { name = localStorage.getItem(nameKey) || name; } catch {}
const project = () => S.project || S.projects.find(p => p.id === S.lastProjectId) || S.projects[0];
const home = () => project() ? "#/" + project().id + "/overview" : "#/new";
const close = `<button type="button" class="iconbtn" data-ui="close" aria-label="关闭">${icon("close")}</button>`;
const searchEntry = (key, text, href, category) =>
  `<a href="${esc(href)}">${icon(key)}<span class="clip">${esc(text)}</span><small>${esc(category)}</small></a>`;

export function sidebar(pages) {
  const p = project(), pl = p?.pipeline || {};
  const busy = p?.aiRunning || pl.run?.state === "running";
  const waiting = ["analyze", "cases", "checks", "report"].some(k => pl[k]?.state === "review");
  const open = (p?.ledger || []).filter(x => x.status !== "已关闭").length;
  const states = { pipeline: busy ? "进行中" : waiting ? "待确认" : "", badcase: open };
  const item = key => `<a href="#/${p.id}/${key}" ${key === S.route.page ? 'aria-current="page"' : ""}>${icon(key,19)}${pages[key].title}${states[key] ? `<small>${states[key]}</small>` : ""}</a>`;
  side.innerHTML = `
    <a class="brand" href="${home()}"><img alt="" src="/mark.svg" width="38" height="38">羽测<span>FeatherEval</span></a>
    <div class="projectPick">${icon("folder",19)}<span class="clip">${esc(p?.name || "选择项目")}</span>${icon("switch",17)}
    <select id="projectSelect" aria-label="切换项目">
      ${S.projects.map(x => `<option value="${x.id}" ${p?.id === x.id ? "selected" : ""}>${esc(x.id === p?.id ? p.name : x.name)}</option>`).join("")}
      <option value="new">＋ 新建项目</option>
    </select></div>
    ${p ? `<nav>${menu.map(([group,...keys]) => `<div class="navLabel">${group}</div>${keys.map(item).join("")}`).join("")}</nav>` : ""}
    <footer>
      <button data-ui="guide">${icon("help",19)}使用指南</button>
      <button data-ui="workspace" class="profile" title="编辑工作区名称"><span class="avatar">${esc(name === "我的工作区" ? "羽" : [...name][0])}</span>
      <span class="grow"><b class="clip">${esc(name)}</b><small>项目存于本机</small></span>${icon("edit",15)}</button>
    </footer>`;
}
export function topbar(title) {
  document.title = title + " · 羽测 FeatherEval";
  document.body.classList.toggle("haspipe", S.route.page === "pipeline");
  const shortcut = /Mac|iPhone|iPad/.test(navigator.platform) ? "⌘ K" : "Ctrl K";
  document.querySelector("#top").innerHTML = `
  <button class="iconbtn" data-ui="toggle" aria-label="切换侧栏" aria-controls="side" aria-expanded="${!side.inert}">${icon("sidebar",19)}</button>
  <span class="divider"></span><span class="crumb clip">${esc(name)}</span><span class="crumb">${icon("chevronRight",14)}</span><strong>${esc(title)}</strong>
  <small class="saved"></small><button class="searchTrigger push" data-ui="search" aria-label="搜索项目或用例">${icon("search",17)}<span>搜索项目、用例…</span><kbd>${shortcut}</kbd></button>
  ${S.route.page === "new" ? "" : `<a class="btn primary" href="#/new">${icon("plus",17)}新建项目</a>`}`;
}

function panel(show) {
  document.body.classList.toggle("navOpened", mobile.matches && show);
  document.body.classList.toggle("navHidden", !mobile.matches && !show);
  side.inert = !show;
  document.querySelector('[data-ui="toggle"]')?.setAttribute("aria-expanded", String(show));
}
mobile.addEventListener("change", () => panel(!mobile.matches));
panel(!mobile.matches);
export function closeTransient() {
  popup.close();
  if (mobile.matches) panel(false);
}

function search(pages) {
  const p = S.project;
  const entries = [
    ...S.projects.map(x => ["folder", x.id === p?.id ? p.name : x.name, "#/" + x.id + "/overview", "项目"]),
    ...(p ? [
      ...menu.flatMap(([, ...keys]) => keys.map(k => [k, pages[k].title, "#/" + p.id + "/" + k, "页面"])),
      ...p.draft.cases.map(c => ["list", c.id + " · " + c.title, "#/" + p.id + "/pipeline/design/" + encodeURIComponent(c.id), "用例", c.turns?.join(" ")]),
      ...p.runs.filter(r => r.status === "done").map(r => ["report", r.agentLabel + " · " + fmtTime(r.createdAt), "#/" + p.id + "/report/" + r.id, "报告"]),
    ] : []),
    ["plus", "新建项目", "#/new", "操作"]
  ];
  popup.innerHTML = `<div class="searchBox">${icon("search",21)}<input autofocus autocomplete="off" aria-label="搜索" placeholder="搜索项目、页面、当前项目的用例和报告">${close}</div><div class="matches"></div>`;
  const field = popup.querySelector("input"), list = popup.querySelector(".matches");
  function update() {
    const q = field.value.trim().toLowerCase();
    const hits = entries.filter(([,text,,cat,extra]) => [text,cat,extra].join(" ").toLowerCase().includes(q));
    list.innerHTML = hits.map(row => searchEntry(...row)).join("") || '<p class="mut">没有匹配项，请换个关键词。</p>';
    list.scrollTop = 0;
  }
  field.oninput = update;
  update();
}
function editWorkspace() {
  popup.innerHTML = `<form class="popBody"><div class="row"><h2 class="grow">个人工作区</h2>${close}</div>
  <label class="f gap">工作区名称<input autofocus value="${esc(name)}" required maxlength="24" pattern=".*\\S.*" placeholder="我的工作区"></label>
  <p class="hint">名称和头像首字仅在此浏览器保存，不会修改评测项目。</p>
  <div class="row gap"><button class="primary push">保存名称</button></div></form>`;
}
function guide() {
  const p = project(), url = p && "#/" + p.id + "/";
  popup.innerHTML = `<div class="popBody"><div class="row"><h2 class="grow">羽测使用指南</h2>${close}</div>
  <h3>体验演示项目</h3><p>打开${S.projects.some(x => x.id === "demo-leave") ? '<a href="#/demo-leave/pipeline/run">请假助手演示</a>' : "演示项目"}，选择一个 Agent 版本和「只用规则」。分别运行 v1 和 v2，再到评测记录里对比。跳过模型裁判的结果仅供调试。</p>
  <h3>评测自己的 Agent</h3><p><a href="#/new">新建项目</a>，导入需求后依次确认流程、用例和检查项。在「Agent 接入」中配置要评测的版本，完成评测后查看报告、复核判分。</p>
  <h3>数据和模型</h3><p>项目保存在本机。启用 AI 分析、归因、模型裁判或远程 Agent 时，相关内容会发送至配置的接口。密钥写在项目根目录的 .env 文件中。</p>
  ${url ? `<div class="row gap"><a href="${url}settings/models" class="btn">${icon("cpu")}模型设置</a><a class="btn" href="${url}agents">${icon("agents")}Agent 接入</a></div>` : ""}</div>`;
}
export function initWorkspace(pages, route) {
  const actions = { search: () => search(pages), workspace: editWorkspace, guide };
  function display(key) {
    if (popup.open) popup.close();
    actions[key]();
    popup.setAttribute("aria-label", { search:"搜索", workspace:"个人工作区", guide:"使用指南" }[key]);
    popup.showModal();
  }
  popup.addEventListener("submit", event => {
    event.preventDefault();
    const input = popup.querySelector("input");
    name = input.value.trim() || "我的工作区";
    try { localStorage.setItem(nameKey, name); } catch {
      input.setCustomValidity("浏览器无法保存名称，请允许本地存储后重试");
      input.reportValidity();
      return;
    }
    popup.close();
    sidebar(pages);
    topbar(pages[S.route.page].title);
  });
  document.addEventListener("click", event => {
    const button = event.target.closest("[data-ui]");
    const key = button?.dataset.ui;
    if (key === "toggle") return panel(side.inert);
    const link = event.target.closest("#popup a, #side a");
    if (link && link.hash === location.hash && !event.metaKey && !event.ctrlKey) {
      event.preventDefault();
      closeTransient();
      return route();
    }
    if (event.target === popup || key === "close" || link) return closeTransient();
    if (!side.contains(event.target) && !popup.contains(event.target) && document.body.classList.contains("navOpened")) {
      event.preventDefault();
      event.stopImmediatePropagation();
      return panel(false);
    }
    if (key && actions[key]) display(key);
  }, true);
  document.addEventListener("keydown", event => {
    if (event.isComposing) return;
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      return display("search");
    }
    if (event.key === "Escape" && !popup.open) closeTransient();
    if (!popup.open || !popup.querySelector(".matches")) return;
    const targets = [...popup.querySelectorAll(".searchBox input, .matches a")];
    const i = targets.indexOf(document.activeElement);
    if (event.key === "Enter" && i === 0) targets[1]?.click();
    if (["ArrowDown", "ArrowUp"].includes(event.key)) {
      event.preventDefault();
      targets[(i + (event.key === "ArrowDown" ? 1 : -1) + targets.length) % targets.length].focus();
    }
  });
}
