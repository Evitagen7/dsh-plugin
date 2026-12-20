# 插件能力说明 —— 这个插件能为你做什么

一句话：**它把「用 Codex 指挥 DSH worker 干活」的完整方法论，变成一个 DSH 可直接加载的技能**。装上之后，你（或你的 AI 助手）在任何 DSH 会话里都能查阅这套规范，照着它把实现、调试、文献整理、长任务等交给真正的 DSH agent 去执行。

> 说明：`dsh_*` 工具本身由 Codex 侧的 MCP 适配器提供；本插件不提供工具，而是提供**如何正确使用这些工具的成套方法**。真正的工具调用发生在 Codex 侧，不是在 DSH 会话里执行。

---

## 1. 任务派发与 worker 管理

装好后，你可以按方法来管理一整个 worker 的生命周期：

- **派发任务并等待结果** —— `dsh_run_worker`：把任务交给 worker，阻塞到完成，适合一次性拿到结果的场景。
- **后台派发** —— `dsh_spawn_worker`：拿到 job id 就先去做别的事，适合长任务并行。
- **查看任务状态** —— `dsh_worker_status`：一眼看到所有任务的状态、当前在执行哪个工具、token 用量、锁和失败类型。
- **取最终结果** —— `dsh_worker_result`：可等待，配合后台派发使用。
- **跟踪事件流** —— `dsh_worker_watch`：按 cursor 持续拉取工具调用、参数、助手文本，实时掌握进度。
- **读步骤日志** —— `dsh_worker_log`：读取单个任务的有界步骤 / 工具 / 文本日志。
- **追加指令** —— `dsh_worker_message`：给正在运行的 worker 补充要求，不用新开一轮。
- **续写会话** —— `dsh_worker_continue`：在同一会话里接着干，保留上下文。
- **取消任务** —— `dsh_worker_cancel`：中止并释放工作目录锁。
- **改会话配置** —— `dsh_worker_config`：读 / 改会话级档位、路由、策略。
- **探测路由** —— `dsh_worker_probe`：用极小请求测试某个 provider/model 是否可用。
- **视觉与生图** —— 通过桥接的 `describe_image` / `generate_image` 做视觉理解和图像生成。

## 2. 选对档位，不瞎猜

方法里明确了档位策略，让机械活和复杂活各走各的路：

- **`flash`**：边界清晰、机械的活 —— 改名、读配置、补一个测试、格式化。
- **`pro`**：多文件改动、调试、设计判断、需要推理的长链路。
- **拿不准先用 `flash`**；失败后再显式用 `pro` 重试（开了 `escalate_on_failure` 时 hub 会自动升一档）。

`flash` / `pro` 只是工作负载档位；实际模型由 `~/.config/dsh-adapter/config.json` 的 `flash_provider` / `flash_model` / `pro_provider` / `pro_model` 决定。推荐把两档显式 pin 到同一个 DSH 已配置的模型（例如 WorkBuddy 的 `workbuddy` / `deepseek-v4.1-flash`），设 `flash_auto=false`、`pro_auto=false`、`default_effort="high"`；派发时传 `effort: "high"`，并用返回 job 的 `provider` / `model` / `effort` 核对，避免误用本地 DeepSeek 账号/API。改配置后，长期驻留的 MCP 进程需重启 Codex/新开会话才更新默认值；旧会话显式传 `effort` 可立即覆盖。

## 3. 写出 worker 能看懂的自包含任务书

worker 看不到你和我之前的对话，所以方法里给了一套**自包含任务书模板**，保证一次说清：

- 用绝对路径列出文件 / 目录 / 日志；
- 写明目标、验收标准、哪些东西不许动、是否允许 commit / push（默认不允许）；
- 明确要求「最后贴出 diff 和关键命令输出」；
- 套用固定结构：

  ```
  目标：<一句话>
  文件：<绝对路径列表>
  约束：<不可触碰的路径 / 不允许的操作 / 时间或成本上限>
  验收：<可执行的验证步骤与期望输出>
  交付：<结果 + diff + 测试输出>
  ```

## 4. 正确地判断结果，不自己骗自己

- **先看 status** —— 只有 `done` / `failed` / `cancelled` 三种，只有 `done` 才把 `result` 当成果。
- **失败就查因** —— 读 `error` 和 `stopReason`，不编造成功，可改 pro 或修任务书重试。
- **长输出用流式** —— 大量输出 / 长任务用 `spawn` + `watch`（带 `after` cursor），再取 `result`。

## 5. 先续写、后新开，避免 worker 失忆

同一问题优先 `dsh_worker_continue`，保留上下文；不反复新开 worker 从头再来。

## 6. 全权环境下的安全护栏

方法把「本机已放开权限」的风险讲透，并给出自律规则：

- 派发前检查任务书里有没有越界操作（删除、覆盖、reset、push、发版、外网写入）；
- 动重要目录前先让 worker 输出 `git status` / 备份信息，留好回滚点；
- 不为「试试看」把危险命令写进任务书，不绕过失败提示；
- 视觉 / 生图的密钥不写进任务书。

## 7. 常见故障排查速查表

| 现象 | 怎么查 |
|---|---|
| hub 连不上 | DSH 桌面端是否运行；读配置里的 `hub_url` 确认端口；ping 接口是否 200 |
| Codex 里看不到 `dsh_*` 工具 | 重启 Codex；`codex mcp list` 看适配器是否 enabled；配置块是否存在 |
| 任务一直 running 不推进 | 看当前工具和最后事件时间；超过 stall 判失败；必要时取消 |
| 推理强度不支持 | 跑 `npm run caps:sync`，或用模型实际支持的 effort |
| 误用了本地 DeepSeek 或推理等级不对 | 检查 `config.json` 的 tier 路由是否为期望的 WorkBuddy 绑定、`*_auto` 是否为 `false`、`default_effort` 是否为 `high`；核对 hub `providers.bindings` 与 job 的 `provider/model/effort` |
| 同一工作区第二个任务被拒 | 看 holder job id；等它结束，或只读任务允许并发 |
| 任务正常结束但工具没调用 | provider 绑定错或模型不支持 tool calling；用 probe 验证路由 |

## 8. 明确列出「不该做的事」

- hub 不可达时不用「独立运行」假装成功；
- 不把 Codex 的 MCP 配置改成别的 server；
- 不让 worker 去改适配器包或技能文件（除非任务本身就是升级适配器）；
- 不用 `run_worker` 干只该在 Codex 侧做的低层操作；
- 不读结果就宣称「已完成」——以 `result` 字段为准。

---

## 附带价值

- **路径无关**：技能通过 `import.meta.url` 从插件自身目录加载 `SKILL.md`，换机器、换工作目录都能找到，不依赖 `process.cwd()`。
- **隐私已清理**：原文中的用户名、具体端口、工作目录等已替换为通用占位符。
- **可分发**：整套方法以标准 DSH 插件形式打包，装上即用，便于在团队 / 多台机器间复用同一套派发规范。
