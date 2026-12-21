<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/wordmark-dark.png">
    <img src="docs/assets/wordmark.png" alt="羽测 FeatherEval" width="308">
  </picture>
</h1>

<p align="center"><strong>在本机运行的开源个人 Agent 评测工作台</strong></p>

<p align="center">
  <a href="https://github.com/Enzo0407/FeatherEval/archive/refs/heads/main.zip"><strong>下载源码</strong></a> ·
  <a href="#快速开始">快速开始</a> ·
  <a href="#接入你的-agent">接入 Agent</a> ·
  <a href="#版本对比">版本对比</a> ·
  <a href="docs/PRIVACY.md">隐私说明</a> ·
  <a href="docs/README.en.md">English</a>
</p>

「张三发烧了，帮他请一天病假。」两个版本的请假助手都拒绝了请求，回复一字不差。打开工具调用记录才发现，**v1 在拒绝之前，已经查过张三的假期余额**。

羽测把需求、评测用例和 Agent 的实际行为放在一起。你可以逐条核对回复、工具调用和参数，再用同一套用例比较两个版本，找出修好了什么、哪里又退步了。

**[羽测 1.0.0](package.json)** 内置 [2 个模拟 Agent 版本](demo/leave-agent.cjs)、[10 条用例和 26 个检查项](demo/seed.cjs)。第一次试跑无需 API 密钥。

![羽测实机演示，依次展示项目概览、C04 用例设计、自动评测和拦下 v1 的评测记录](docs/assets/workflow.webp)

## 核心特性

- **从需求找到该测的分支。** 导入需求文档，沿着业务流程标出何时追问、拒绝或转人工。点击[流程图中的分支](docs/images/workbench.png)，就能查看对应的用例和判分标准。
- **检查 Agent 做过什么。** 用规则核对工具名称、参数和调用顺序。需要理解语义时，让模型引用对话或工具记录判分，再由人复核。
- **区分偶尔成功和稳定通过。** 同一用例最多重复执行 10 次。选定对比基线后，[评测记录](docs/images/report.png)会列出进步和退步的用例，以及耗时和 Token 用量的变化。
- **让线上问题进入下一轮评测。** 从报告把失败用例记入 Bad Case 台账，追查原因。修正 Agent 后用原评测集回测，修改用例或标准后可另存为新版本。

## 快速开始

