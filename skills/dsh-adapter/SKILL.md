---
name: dsh-adapter
description: Drive DeepSeek Harness (DSH) workers from Codex through the dsh-adapter MCP tools. Use when the user asks Codex to hand off implementation, debugging, literature/experiment work, or long-running tasks to DSH workers, to continue a worker conversation, or to inspect worker status/results.
---

# DSH Adapter — 在 Codex 里驱动 DSH Worker

Codex 保留自己的计划/模型；具体执行交给正在运行的 DSH 实例里的真实 agent。
worker 是 DSH Web UI 里可见的会话，拥有 DSH 的工具与工作区权限（本机已配置为完全权限）。

## 前置条件（不满足就明确报错，不要静默降级）

- DSH 桌面端正在运行（hub 必须可达）。实际地址以 `C:\Users\15114\.config\dsh-adapter\config.json` 的 `hub_url` 为准（本机当前 `http://127.0.0.1:3863`，端口可能随重启变化）。ping：`GET /_dsh/dsh-adapter/ping`（带 `x-dsh-adapter-token` 头，token 在 `C:\Users\15114\.config\dsh-adapter\hub-token`）。
- Codex 全局配置 `~/.codex/config.toml` 里有 `[mcp_servers.dsh-adapter]`（本机已写入，需要时重启 Codex 桌面端加载）。
- 调用超时：长任务传 `timeout_seconds`（上限 7200）并把 MCP/工具调用自身的超时留足余量。
- 同一 `cwd` 同时只能有一个写入 worker。冲突时 hub 会拒绝并给出持有者 job id；只读任务才可设 `allow_concurrent_cwd: true`。

## 工具速查（名称固定，最大 11 个）

| 工具 | 用途 |
|---|---|
| `dsh_run_worker` | 派发任务并阻塞到完成（最常用） |
| `dsh_spawn_worker` | 后台派发，拿到 job id 后继续做别的 |
| `dsh_worker_status` | 当前任务列表：状态、当前工具、token、锁、失败类型 |
| `dsh_worker_result` | 取最终结果，可等待 |
| `dsh_worker_watch` | 按 cursor 持续拉取事件流（工具调用、参数、助手文本） |
| `dsh_worker_log` | 读取单个任务的有界步骤/工具/文本日志 |
| `dsh_worker_message` | 给运行中的 worker 追加指令，不新开一轮派发 |
| `dsh_worker_continue` | 在同一个会话里继续已结束的 worker |
| `dsh_worker_cancel` | 取消任务并释放锁 |
| `dsh_worker_config` | 读/改会话级档位、路由、策略 |
| `dsh_worker_probe` | 用极小请求测试某个 provider/model |
| `describe_image` / `generate_image` | 通过桥接做视觉与生图（本包外挂工具） |

## 派发方法

1. 先判断新任务还是续写：同一问题优先 `dsh_worker_continue`（保留上下文），别反复新开 worker 失忆重来。
2. 选择档位（不要乱猜，看返回的 `provider/model`）：
   - `flash`：机械、边界清晰的活（改名、读配置、补一个测试、格式）。
   - `pro`：多文件改动、调试、设计判断、需要推理的长链路。
   - 不确定先 flash；但失败后可显式用 pro 重试（配置 `escalate_on_failure` 打开时 hub 会自动升档一次）。
3. 任务书必须自包含（worker 没有 Codex 的对话上下文）：
   - 绝对路径（文件/目录/日志）；目标与验收标准；哪些东西不许动；是否允许 commit/push（默认不允许）。
   - 明确要求“最后贴出 diff 和关键命令输出”。
   - 结构化模板：
     ```
     目标：<一句话>
     文件：<绝对路径列表>
     约束：<不可触碰的路径 / 不允许的操作 / 时间或成本上限>
     验收：<可执行的验证步骤与期望输出>
     交付：<结果 + diff + 测试输出>
     ```
4. 派发参数示例：
   ```
   dsh_run_worker(task, tier: "pro", cwd: "E:\\...", timeout_seconds: 1800, allow_concurrent_cwd: false)
   ```
   - 需要 `effort` 时才传（`off` / `high` / `max`）。
   - 用 `worker` 参数调用外部 CLI（agy/grok）必须用户明确要求；默认走 DSH tier。
