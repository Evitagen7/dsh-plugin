# Codex 指导 DSH 方法插件

这个插件把作者在 Codex 中驱动 DeepSeek Harness（DSH）worker 的方法整理成一个可安装的 DSH 插件。

## 它做什么

- 安装时注册一个名为 `dsh-adapter` 的运行时技能，内容是完整的方法文档：
  - 前置条件与 hub 连通性检查；
  - `dsh_run_worker`、`dsh_spawn_worker`、`dsh_worker_watch` 等 11 个工具的用途速查；
  - 新任务 vs 续写的选择、flash/pro 档位策略、自包含任务书模板、结果判定；
  - 全权环境下的安全约束与常见故障排查；
  - 2026-12-17 的真实派发链路实测记录。
- 技能通过插件自身目录中的 `skills/dsh-adapter/SKILL.md` 加载，路径来自 `import.meta.url`，换机器、换工作目录都能找到。

## 它不做什么

- 不提供 `dsh_*` 工具本身。这些工具来自 Codex 侧安装的 `@zoraxylia/dsh-codex-adapter` MCP 服务
  （作者 zx-yk，MIT，https://github.com/zx-yk/dsh-codex-adapter）；本插件不复制其源码。
- 不改动 Codex 配置、DSH 配置或任何用户文件；加载技能不代表授权任何文件变更。
- 不替用户放宽审批或沙箱策略。方法原文中的全权配置属于作者本机环境，其他用户应自行评估。

## 安装与验证

1. DSH → Plugins → Add plugin → 选择本目录。
2. 新建或打开一个 DSH 会话，在技能列表中确认出现 `dsh-adapter`。
3. 在 Codex 侧按 README 配置适配器后，即可按技能中的派发方法把任务交给 DSH worker。

需要 DSH `0.3.0-rc.3` 或更新版本。许可证：MIT。
