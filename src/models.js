/**
 * DSH 模型目录接入：把 `ctx.llm.listProviders()` / `listModels()` 公布的模型
 * 映射成插件面板可选的模型，并给出每个 provider 的转发落点。
 *
 * 只有原生支持 Anthropic Messages 协议的 provider 能直接接进 chat-demo 前端：
 * DeepSeek 官方路由用 DSH 账户令牌，opencode-go 这类网关用自己的 API Key。
 */

/** 可直接转发 Anthropic Messages 的 provider 路由。 */
export const PROVIDER_ROUTES = {
  'deepseek-official': { kind: 'deepseek' },
  'deepseek-account': { kind: 'deepseek' },
  'opencode-go': {
    kind: 'gateway',
    baseURL: 'https://opencode.ai/inference/go',
    apiKeyEnvs: ['OPENCODE_GO_API_KEY', 'OPENCODE_API_KEY'],
    sessionHeader: true,
  },
}

/** 插件里的模型标识：`provider/model`；没有斜杠时按 DeepSeek 官方默认路由处理。 */
export function modelRef(provider, id) {
  return `${provider}/${id}`
}

/** 拆出 provider 与模型 id；不带斜杠的值返回 undefined（沿用默认路由）。 */
export function parseModelRef(value) {
  if (typeof value !== 'string') return undefined
  const index = value.indexOf('/')
  if (index <= 0 || index === value.length - 1) return undefined
  return { provider: value.slice(0, index), id: value.slice(index + 1) }
}

/** 这个 provider 能否直接接进面板。 */
export function isServableProvider(provider) {
  return Object.hasOwn(PROVIDER_ROUTES, provider)
}

/**
 * 把各 provider 的目录合并成面板列表；不能直接转发的 provider 跳过。
 * @param {{provider: string, models: {id: string, name: string}[]}[]} catalogs
 */
export function mergeModelCatalog(catalogs) {
  const seen = new Set()
  const models = []
  for (const { provider, models: entries } of catalogs) {
    if (!isServableProvider(provider)) continue
    for (const entry of entries) {
      const ref = modelRef(provider, entry.id)
      if (seen.has(ref)) continue
      seen.add(ref)
      models.push({ ref, provider, id: entry.id, name: entry.name })
    }
  }
  return models
}

/** DeepSeek 官方端点专有的请求字段，网关不支持，转发前去掉。 */
const DEEPSEEK_ONLY_FIELDS = ['title', 'safety_check', 'output_config']

/** DeepSeek 官方服务端工具名；网关只接受客户端自定义工具。 */
const DEEPSEEK_SERVER_TOOLS = new Set(['deepseek_web_search', 'deepseek_read_url'])

/**
 * 网关模型只接受标准 Anthropic Messages 字段和客户端工具。
 * 去掉 DeepSeek 专有字段与服务端工具，避免 400（如 title: requires a native Anthropic Messages target）。
 * @param {Record<string, unknown>} body 已解析的请求体，就地修改并返回
 */
export function stripDeepseekExtensions(body) {
  for (const field of DEEPSEEK_ONLY_FIELDS) delete body[field]
  if (Array.isArray(body.messages)) {
    // latest_reminder 是 DeepSeek 专有的消息角色，网关只接受 user/assistant/system；
    // 内容并入下一条用户消息，保留时间与地点上下文。
    const kept = []
    let reminder = ''
    for (const message of body.messages) {
      if (message?.role === 'latest_reminder') {
        if (typeof message.content === 'string') reminder = reminder === '' ? message.content : `${reminder}\n${message.content}`
        continue
      }
      if (message?.role === 'user' && reminder !== '') {
        const content = message.content
        kept.push({
          ...message,
          content: typeof content === 'string'
            ? `${reminder}\n\n${content}`
            : [{ type: 'text', text: reminder }, ...(Array.isArray(content) ? content : [])],
        })
        reminder = ''
        continue
      }
      kept.push(message)
    }
    body.messages = kept
  }
  if (Array.isArray(body.tools)) {
    const tools = body.tools.filter(
      (tool) => tool !== null && typeof tool === 'object' && !DEEPSEEK_SERVER_TOOLS.has(tool.name) && tool.type === undefined
    )
    if (tools.length === 0) delete body.tools
    else body.tools = tools
  }
  return body
}

/** 从 DSH 凭据或进程环境解析网关密钥；找不到返回 undefined。 */
export async function resolveGatewayKey(ctx, route) {
  for (const ref of route.apiKeyEnvs ?? []) {
    try {
      const hit = await ctx.get('credentials')?.resolve(ref)
      if (typeof hit?.value === 'string' && hit.value.length > 0) return hit.value
    } catch {
      // 凭据服务不可读时继续尝试下一个来源
    }
    const ambient = process.env[ref]
    if (typeof ambient === 'string' && ambient.length > 0) return ambient
  }
  return undefined
}