5. 结果处理：
   - `status` 只能是 `done` / `failed` / `cancelled`；只有 `done` 才把 `result` 当作有效成果。
   - 若 `failed`，读取 `error` 与 `stopReason`，不要自己编造成功；可改用 pro 或修正任务书。
   - 大量输出/长任务用 `dsh_spawn_worker` + `dsh_worker_watch`（带 `after` cursor），再取 `dsh_worker_result`。

## 权限与安全（本机已放开，Codex 要自己自律）

- 本机 `C:\Users\15114\.codex\config.toml` 已设：
   - `approval_policy = "never"`：Codex 不再弹审批（动作必须自己审慎）；
   - `sandbox_mode = "danger-full-access"`：Codex 自身命令无沙箱限制；
   - `[mcp_servers.dsh-adapter] default_tools_approval_mode = "approve"`：MCP 工具自动放行。
- DSH worker 由 hub 以 `approval policy: never` + `sandbox danger-full-access` 运行，等于全权在本机执行。worker preset 统一为 `standard`（`preset_flash`、`preset_pro` 均已设为 `standard`；不要用 `minimal`：本机 PowerShell 5.1 下 persistent-shell PTY 启动即退出，报 `Error: PTY shell exited during startup`）。因此：
   - 派发前检查任务书里有没有越界操作（删除、覆盖、reset、push、发版、外网写入）。
   - 重要目录改动前先让 worker 输出 `git status`/备份信息，保留回滚点。
   - 不要为了“试试看”把危险命令写进任务书；不要绕过失败提示。
- 视觉/生图走 `vision_provider: codex` / `imagegen_provider: codex`，密钥不写进任务书。

## 排障

| 现象 | 检查 |
|---|---|
| “hub not reachable” | DSH 桌面端是否运行；读 `C:\Users\15114\.config\dsh-adapter\config.json` 的 `hub_url` 确认端口；`GET /_dsh/dsh-adapter/ping` 是否 200 |
| Codex 里看不到 `dsh_*` 工具 | 重启 Codex 客户端；`codex mcp list` 里 dsh-adapter 是否 enabled；配置块是否存在 |
| 任务一直 running 不推进 | `dsh_worker_status` 看当前工具与最后事件时间；超过 stall 秒数会被判失败；必要时 `dsh_worker_cancel` |
| 推理强度不支持 | 跑 `npm run caps:sync` 或让 hub 用模型实际支持的 effort（flash 常见 `off/high/max`） |
| 同一工作区第二个任务被拒 | 看返回的 holder job id；等它结束或只读任务加 `allow_concurrent_cwd` |
| 任务正常结束但工具没调用 | provider 绑定错误或模型不支持 tool calling；用 `dsh_worker_probe` 对路由做小请求验证 |

## 不要做

- 不要在 hub 不可达时改用“独立运行”假装成功（配置 `mode: hub` 是默认；不要私下切换）。
- 不要把 Codex 自己的 `dsh_*` MCP 配置改成别的 server；不要手动编辑 `lib/server.mjs`。
- 不要让 worker 去修改 `@zoraxylia/dsh-codex-adapter` 包或 `.codex/skills/dsh-adapter/SKILL.md` 除非任务明确就是升级适配器。
- 不要用 `dsh_run_worker` 跑只应在 Codex 侧做的低层操作（例如仅回答“你好”）。
- 不要在没读结果的情况下宣称“已完成”；以 `result` 字段的文本为准。

## 本机现状（2026-12-17）

- 适配器版本 0.2.14，宿主为 DSH 桌面端 hub；`hub_url` 以 config.json 为准（当前 `http://127.0.0.1:3863`）。
- hub 认证补丁：`requestRejectionFor` 对 MCP 通道（Node 无浏览器标记）放行 loopback+token；ping 200。
- 已安装：`~/.codex/agents/ds-flash.toml`、`ds-pro.toml`；`~/.codex/prompts/dsh-*.md`；`[mcp_servers.dsh-adapter]`。
- 实测派发链路（2026-12-17）：hub → DSH worker（flash，`deepseek-flash`，preset `standard`）→ `cua_run_code` 写文件成功；`pwsh` 工具执行 `Write-Output "SHELL_PROBE_OK"; $PWD.Path` 返回 `SHELL_PROBE_OK` 与 `E:\fuxian\traffic_prediction`，`status: done`。
