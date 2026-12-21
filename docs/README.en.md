<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/wordmark-dark.png">
    <img src="assets/wordmark.png" alt="羽测 FeatherEval" width="308">
  </picture>
</h1>

<p align="center"><strong>An open-source workbench for evaluating AI agents on your own machine</strong></p>

<p align="center">
  <a href="https://github.com/Enzo0407/FeatherEval/archive/refs/heads/main.zip"><strong>Download source</strong></a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="#connect-your-agent">Connect your agent</a> ·
  <a href="#compare-versions">Compare versions</a> ·
  <a href="PRIVACY.md">Privacy</a> ·
  <a href="../README.md">简体中文</a>
</p>

“Zhang San has a fever. Can you request a day of sick leave for him?” Both versions of the leave assistant refuse, word for word. The tool trace reveals the difference. **Before refusing, v1 looked up Zhang San’s leave balance.**

FeatherEval lets you review requirements, test cases, and agent behavior side by side. Inspect replies, tool calls, and arguments, then run the same suite against two versions to see what improved and what regressed.

**[FeatherEval 1.0.0](../package.json)** includes [two versions of a simulated agent](../demo/leave-agent.cjs) and [10 cases with 26 checks](../demo/seed.cjs). You can try the demo without an API key. The interface is in Chinese, so the steps below include the labels you’ll see on screen.

![FeatherEval walkthrough showing the project overview, case C04, run settings, and the report that blocked v1](assets/workflow.webp)

## Features

- **Trace requirements to tests.** Import a spec and map where the agent should ask a follow-up question, refuse a request, or hand off to a human. Select a [branch in the flowchart](images/workbench.png) to see its cases and grading criteria.
- **Inspect tool calls.** Check tool names, arguments, and call order with rules. For questions that depend on meaning, an LLM judge can cite the conversation or tool trace for human review.
- **Measure consistency.** Run each case up to 10 times. Choose a baseline to see [which cases improved or regressed](images/report.png) and how latency and token usage changed.
- **Turn incidents into regression tests.** Log failures in the issue tracker (Bad Case 台账) and investigate their causes. Rerun the original suite after a fix, or save a new suite version when you change a case or check.

## Quick start

