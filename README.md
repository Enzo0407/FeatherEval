<div align="center">

<img src="docs/images/fig-hero.png" alt="知衡 · Agent 评测平台：把一份需求文档，变成一套能为上线把关的 Agent 评测" width="100%">

<br>

[![License: MIT](https://img.shields.io/badge/License-MIT-1a1a1a.svg?style=flat-square)](LICENSE)
![Node.js 22+](https://img.shields.io/badge/Node.js-22%2B-1a1a1a.svg?style=flat-square)
![本地运行](https://img.shields.io/badge/数据-只存在本机-e8682a.svg?style=flat-square)
![零构建](https://img.shields.io/badge/前端-零构建-1a1a1a.svg?style=flat-square)

**[一图看懂](#一图看懂)** · **[有什么不同](#有什么不同)** · **[方法论](#方法论)** · **[怎么用](#怎么用)** · **[架构](#架构)** · **[快速开始](#快速开始)**

</div>

<br>

## 一图看懂

你给一份 PRD，知衡交回一个上线结论和一份「下一步改什么」的清单。每一步 AI 先做，你确认后下一步自动开始。

<img src="docs/images/fig-overview.png" alt="一图看懂：导入需求 → 拆解需求 → 出题定标准 → 跑评测 → 复核门禁 → 归因回流" width="100%">

<br>

## 有什么不同

大多数评测工具解决「怎么把题跑起来、怎么打分」。知衡补齐的是前后两头：**题从哪来、能不能上线、错了怎么改**。

<img src="docs/images/fig-compare.png" alt="与人工抽查、评测框架、观测面板的对比" width="100%">

<sub>表中「—」指这类方案通常不内置该能力，不代表做不到；很多团队会在评测框架之上自己补齐。</sub>

<br>

## 方法论

知衡把一套完整的 Agent 评测方法固化成了流程。即使不用这个平台，这套方法也可以直接拿去用。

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

<details>
<summary><b>流水线之外的四个页面</b></summary>
<br>

| 页面 | 用来做什么 |
|---|---|
| 评测记录 | 每次运行的完整报告：逐题看对话、工具调用和判分依据；和同一版评测集上的基线对比；一键生成一页报告 |
| Bad Case 台账 | 每条失败记七样：原话、来源、Agent 做了什么、对错、错在哪一步、归哪一类、去哪 |
| 版本与留档 | 评测集就是尺子：查看每个版本、对比版本差异、下载 JSON |
| Agent 接入 | 每个要比较的版本单独登记（v1、v2…），带连通测试 |

</details>

<br>

## 架构

<img src="docs/images/fig-arch.png" alt="总体架构" width="100%">

<img src="docs/images/fig-run.png" alt="一次评测是怎么跑的" width="100%">

<br>

## 快速开始

<img src="docs/images/fig-start.png" alt="五分钟上手" width="100%">

```bash
git clone https://github.com/chusimin/zhiheng-agent-eval.git
cd zhiheng-agent-eval
npm install
cp .env.example .env      # 填入模型密钥（不填也能用「只用规则」跑演示）
npm start                 # 打开 http://127.0.0.1:17640
```

- **需要**：Node.js 22+；一个 OpenAI 兼容接口的模型密钥（AI 拆解、出题、LLM 裁判、归因）；导入 Word 需要 Python 3（macOS、Linux 自带）。
- **换模型**：默认 `gpt-4.1` 做拆解和归因、`gpt-4.1-mini` 做 LLM 裁判；接口地址、模型名、密钥变量名都在「项目设置」里改。
- **从飞书导入**（可选）：本机装好并登录飞书命令行工具 `lark-cli`，知衡用你的身份只读拉取文档。

<br>

## 接入你的 Agent

<img src="docs/images/fig-protocol.png" alt="接入你的 Agent：每一轮 POST 一次" width="100%">

<details>
<summary><b>HTTP 协议</b></summary>
<br>

```jsonc
// 知衡每一轮发出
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
| 本地模块 | 已有的 Node.js 代码：`module.exports = async ({ message, history, context }) => ({ reply, tool_calls })` |

</details>

<br>

## 数据与安全

<img src="docs/images/fig-security.png" alt="数据只在你的电脑上" width="100%">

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

## 路线图

- [x] 需求拆解、流程图、AI 出题、AI 写判分标准，每步人确认
- [x] 规则裁判 + 带证据的 LLM 裁判，k 次运行，五项门禁
- [x] 人工复核裁判、人机一致率、误放 / 误杀
- [x] AI 归因、一个错扩成一类题、Bad Case 台账；没写完的题 AI 补全
- [ ] 在线巡检：定时跑黄金集，低于阈值报警
- [ ] 线上 Bad Case 自动收集（点踩、重复提问、转人工）
- [ ] 多人协作与权限

欢迎提 Issue 和 PR。

<br>

<div align="center">

<sub>MIT License © 2026 chusimin</sub>

</div>
