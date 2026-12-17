import { readFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const PROVIDER = 'codex-dsh-guide'

export const inject = ['skills']

/** Minimal single-line YAML frontmatter reader; the bundled skill uses only `key: value`. */
function parseFrontmatter(raw) {
  const lines = raw.replace(/\r\n/g, '\n').split('\n')
  if (lines[0] !== '---') return { data: {}, body: raw }
  const end = lines.indexOf('---', 1)
  if (end < 0) return { data: {}, body: raw }
  const data = {}
  for (const line of lines.slice(1, end)) {
    const colon = line.indexOf(':')
    if (colon <= 0) continue
    const key = line.slice(0, colon).trim()
    let value = line.slice(colon + 1).trim()
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1)
    }
    data[key] = value
  }
  return { data, body: lines.slice(end + 1).join('\n') }
}

export function apply(ctx) {
  const skillPath = fileURLToPath(new URL('./skills/dsh-adapter/SKILL.md', import.meta.url))
  const raw = readFileSync(skillPath, 'utf8')
  const { data, body } = parseFrontmatter(raw)
  const dispose = ctx.skills.register({
    name: data.name || 'dsh-adapter',
    description: data.description || 'Drive DSH workers from Codex through the dsh-adapter MCP tools',
    whenToUse: '在 Codex 中通过 dsh-adapter 把实现、调试、文献或长任务派发给 DSH worker 时使用；本文是方法参考，dsh_* 工具由 Codex 侧 MCP 提供，不是 DSH 会话内工具。',
    content: body.trim(),
    source: 'runtime',
    provider: PROVIDER,
    resourceBase: { kind: 'directory', path: dirname(skillPath) },
  })
  ctx.effect(() => () => dispose())
}
