import { S, api, esc, toast } from "../core.js";
import { icon } from "../ui/icons.js";

export default {
  title: "新建评测项目",
  render() {
    const back = S.projects.find((p) => p.id === S.lastProjectId) || S.projects[0];
    return `<section class="mg mg-create panel">
<header><h1>新建评测项目</h1><p>一个项目可以对比同一 Agent 的多个版本。</p></header>
<div class="mg-body">
<label class="f">项目名称<input id="newName" placeholder="例如，客服退款助手" required></label>
<label class="f"><span>项目说明 <small>选填</small></span><textarea id="newDesc" rows="4" placeholder="这个 Agent 帮谁解决什么问题？"></textarea></label>
<div class="mg-tip">${icon("file")}<span>创建后可导入飞书文档、上传文件或直接粘贴需求。</span></div>
<div class="row">${back ? `<a class="btn push" href="#/${esc(back.id)}/overview">取消</a>` : '<span class="push"></span>'}<button class="primary" data-act="create">创建并导入需求 ${icon("arrowRight")}</button></div>
</div></section>`;
  },
  mount() {
    const name = document.getElementById("newName");
    name.focus({ preventScroll: true });
    name.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && !event.isComposing) document.querySelector('[data-act="create"]').click();
    });
  },
  actions: {
    async create(el) {
      const input = document.getElementById("newName");
      const name = input.value.trim();
      if (!name) {
        input.focus();
        return toast("请填写项目名称", true);
      }
      const description = document.getElementById("newDesc").value.trim();
      el.disabled = true;
      try {
        const p = await api("projects", { method: "POST", body: { name, description } });
        S.projects.unshift({ id: p.id, name: p.name, description: p.description, updatedAt: p.updatedAt });
        if (el.isConnected) location.hash = "#/" + p.id + "/pipeline/import";
      } finally {
        el.disabled = false;
      }
    },
  },
};
