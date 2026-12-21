import { S, SCHEMA, api, esc, fmtTime, toast, hooks, tag } from "../core.js";
import { icon } from "../ui/icons.js";

// Keep unpublished notes when checking another page or switching projects.
const drafts = new Map();

function changes(ch = {}, cases, prev) {
  const titles = new Map([...(prev || []), ...cases].map((c) => [c.id, c.title]));
  const part = (label, ids, cls) => ids?.length
    ? `<div class="mg-changes">${tag(label + " " + ids.length, cls)}<small>${ids.map((id) => esc(id + " " + (titles.get(id) || ""))).join("、")}</small></div>`
    : "";
  return part("新增", ch.added, "green") + part("修改", ch.modified, "amber") + part("删除", ch.removed, "red");
}
function history(p) {
  if (!p.versions.length) return '<p class="mut">发布后可在这里下载评测集、查看每一版的改动。</p>';
  return p.versions.map((v, i) => {
    const runs = p.runs?.filter((r) => r.suiteVersion === v.version && r.status === "done").length || 0;
    const diff = changes(v.changes, v.cases, p.versions[i - 1]?.cases);
    return `<div class="mg-release">
<div class="row">${tag("v" + v.version, "blue")} <small>${fmtTime(v.createdAt)}</small>
<small>${v.cases.length} 道用例 · ${runs} 次评测</small>
<button class="small push" data-act="download" data-v="${esc(v.version)}">${icon("download")} 下载 JSON</button></div>
<p>${esc(v.note)}</p>
${diff ? `<details class="fold gap-s"><summary>查看用例变更</summary>${diff}</details>` : ""}
</div>`;
  }).reverse().join("");
}
function archive(p) {
  const count = p.draft.cases.reduce((k, c) => k + c.checks.filter((x) => x.rubric || x.judge === "rule").length, 0);
  const runs = p.runs?.filter((r) => r.status === "done" && !r.pilot).length || 0;
  const items = [
    ["book", "判分说明", count + " 条检查项", "pipeline/design"],
    ["badcase", "Bad Case 台账", (p.ledger || []).length + " 条记录", "badcase"],
    ["report", "评测报告", runs + " 份报告", "report"],
  ];
  return `<div class="card mg-archive"><h2>相关留档</h2>
${items.map(([type, label, desc, link]) => `<a href="#/${p.id}/${link}"><span class="mg-symbol">${icon(type)}</span><span class="grow"><b>${label}</b><small>${desc}</small></span>${icon("chevronRight")}</a>`).join("")}
<div class="mg-rule">${icon("sliders")} 校准记录 <small class="push">${p.calibration?.length ? p.calibration.length + " 条" : "暂无记录"}</small></div></div>`;
}

export default {
  title: "版本与留档",
  render() {
    const p = S.project;
    const prev = p.versions.at(-1);
    const draft = drafts.get(p.id) || {};
    const cases = p.draft.cases;
    const diff = changes(p.draftChanges, cases, prev?.cases);
    const bad = cases.filter((c) => SCHEMA.validateCase(c).some((i) => i.level === "error"));
    const unreviewed = bad.filter((c) => c.review).length;
    const canPublish = cases.length && !bad.length && (diff || !prev);
    const status = !cases.length ? tag("暂无用例") : diff ? tag("草稿有改动", "amber") : prev ? tag("与 v" + prev.version + " 一致", "green") : tag("等待发布");
    return `<div class="mg mg-versions">
<div class="head"><div class="grow"><h1>版本与留档</h1><p class="desc">开始评测时自动发布评测集，也可在这里手动发布。历史版本和报告会保留。</p></div>
<a class="btn" href="#/${p.id}/pipeline/design">${icon("edit")} 编辑评测集</a></div>
<div class="mg-split">
<div>
<section class="card">
<div class="row"><h2>发布新版本</h2>${status}</div>
${diff}
${bad.length ? `<div class="note red gap-s">${bad.length} 道用例需要修正，其中 ${unreviewed} 道待核对。点击编号查看对应问题。<div>${bad.map((c) => `<a href="#/${p.id}/pipeline/design/${encodeURIComponent(c.id)}">${esc(c.id)}</a>`).join("、")}</div></div>` : ""}
<div class="fields"><label class="f">版本号<input id="vName" value="${esc(draft.vName ?? p.nextVersion)}" placeholder="1.0"></label>
<label class="f wide">变更说明<textarea id="vNote" rows="3" placeholder="这一版改了什么？为什么改？">${esc(draft.vNote)}</textarea></label></div>
<div class="row gap"><small class="grow">${!cases.length ? "请先添加评测用例" : !diff && prev ? "修改用例后可发布新版本" : "发布后可在版本历史中下载"}</small><button class="primary" data-act="publish" ${canPublish ? "" : "disabled"}>${icon("upload")} 发布版本</button></div></section>
<section class="card"><div class="row"><h2>版本历史</h2>${tag(p.versions.length)}</div>${history(p)}</section>
</div>
${archive(p)}
</div></div>`;
  },
  onInput(el) {
    if (el.id !== "vNote" && el.id !== "vName") return;
    const id = S.project.id;
    drafts.set(id, { ...drafts.get(id), [el.id]: el.value });
  },
  actions: {
    async publish(el) {
      const version = document.getElementById("vName").value.trim() || S.project.nextVersion;
      const note = document.getElementById("vNote").value.trim();
      if (!note) {
        document.getElementById("vNote").focus();
        return toast("请填写变更说明", true);
      }
      const pid = S.project.id;
      el.disabled = true;
      try {
        const r = await api("projects/" + pid + "/versions", { method: "POST", body: { version, note } });
        drafts.delete(pid);
        if (S.project?.id === pid) {
          S.project.versions = r.project.versions;
          S.project.nextVersion = r.project.nextVersion;
          S.project.draftChanges = r.project.draftChanges;
          if (el.isConnected) hooks.refresh();
        }
        toast("已发布评测集 v" + r.version);
      } finally {
        el.disabled = false;
      }
    },
    download(el) {
      const v = S.project.versions.find((v) => v.version === el.dataset.v);
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([JSON.stringify({ project: S.project.name, ...v }, null, 2)], { type: "application/json" }));
      a.download = S.project.name + "-评测集-v" + v.version + ".json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    },
  },
};
