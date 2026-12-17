# dsh-plugin — Codex 指导 DSH 方法插件

把「在 Codex 里通过 dsh-adapter 驱动 DSH worker」的方法打包成一个 DSH 插件。
插件安装后，会把方法文档注册为 DSH 会话可见的技能（`dsh-adapter`），便于在 DSH 侧查阅与复用这套派发规范。

## 这个插件能做什么

完整能力说明见 [FEATURES.md](FEATURES.md)：任务派发与 worker 全生命周期管理（11 个工具）、flash/pro 档位策略、自包含任务书模板、结果判定、续写优先、全权环境安全护栏、故障排查速查表，以及明确列出「不该做的事」。

一句话：它把「用 Codex 指挥 DSH worker 干活」的完整方法论打包成一个 DSH 技能，装上后任何 DSH 会话都能查阅这套规范；`dsh_*` 工具本身由 Codex 侧的 MCP 适配器提供。

## 内容

- `skills/dsh-adapter/SKILL.md`：方法原文 — 前置条件、11 个工具速查、派发方法、权限与安全、排障、不要做、实测记录。
- `index.js`：加载时通过 `ctx.skills.register()` 把方法注册为运行时技能；路径基于 `import.meta.url`，不依赖当前工作目录。
- `cordis.patch.yml`：宿主插件声明；`locale/`：插件名称与描述（中英文）；`docs/DETAIL.md`：插件详情页；`FEATURES.md`：能力说明。

## 安装

在 DSH 中：**Plugins** → **Add plugin** → 选择本仓库目录（含 `package.json` 与 `cordis.patch.yml`）。
需要 DSH `0.3.0-rc.3` 或更新版本。也可以使用 CLI / API 的 `install_bundle` 传入本地目录安装。

> 本插件只负责「方法内容」的封装与分发。真正的 `dsh_*` 工具由 Codex 侧的
> `@zoraxylia/dsh-codex-adapter`（作者 zx-yk，MIT，https://github.com/zx-yk/dsh-codex-adapter）
> MCP 服务提供，需要在 `~/.codex/config.toml` 中单独配置；本仓库不包含也不复制该适配器的源码。

## 使用

安装后，DSH 会话可通过技能目录看到 `dsh-adapter`。在 Codex 侧让 Codex 阅读该技能即可获得完整的派发规范；
技能里的 `dsh_*` 工具调用发生在 Codex 侧，不是在 DSH 会话内执行。

## 注意事项

方法原文中的路径、端口、工作目录等敏感信息已用通用占位符替换（如 `~/.codex/...`、`<端口>`、`<你的工作目录绝对路径>`）。
其中的 `approval_policy = "never"`、`sandbox_mode = "danger-full-access"` 属于全权配置示例：在其他机器使用前，
请按原文的「前置条件」一节把路径、地址和权限策略替换成自己的实际配置；不要照抄全权配置。

## 许可

MIT — 见 [LICENSE](LICENSE)。第三方适配器的归属见上方说明及其上游仓库。
