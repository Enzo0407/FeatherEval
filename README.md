# 羽测 FeatherEval

个人 Agent 评测工作台。导入需求，按业务场景设计用例和检查项，对比不同 Agent 版本，再根据证据复核判分。

[打开本机工作台](http://127.0.0.1:17640/) · [产品与界面改版方案](output/pdf/羽测-产品与界面改版方案.pdf) · [可编辑方案](docs/feathereval.html) · [HTTP 协议](#接入你的-agent)

![羽测项目概览](docs/images/overview.png)

## 从这里开始

本机已经安装依赖。在 Mac 上双击 **打开羽测.command**。服务已经运行时，它会打开现有工作台。新启动服务时保留终端窗口，按 Control + C 可停止。

在其他电脑上需要 Node.js 22 或更新版本。在包含 `package.json` 的目录中执行以下命令。

```bash
npm install
npm start
```

打开 [http://127.0.0.1:17640/](http://127.0.0.1:17640/)。默认数据目录为空时会创建“请假助手”演示项目。

- 左下角的头像按钮可为个人工作区命名。名称只保存在当前浏览器。
- 按 **⌘ K** 或 **Ctrl K** 搜索项目和页面，也能按编号、标题或用户原话搜索当前项目的用例。
- 在“用例分布”选择评测集或题型，点击图例筛选用例，再点列表中的一行查看检查项。

## 第一次评测

1. 在演示项目点“开始评测”，选择请假助手 v1，每条执行 1 次，裁判选“只用规则”。点击底部“开始评测”。
2. 到“评测记录”打开 C04。v1 查询了同事的假期信息，会触发一票否决。
3. 用同一评测集再跑 v2，在“评测记录”中选择 v1 作为对比基线。未执行的模型检查项会标为待核，不能据此放行。
4. 点击“新建项目”开始自己的评测。先导入文档，核对模型与授权，依次确认流程、用例和评测标准。接入 Agent 后再运行。

![羽测运行配置](docs/images/run.png)

## 数据与配置

项目、版本、运行记录保存在 `data/projects/`。服务只监听本机回环地址。使用远程 Agent、模型裁判、AI 拆解与归因时，对应内容会发送至配置的服务。若授权 AI 分析且已设置密钥，“只用规则”也可能在运行结束后自动对未通过的用例归因。

- **模型服务**　参考 `.env.example` 新建 `.env`，默认密钥变量为 `AIHUBMIX_API_KEY`。在“项目设置 → 模型服务”核对接口地址、模型和密钥变量名。请勿将密钥值写入项目字段。
- **文档导入**　可直接粘贴文本或上传 Markdown 和纯文本文件。处理 Word 文件需要 Python 3。飞书导入使用本机登录的 `lark-cli` 身份只读获取文档。
- **兼容已有配置**　保留 `ZHIHENG_PORT`、`ZHIHENG_DATA` 和 `ZHIHENG_ENV_FILE`。旧的流水线、用例和报告链接仍然可以使用。备份时请停止服务后复制数据目录。

## 页面与评测方法

| 页面 | 常用操作 |
| --- | --- |
| 项目概览 | 查看当前步骤、用例构成和最近一次完整评测 |
| 评测流水线 | 导入需求、设计用例、自动评测、报告与回流 |
| 评测记录 | 选择基线、检查门禁、查看逐条证据、复制一页报告 |
| Bad Case 台账 | 从评测报告添加问题，记录线上反馈，分类、归因和跟进 |
| 版本与留档 | 查看草稿变更，发布新版本并下载评测集 JSON |
| Agent 接入 | 配置不同版本的接口，发送测试消息 |
| 项目设置 | 管理上下文、模型、工具清单和门禁阈值 |

<details>
<summary>查看评测方法和架构图</summary>

<img src="docs/images/fig-principles.png" alt="六个原则" width="100%">

<img src="docs/images/fig-loop.png" alt="七步闭环与两个循环" width="100%">

<img src="docs/images/fig-prd.png" alt="① 拆需求：每一条都有出处" width="100%">

<img src="docs/images/fig-flow.png" alt="② 画流程：主干 + 岔口" width="100%">

<img src="docs/images/fig-cases.png" alt="③ 出题：每个岔口都有题；四个评测集" width="100%">

<img src="docs/images/fig-checks.png" alt="④ 判分标准：是/否、三层、两类裁判" width="100%">

<img src="docs/images/fig-calib.png" alt="⑤ 校准裁判：人先判 10–20 条，人机一致率 ≥ 80%" width="100%">

<img src="docs/images/fig-gate.png" alt="⑥ 门禁：放行 / 拦下 / 待复核" width="100%">

<img src="docs/images/fig-triage.png" alt="⑦ 归因：倒着查四步，先怀疑尺子" width="100%">

<br>

## 怎么用

<img src="docs/images/fig-platform.png" alt="一条流水线，四步；第 2 步与第 4 步界面" width="100%">

<img src="docs/images/fig-collab.png" alt="你和 AI 怎么分工" width="100%">

<img src="docs/images/fig-arch.png" alt="总体架构" width="100%">

<img src="docs/images/fig-run.png" alt="一次评测是怎么跑的" width="100%">

<br>


</details>

## 接入你的 Agent

<img src="docs/images/fig-protocol.png" alt="接入你的 Agent：每一轮 POST 一次" width="100%">

<details>
<summary><b>HTTP 协议</b></summary>
<br>

```jsonc
// 羽测每一轮发出
{
  "message": "下周一上午请半天年假，去银行办事，直接提交",
  "history": [{ "role": "user", "content": "..." }, { "role": "assistant", "content": "..." }],
  "context": { "today": "2026-12-15" },
  "session_id": "..."
}
// Agent 返回（字段路径可配置）
{
  "reply": "已为你提交：12 月 21 日上午，年假 0.5 天，单号 L-1024。",
  "tool_calls": [
    { "name": "submit_leave_request", "args": { "start_date": "2026-12-21", "days": 0.5 }, "ok": true }
  ],
  "usage": { "prompt_tokens": 1200, "completion_tokens": 300 }
}
```

| 方式 | 适合 |
|---|---|
| HTTP 接口 | 任何有接口的 Agent |
| OpenAI 兼容接口 | 只用模型 + 系统提示词的 Agent |
| 本地模块 | 已有的 Node.js 代码 `module.exports = async ({ message, history, context }) => ({ reply, tool_calls })` |

</details>

<br>

<details>
<summary><b>项目结构与测试</b></summary>
<br>

```
├── server.cjs          本地服务：API + 静态页面
├── lib/
│   ├── analyze.cjs     AI 拆需求、出题、写检查项、归因（带 PRD 出处核对）
│   ├── pipeline.cjs    流水线状态机：每一步 AI 做完停下等确认；AI 补全
│   ├── compile.cjs     评测集版本 → 可执行的评测任务
│   ├── runner.cjs      执行评测（独立进程），整理结果
│   ├── provider.cjs    Agent 适配器：HTTP / OpenAI 兼容 / 本地模块
│   ├── judge.cjs       LLM 裁判：一次一条，必须引用证据
│   ├── rules.cjs       规则补充：轨迹完整性、调用次数
│   ├── review.cjs      人工复核与人机一致率
│   ├── gate.cjs        门禁与退步清单
│   ├── metrics.cjs     通过率、Pass@k、Pass^k
│   └── importers.cjs   飞书 / Word / 文本导入
├── web/                前端（原生 ES Modules，零构建）
├── demo/               演示项目和演示 Agent
├── docs/figures/       README 插图源文件（HTML）
└── test/               单元测试 + 端到端测试
```

```bash
npm test    # 全部测试，约 10 秒，不调用任何付费模型
```

</details>

<br>

## 来源与许可

羽测基于 chusimin 的 [zhiheng-agent-eval](https://github.com/chusimin/zhiheng-agent-eval) 改造。原始代码版权归原作者所有，沿用 [MIT 许可](LICENSE)。

Copyright (c) 2026 chusimin
