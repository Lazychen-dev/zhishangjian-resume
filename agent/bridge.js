import { randomUUID } from 'node:crypto'

// Tool execution lives in the requesting tab. The bridge keeps only pending replies.
// A separate per-connection secret lets the tab reply without giving MCP clients this right.
const connections = new Map()
const mcpClients = new Map()

function openChannel(res, external) {
  const secret = randomUUID()
  const token = external ? randomUUID() : undefined
  const pending = new Map()
  const controller = new AbortController()
  function send(message) {
    if (!controller.signal.aborted) res.write(JSON.stringify(message) + '\n')
  }
  function close() {
    connections.delete(secret)
    if (token) mcpClients.delete('Bearer ' + token)
    controller.abort()
    for (const reply of pending.values()) reply({ error: '工作台已断开' })
    clearInterval(heartbeat)
    res.end()
  }
  function call(name, args) {
    if (controller.signal.aborted || pending.size >= 12) throw Error('工作台不可用或繁忙')
    return new Promise((resolve, reject) => {
      const id = randomUUID()
      function finish({ error, data }) {
        clearTimeout(timer)
        pending.delete(id)
        if (error) reject(Error(error))
        else resolve(data)
      }
      const timer = setTimeout(() => finish({ error: '等待网页响应超时' }), 20000)
      pending.set(id, finish)
      send({ type: 'tool', id, name, args })
    })
  }
  const channel = { send, call, close, pending, signal: controller.signal }
  connections.set(secret, channel)
  if (token) mcpClients.set('Bearer ' + token, channel)
  const heartbeat = setInterval(() => send({ type: 'ping' }), 15000)
  res.once('close', () => { if (!controller.signal.aborted) close() })
  res.writeHead(200, { 'Content-Type': 'application/x-ndjson; charset=utf-8' })
  send({ type: 'connected', secret, token })
  return channel
}

async function readBody(req) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > 4_000_000) throw Error('请求过大')
    chunks.push(chunk)
  }
  return JSON.parse(Buffer.concat(chunks).toString())
}

export async function handleAgent(req, res, path, address) {
  res.setHeader('Cache-Control', 'no-store')
  const local = [address, address.replace('127.0.0.1', 'localhost')]
  const origin = 'http://' + req.headers.host
  const external = path === '/mcp'
  if (!local.includes(origin) || ((!external || req.headers.origin) && req.headers.origin !== origin))
    return res.writeHead(403).end()
  const mcp = external && mcpClients.get(req.headers.authorization)
  if (external && !mcp) return res.writeHead(401).end()
  if (req.method !== 'POST') return res.writeHead(405, { Allow: 'POST' }).end()
  if (req.headers['content-type']?.split(';')[0] !== 'application/json') return res.writeHead(415).end()
  const body = await readBody(req).catch(() => null)
  if (!body || typeof body !== 'object' || Array.isArray(body)) return res.writeHead(400).end()
  if (external) {
    const { serveMcp } = await import('./mcp.js')
    return serveMcp(mcp, req, res, body)
  }
  if (path === '/agent/reply' || path === '/agent/close') {
    const channel = connections.get(body.secret)
    if (!channel) return res.writeHead(410).end()
    if (path === '/agent/close') channel.close()
    else channel.pending.get(body.id)?.(body)
    return res.writeHead(204).end()
  }
  if (path === '/agent/mcp') {
    openChannel(res, true)
    return
  }
  if (path !== '/agent/ai') return res.writeHead(404).end()
  const channel = openChannel(res, false)
  try {
    const { runAssistant } = await import('./pi.js')
    await runAssistant(channel, body)
    channel.send({ type: 'done' })
  } catch (error) {
    // Never forward provider bodies or credential-bearing exceptions to the UI/logs.
    channel.send({ type: 'error', text: error.publicMessage || 'AI 调用失败，请检查模型配置、工具支持和 Node.js 版本。' })
  } finally {
    channel.close()
  }
}
