// Shell: routing, sidebar in loop order, delegated events.
import { S, hooks, api, esc, toast, save, flush, setPath, readInput, closeDrawer } from "./core.js";
import pipeline from "./pages/pipeline.js";
import report from "./pages/report.js";
import badcase from "./pages/badcase.js";
import versions from "./pages/versions.js";
import agents from "./pages/agents.js";
import settings from "./pages/settings.js";
import create from "./pages/create.js";

import overview from "./pages/overview.js";
import { initWorkspace, sidebar, topbar, closeTransient } from "./ui/workspace.js";

const PAGES = { overview, pipeline, report, badcase, versions, agents, settings, new: create };
// Old addresses land on the matching pipeline stage.
const LEGACY = { analysis: ["pipeline", "design"], flow: ["pipeline", "design"], design: ["pipeline", "design"], cases: ["pipeline", "design"], checks: ["pipeline", "design"], run: ["pipeline", "run"] };
const page = () => PAGES[S.route.page] || overview;
initWorkspace(PAGES, route);

function parse() {
  const [, pid, name, ...rest] = location.hash.split("/");
  const p = name ? decodeURIComponent(name) : "overview";
  const args = rest.map(decodeURIComponent);
  if (Object.hasOwn(LEGACY, p)) {
    const [page, stage] = LEGACY[p];
    return { pid: pid ? decodeURIComponent(pid) : null, page, arg: stage || null, arg2: args[0] || null };
  }
  return { pid: pid ? decodeURIComponent(pid) : null, page: Object.hasOwn(PAGES, p) && p !== "new" ? p : "overview", arg: args[0] || null, arg2: args[1] || null };
}
let navigation = 0;
async function route() {
  const request = ++navigation;
  await flush();
  if (request !== navigation) return;
  closeTransient();
  closeDrawer();
  page().leave?.();
  try {
    const r = parse();
    if (!S.projects.length || r.pid === "new") {
      const projects = await api("projects");
      if (request !== navigation) return;
      S.projects = projects;
    }
    if (r.pid === "new") {
      S.route = { pid: "new", page: "new", arg: null };
      S.lastProjectId = S.project?.id || S.lastProjectId;
      S.project = null;
      return render();
    }
    if (!r.pid || !S.projects.some((p) => p.id === r.pid)) {
      location.replace(S.projects.length ? "#/" + S.projects[0].id + "/overview" : "#/new");
      return;
    }
    if (!S.project || S.project.id !== r.pid || ["pipeline", "overview", "report"].includes(r.page)) {
      const project = await api("projects/" + r.pid);
      if (request !== navigation) return;
      if (S.project?.id !== project.id) S.run = null;
      S.project = project;
    }
    S.route = r;
    render();
    window.scrollTo(0, 0);
  } catch (e) {
    if (request !== navigation) return;
    document.getElementById("page").innerHTML = `<div class="empty"><h3>加载失败</h3><p>${esc(e.message)}</p><p>请确认羽测服务正在运行。</p></div>`;
  }
}

function side() { sidebar(PAGES); }
function top() { topbar(page().title); }
function body() {
  document.getElementById("page").innerHTML = page().render();
  page().mount?.();
}
export function render() {
  side();
  top();
  body();
}
hooks.render = render;
hooks.refresh = () => {
  const y = window.scrollY;
  // Keep the scroll position of the workbench columns across re-renders.
  const cols = [...document.querySelectorAll("[data-scroll]")].map((el) => [el.dataset.scroll, el.scrollTop]);
  body();
  side();
  for (const [k, t] of cols) {
    const el = document.querySelector(`[data-scroll="${k}"]`);
    if (el) el.scrollTop = t;
  }
  window.scrollTo(0, y);
};
function parts() {
  const pg = page();
  if (!pg.parts) return;
  document.querySelectorAll("[data-part]").forEach((el) => {
    const fn = pg.parts[el.dataset.part];
    if (fn) el.innerHTML = fn(el.dataset);
  });
}

document.addEventListener("click", async (ev) => {
  const el = ev.target.closest("[data-act]");
  if (!el || el.disabled) return;
  if (ev.target.closest("input,textarea,select") && !ev.target.matches("[data-act]")) return;
  const act = el.dataset.act;
  if (act === "closeDrawer") return closeDrawer();
  const fn = page().actions?.[act];
  if (!fn) return;
  ev.preventDefault();
  try {
    await fn(el, ev);
  } catch (e) {
    if (!e.shown) toast(e.message, true);
  }
});
document.addEventListener("input", (ev) => {
  const el = ev.target;
  if (el.dataset.path && S.project) {
    let v;
    try {
      v = readInput(el);
      el.classList.remove("invalid");
    } catch {
      el.classList.add("invalid");
      return;
    }
    setPath(el.dataset.path, v);
    page().onInput?.(el);
    save(el.dataset.path.split(".")[0]);
  } else page().onInput?.(el, ev);
});
document.addEventListener("change", async (ev) => {
  const el = ev.target;
  if (el.id === "projectSelect") {
    closeTransient();
    location.hash = el.value === "new" ? "#/new" : "#/" + el.value + "/overview";
    return;
  }
  if (page().onChange?.(el, ev) === true) return;
  if (el.dataset.path && (el.tagName === "SELECT" || el.type === "checkbox")) {
    await flush();
    hooks.refresh();
  } else if (el.dataset.path) {
    parts();
    side();
  }
});
document.addEventListener("keydown", (ev) => {
  if (ev.key === "Escape" && !document.querySelector("#popup").open) closeDrawer();
});
window.addEventListener("hashchange", route);
route();