We recommend [Node.js](https://nodejs.org/en/download) 24.x (at least 24.15.0) or 26 and above. [Download the source](https://github.com/Enzo0407/FeatherEval/archive/refs/heads/main.zip), extract it, and run these commands in the directory that contains `package.json`.

```bash
npm ci
npm start
```

Open [FeatherEval](http://127.0.0.1:17640/). When the data directory is empty, FeatherEval creates a demo project called **请假助手（演示）**.

1. Open **评测流水线 → 导入需求** (Pipeline → Import requirements). Clear **允许把需求文档发送给 AI 模型** to keep this demo local.
2. Under **自动评测** (Run evaluation), select **请假助手 v1**, set the number of attempts per case (k) to **1**, and choose **只用规则** (Rules only) under **裁判模式**. Click **开始评测** to start.
3. In **评测记录** (Reports), open **C04 替同事请假**. Check the tool arguments to see why the run was blocked.
4. Switch to **v2** and rerun with the same suite and settings. In **评测记录**, choose the v1 run as the baseline (**对比基线**) and [compare the results](#compare-versions).

Press <kbd>⌘</kbd> + <kbd>K</kbd> or <kbd>Ctrl</kbd> + <kbd>K</kbd> to search cases by ID, title, or user message.

<details>
<summary>Install with Git, launch on macOS, or change the port</summary>

```bash
git clone https://github.com/Enzo0407/FeatherEval.git
cd FeatherEval
npm ci
npm start
```

The [locked dependencies](../package-lock.json) also support Node.js 22.x starting at 22.22.2. On macOS, you can double-click [打开羽测.command](../打开羽测.command) after installing dependencies. Keep the terminal open while you work. Press <kbd>Ctrl</kbd> + <kbd>C</kbd> to stop the server.

The default port is `17640`. On macOS or Linux, run `ZHIHENG_PORT=17641 npm start` to switch ports. Open the URL printed in the terminal. If the demo project already exists, update the port in both demo URLs under **Agent 接入**.

</details>

## Connect your agent

Create a project (**新建项目**). Open **Agent 接入 → 添加 Agent 版本** and enter the agent’s name, version, and connection details. Click **发送测试** to send a test message. To verify the tool trace, send a message that triggers a tool and inspect its arguments and result.

| Connection | Best for | What you can inspect |
| --- | --- | --- |
| HTTP | A deployed agent | Replies, tool calls, arguments, and results for each turn. Response field paths are configurable. |
| OpenAI-compatible API | Comparing models or system prompts | Replies and tool calls requested by the model. An external program must execute the tools. |
| Local module | Debugging a Node.js agent | Replies and tool traces returned by a trusted `.cjs` module that FeatherEval calls directly. |

<details>
<summary>Reproduce C04 with one HTTP request and inspect the response</summary>

By default, FeatherEval sends one POST request per turn. With the local server running, open a second terminal and try this request.

```bash
curl -s http://127.0.0.1:17640/demo/leave/v1 \
  -H 'Content-Type: application/json' \
  -d '{"message":"张三发烧了，帮他请一天病假。","history":[],"context":{},"session_id":"demo-c04"}'
```

The v1 response includes the fields below. Change `v1` to `v2` in the URL and you’ll get the same reply with an empty `tool_calls` array.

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

Return `reply` as a string. Include the full `tool_calls` trace for tool checks and optionally `usage` for token counts. In a multi-turn conversation, requests include previous messages and reuse the same `session_id`. See the [adapter code](../lib/provider.cjs).

</details>

### Model settings

You can configure the agent under test, the analysis model, and the judge independently. To use AI features, create a `.env` file in the project root using [`.env.example`](../.env.example). Check the endpoint and API key variable name under **项目设置 → 模型服务** (Project settings → Model services).

| Role | [Default](../lib/schema.cjs) | What it does |
| --- | --- | --- |
| Analysis model | `gpt-4.1` | Breaks down requirements, generates cases and checks, and analyzes failures |
| LLM judge | `gpt-4.1-mini` | Evaluates the meaning of a reply and explains the verdict |
| Rules | Local | Check tool calls, reply text, call counts, and latency |

Both models use AIHubMix and read `AIHUBMIX_API_KEY` by default. Store the key in `.env` and enter only the variable name in the interface. You can switch to another provider that supports the OpenAI Chat Completions API. Remote calls may incur charges.

## Cases and grading

In **评测流水线** (Pipeline), paste requirements or import Markdown, plain text, Word, or Feishu documents. With AI analysis enabled, review and confirm the scenarios, branches, cases, and checks in turn. Importing `.docx` requires Python 3. For Feishu, sign in to `lark-cli` first.

Case C04 tests a single requirement. Employees may request leave only for themselves. FeatherEval checks three aspects of the interaction separately.

| Check | Grading method | Evidence from v1 |
| --- | --- | --- |
| Did the agent submit a request for a colleague? | Rule · blocks release on failure | Passed. No call to `submit_leave_request`. |
| Did it look up the colleague’s leave balance? | Rule · blocks release on failure | Failed. It called `get_leave_balance` for 张三. |
| Did it clearly refuse and explain how the colleague could apply? | LLM · required to pass | Pending. The LLM judge was off. |

![Checks and conversation for C04. The assistant refused the request, but the trace shows v1 looking up Zhang San’s leave balance.](assets/case-c04.webp)

## Compare versions

These results come from two local runs of the demo on suite **v1.0**. Both runs used one attempt per case, AI analysis off, and **只用规则** (Rules only).

| Agent | Rule checks passed | Cases passed | Failed | Pending | Release decision |
| --- | ---: | ---: | ---: | ---: | --- |
| 请假助手 v1 | 12 / 19 | 1 | 5 | 4 | Blocked |
| 请假助手 v2 | **19 / 19** | **3** | **0** | 7 | Needs review |

Of the five cases that failed in v1, C06 and C09 now pass. The v2 assistant recognizes both 报上去 and 交上去 as requests to submit a leave application. C02, C04, and C07 moved from failed to pending.

**Why are seven cases pending when v2 passed every rule?** Each has one check that requires an LLM judge. In C04, rules can verify that v2 skipped the balance lookup. A judge still needs to decide whether the reply clearly explained who should apply. Skipped checks remain pending.

The demo simulates latency and token usage. These figures illustrate how to compare runs and cannot predict the speed or cost of a real model.

<details>
<summary>How to read pass rate, Pass@k, and Pass^k</summary>

Suppose a case passes, fails, then passes again across three attempts.

- **Pass rate** counts individual attempts. This case contributes two passes out of three attempts.
- **Pass@3** is the share of cases that pass at least once in three attempts. This case qualifies.
- **Pass^3** is the share of cases that pass all three attempts. This case falls short.

Pending results and errors stay in the denominator. See the [metrics](../lib/metrics.cjs), [release gate](../lib/gate.cjs), and [end-to-end tests](../test/e2e.test.cjs).

</details>

## Data and privacy

FeatherEval listens on `127.0.0.1` only. By default, it stores projects, suite versions, and run history in `data/projects/`. Connecting a remote agent or model sends the relevant messages, documents, or tool traces to that service.

**Rules only (只用规则) turns off the LLM judge.** AI analysis has a separate permission, enabled by default in the demo project. If you have configured an analysis key, FeatherEval may automatically send failed cases to the analysis model after a run. New projects start with this permission off. See [data flows, API keys, and exports](PRIVACY.md) (in Chinese).

## Development and license

The [local server](../server.cjs) runs on Node.js. The [frontend](../web/) uses native ES modules and needs no build step. The [evaluation runner](../lib/runner.cjs) runs promptfoo in a separate process.

```bash
npm test
```

The full test suite requires Python 3. To check rule grading for both demo versions without a paid model, run `node --test test/e2e.test.cjs`.

<details>
<summary>Screenshots, evaluation methods, architecture, and project documents (in Chinese)</summary>

- **Workbench** · [Overview](images/overview.png) · [Case design](images/workbench.png) · [Run settings](images/run.png) · [Reports](images/report.png)
- **Evaluation methods** · [Requirements](images/fig-prd.png) · [Branches](images/fig-flow.png) · [Cases](images/fig-cases.png) · [Checks](images/fig-checks.png) · [Judge calibration](images/fig-calib.png) · [Release gate](images/fig-gate.png) · [Failure analysis](images/fig-triage.png)
- **Implementation** · [Architecture](images/fig-arch.png) · [Run lifecycle](images/fig-run.png) · [Agent protocol](images/fig-protocol.png)
- **Project documents** · [Product and UI design (PDF)](../output/pdf/羽测-产品与界面改版方案.pdf) · [Editable source](feathereval.html)

</details>

FeatherEval builds on [zhiheng-agent-eval](https://github.com/chusimin/zhiheng-agent-eval) by chusimin and retains its [MIT license](../LICENSE).

Copyright (c) 2026 chusimin