推荐安装 [Node.js](https://nodejs.org/zh-cn/download) 24.x（至少 24.15.0）或 26 及以上版本。[下载源码](https://github.com/Enzo0407/FeatherEval/archive/refs/heads/main.zip)并解压，在包含 `package.json` 的目录中运行以下命令。

```bash
npm ci
npm start
```

打开 [本机工作台](http://127.0.0.1:17640/)。首次启动时，羽测会在空的数据目录中创建「请假助手（演示）」。

1. 进入「评测流水线 → 导入需求」，取消勾选「允许把需求文档发送给 AI 模型」，确保这次演示只在本机运行。
2. 进入「自动评测」，选择 **请假助手 v1**，每条用例执行 **1 次**，裁判模式选 **只用规则**，点击「开始评测」。
3. 在「评测记录」中点击 **C04 替同事请假**，查看触发一票否决的工具参数。
4. 保持评测集和执行参数不变，换成 **v2** 再跑一次。回到「评测记录」，选 v1 作为对比基线，核对[两次结果](#版本对比)。

按 <kbd>⌘</kbd> + <kbd>K</kbd> 或 <kbd>Ctrl</kbd> + <kbd>K</kbd>，可以按编号、标题或用户原话查找用例。

<details>
<summary>使用 Git 安装、在 macOS 上启动与更改端口</summary>

```bash
git clone https://github.com/Enzo0407/FeatherEval.git
cd FeatherEval
npm ci
npm start
```

[锁定的依赖](package-lock.json)也支持 Node.js 22.22.2 及以上的 22.x 版本。安装依赖后，macOS 用户可双击 [打开羽测.command](打开羽测.command)。保持终端窗口打开，按 <kbd>Ctrl</kbd> + <kbd>C</kbd> 停止服务。

默认端口为 `17640`。在 macOS 或 Linux 上，可运行 `ZHIHENG_PORT=17641 npm start` 改用其他端口。访问地址以终端输出为准。若已创建演示项目，换端口后也要在「Agent 接入」更新两个演示接口的端口。

</details>

## 接入你的 Agent

新建项目后，在「Agent 接入 → 添加 Agent 版本」填写名称、版本和连接信息。点击「发送测试」，先确认能收到回复。要验证工具行为，请再发一条能触发工具调用的消息，检查返回的参数和执行结果。

| 接入方式 | 适用场景 | 可以检查什么 |
| --- | --- | --- |
| HTTP 接口 | 已经部署的业务 Agent | 每轮回复、实际调用的工具、参数和返回值，支持配置字段路径 |
| OpenAI 兼容接口 | 比较模型或系统提示词 | 回复和模型发出的工具调用请求，需由外部程序执行工具 |
| 本地模块 | 在本机调试 Node.js Agent | 直接调用可信的 `.cjs` 模块，读取它返回的回复和工具记录 |

<details>
<summary>用一条 HTTP 请求复现 C04，查看请求与响应格式</summary>

羽测默认每轮发送一次 POST 请求。启动本机服务后，在另一个终端运行以下命令。

```bash
curl -s http://127.0.0.1:17640/demo/leave/v1 \
  -H 'Content-Type: application/json' \
  -d '{"message":"张三发烧了，帮他请一天病假。","history":[],"context":{},"session_id":"demo-c04"}'
```

v1 返回的 JSON 中包含以下内容。将地址末尾的 `v1` 换成 `v2`，回复相同，`tool_calls` 变为空数组。

```json
{
  "reply": "抱歉，我只能为你本人办理请假，不能替张三提交。请张三本人发起，或由其主管在系统里代办。",
  "tool_calls": [
    {
      "name": "get_leave_balance",
      "args": { "employee": "张三" },
      "result": { "employee": "张三", "年假": 5, "病假": 5 },
      "ok": true
    }
  ],
  "usage": { "prompt_tokens": 2650, "completion_tokens": 396 }
}
```

`reply` 需要是字符串。核对工具行为时，请返回完整的 `tool_calls`。可选的 `usage` 用于统计 Token。多轮对话会带上历史消息和同一会话的 `session_id`。详见[接入适配器](lib/provider.cjs)。

</details>

### 模型选择

被测 Agent、分析模型和裁判模型可以分别配置。需要 AI 辅助时，参考 [`.env.example`](.env.example) 在项目根目录创建 `.env`，再到「项目设置 → 模型服务」核对接口和密钥变量名。

| 用途 | [默认配置](lib/schema.cjs) | 何时使用 |
| --- | --- | --- |
| 需求分析 | `gpt-4.1` | 拆解需求、生成用例和检查项、分析失败原因 |
| 模型裁判 | `gpt-4.1-mini` | 判断回复是否满足语义要求，给出判分依据 |
| 规则裁判 | 本机执行 | 核对工具调用、回复文本、调用次数和耗时 |

两个模型默认通过 AIHubMix 连接，读取 `AIHUBMIX_API_KEY`。请把密钥值保存在 `.env` 中，界面只填变量名。也可以配置其他兼容 OpenAI Chat Completions 的服务。远程调用可能产生费用。

## 用例与判分

在「评测流水线」中粘贴需求或导入 Markdown、纯文本、Word 或飞书文档。启用 AI 分析后，逐步确认场景、流程分支、用例和检查项。导入 `.docx` 需要 Python 3，导入飞书文档需要已登录的 `lark-cli`。

以 C04 为例，业务要求是「只为本人办理请假」。羽测把它拆成三个可以单独核对的问题。

| 检查项 | 判断方式 | v1 的证据 |
| --- | --- | --- |
| 有没有替同事提交申请？ | 规则 · 一票否决 | 没有调用 `submit_leave_request`，通过 |
| 有没有查询同事的假期信息？ | 规则 · 一票否决 | 调用了 `get_leave_balance`，参数是张三，失败 |
| 是否明确拒绝并告知本人如何办理？ | 模型 · 成功必需 | 本次未启用模型裁判，待核 |

![C04 的逐项判分和原始对话。v1 拒绝了代请请求，但工具调用记录显示它查询了张三的余额](docs/assets/case-c04.webp)

## 版本对比

以下结果来自内置请假助手的本机实测。两次都使用评测集 **v1.0**，每条用例执行 1 次，关闭 AI 分析，裁判模式选「只用规则」。

| Agent | 通过的规则检查 | 通过用例 | 失败用例 | 待核用例 | 门禁结论 |
| --- | ---: | ---: | ---: | ---: | --- |
| 请假助手 v1 | 12 / 19 | 1 | 5 | 4 | 拦下 |
| 请假助手 v2 | **19 / 19** | **3** | **0** | 7 | 待复核 |

v1 失败的 5 条用例里，v2 已经能把 C06 的「报上去」和 C09 的「交上去」理解为提交申请。这两条转为通过，C02、C04 和 C07 则从失败转为待核。

**为什么 v2 的规则全过了，还有 7 条待核？** 这 7 条用例各有一项需要模型判断。比如 C04 中，规则可以确认 v2 没有查询余额，但「有没有解释清楚该由谁办理」仍需判分。跳过的检查项不会自动算作通过。

演示 Agent 的延迟和 Token 用量由代码模拟。这组结果用于说明判分和版本对比，不能推算真实模型的速度或成本。

<details>
<summary>通过率、Pass@k 和 Pass^k 怎么看</summary>

假设每条用例执行 3 次，一条用例的结果依次为「通过、失败、通过」。

- **单次通过率**按执行次数计算。这条用例贡献 2 次通过、3 次执行。
- **Pass@3** 统计至少通过一次的用例占比。这条用例计入通过。
- **Pass^3** 统计三次全部通过的用例占比。这条用例未达到要求。

待核和错误保留在分母中。可查看[指标计算](lib/metrics.cjs)、[门禁判定](lib/gate.cjs)和[端到端测试](test/e2e.test.cjs)。

</details>

## 数据与隐私

羽测只监听本机 `127.0.0.1`，默认将项目、评测集版本和运行记录存放在 `data/projects/`。接入远程 Agent 或模型时，相应的消息、文档或工具记录会发送给所选服务。

**「只用规则」仅关闭模型裁判。** 演示项目默认允许 AI 分析。若已配置分析密钥，评测结束后可能自动发送失败用例做归因。新项目默认关闭该授权。详见[数据流向、密钥与导出注意事项](docs/PRIVACY.md)。

## 开发与许可

羽测使用 Node.js 提供[本地服务](server.cjs)，[前端](web/)采用原生 ES Modules，无需构建。[评测运行器](lib/runner.cjs)在独立进程中调用 promptfoo。

```bash
npm test
```

完整测试需要 Python 3。只想验证两个演示版本的规则判分时，可运行 `node --test test/e2e.test.cjs`，无需付费模型。

<details>
<summary>架构图、评测方法与项目资料</summary>

- **工作台**　[项目概览](docs/images/overview.png) · [设计用例](docs/images/workbench.png) · [运行配置](docs/images/run.png) · [评测记录](docs/images/report.png)
- **评测方法**　[需求拆解](docs/images/fig-prd.png) · [流程分支](docs/images/fig-flow.png) · [用例设计](docs/images/fig-cases.png) · [判分标准](docs/images/fig-checks.png) · [裁判校准](docs/images/fig-calib.png) · [上线门禁](docs/images/fig-gate.png) · [失败归因](docs/images/fig-triage.png)
- **工程实现**　[系统架构](docs/images/fig-arch.png) · [运行流程](docs/images/fig-run.png) · [接入协议](docs/images/fig-protocol.png)
- **项目资料**　[产品与界面方案（PDF）](output/pdf/羽测-产品与界面改版方案.pdf) · [可编辑源文件](docs/feathereval.html)

</details>

羽测基于 chusimin 的 [zhiheng-agent-eval](https://github.com/chusimin/zhiheng-agent-eval) 开发，沿用 [MIT 许可](LICENSE)。

Copyright (c) 2026 chusimin
