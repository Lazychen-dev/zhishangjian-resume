import { fileURLToPath } from 'node:url'
import {
  createAgentSession, DefaultResourceLoader, ModelRuntime, SessionManager, SettingsManager,
} from '@earendil-works/pi-coding-agent'
import { z } from 'zod'
import { invoke, tools } from './tools.js'

const cwd = fileURLToPath(new URL('./', import.meta.url))
const provider = 'resume-chat'

function fail(publicMessage) {
  throw Object.assign(Error(publicMessage), { publicMessage })
}

function resumeExtension(channel) {
  return (pi) => {
    // Pi puts the absolute cwd and SKILL.md location in prompts. Neither belongs at the gateway.
    pi.on('before_provider_request', ({ payload }) => {
      for (const message of payload.messages) {
        if (message.role !== 'system' && message.role !== 'user') continue
        if (Array.isArray(message.content) && message.content.every(part => part.type === 'text'))
          message.content = message.content.map(part => part.text).join('\n')
        if (typeof message.content !== 'string') continue
        if (message.role === 'system') message.content = message.content.replace(/<cwd>[\s\S]*?<\/cwd>/g, '')
        else message.content = message.content.replace(
          /^<skill name="resume-tailor" location=".*?">\nReferences are relative to .*?\n/,
          '<skill name="resume-tailor">\n',
        )
      }
      return payload
    })
    for (const tool of tools) {
      const { $schema, ...parameters } = z.toJSONSchema(tool.input, { target: 'draft-7' })
      pi.registerTool({
        name: tool.name, label: tool.name, description: tool.description, parameters,
        execute: (_id, args) => invoke(channel, tool, args),
      })
    }
  }
}

async function createRuntime(baseUrl, key, model) {
  const runtime = await ModelRuntime.create({
    credentials: { list: async () => [], read: async () => undefined },
    modelsPath: null, allowModelNetwork: false, refreshOnCreate: false,
  })
  runtime.registerProvider(provider, {
    baseUrl, api: 'openai-completions',
    models: [{
      id: model, name: model, reasoning: false, input: ['text'],
      contextWindow: 64000, maxTokens: 8192,
      cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
      compat: {
        supportsStore: false, supportsDeveloperRole: false, supportsReasoningEffort: false,
        supportsUsageInStreaming: false, supportsStrictMode: false, maxTokensField: 'max_tokens',
      },
    }],
  })
  await runtime.setRuntimeApiKey(provider, key)
  return runtime
}

export async function runAssistant(channel, { baseUrl, key, model, prompt }) {
  if (![baseUrl, key, model, prompt].every(x => typeof x === 'string' && x.trim())
      || model.length > 200 || key.length > 4096 || prompt.length > 24000)
    fail('请填写 Base URL、API Key、模型 ID 和生成要求。')
  const url = URL.parse(baseUrl)
  if (!url || !['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.search || url.hash)
    fail('请填写完整的 OpenAI 兼容 Base URL，例如 https://api.openai.com/v1。')
  const endpoint = url.href.replace(/\/+$/, '').replace(/\/chat\/completions$/, '')
  const settingsManager = SettingsManager.inMemory({
    compaction: { enabled: false }, retry: { enabled: false },
  })
  const resourceLoader = new DefaultResourceLoader({
    cwd, agentDir: cwd, settingsManager,
    noExtensions: true, noSkills: true, noContextFiles: true, noPromptTemplates: true, noThemes: true,
    additionalSkillPaths: [cwd + 'skills/resume-tailor'],
    extensionFactories: [resumeExtension(channel)],
    systemPrompt: '你是纸上见的简历顾问。通过专用工具直接制作网页草稿，遵循随请求提供的简历技能。只使用本人提供的事实。',
    appendSystemPrompt: [],
  })
  await resourceLoader.reload()
  if (!resourceLoader.getSkills().skills.some(skill => skill.name === 'resume-tailor'))
    fail('简历技能加载失败。')
  const modelRuntime = await createRuntime(endpoint, key, model)
  const { session } = await createAgentSession({
    cwd, agentDir: cwd, settingsManager, resourceLoader, modelRuntime,
    model: modelRuntime.getModel(provider, model), thinkingLevel: 'off',
    tools: tools.map(tool => tool.name), sessionManager: SessionManager.inMemory(cwd),
  })
  const stop = () => { void session.abort() }
  const timer = setTimeout(stop, 300000)
  channel.signal.addEventListener('abort', stop, { once: true })
  try {
    channel.signal.throwIfAborted()
    let turns = 0
    session.subscribe(event => {
      if (event.type === 'turn_start' && ++turns > 32) stop()
      if (event.type === 'message_update' && event.assistantMessageEvent.type === 'text_delta')
        channel.send({ type: 'text', text: event.assistantMessageEvent.delta })
    })
    await session.prompt('/skill:resume-tailor ' + prompt)
    const last = session.messages.at(-1)
    if (last?.stopReason === 'error') {
      if (/401|403/.test(last.errorMessage)) fail('模型认证失败，请检查 API Key 和访问权限。')
      if (/429/.test(last.errorMessage)) fail('模型额度不足或请求过于频繁，请稍后重试。')
      fail('模型请求失败，请检查 Base URL、模型 ID 和流式工具调用支持。')
    }
    if (last?.stopReason === 'aborted' || turns > 32) fail('任务达到时间或轮次上限，可继续修改已有草稿。')
    if (last?.stopReason === 'length') fail('模型输出达到长度上限，请分步生成。')
  } finally {
    clearTimeout(timer)
    channel.signal.removeEventListener('abort', stop)
    session.dispose()
  }
}
