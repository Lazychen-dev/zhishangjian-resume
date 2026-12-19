function post(path, body, signal) {
  return fetch('/agent/' + path, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body), signal,
  })
}

// One streamed POST owns the channel. Each complete tool call gets one correlated reply.
export async function connect(kind, config, signal, receive) {
  const res = await post(kind, config, signal)
  if (res.status === 404) throw Error('当前服务尚未加载工作台，请重启纸上见本机服务。')
  if (!res.ok || !res.body) throw Error('连接失败，请重新启动本机服务。')
  let buffer = '', secret, done = false
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader()
  try {
    while (true) {
      const part = await reader.read()
      if (part.done) break
      buffer += part.value
      const lines = buffer.split('\n')
      buffer = lines.pop()
      for (const line of lines) {
        signal.throwIfAborted()
        const message = JSON.parse(line)
        if (message.type === 'ping') continue
        if (message.type === 'connected') secret = message.secret
        if (message.type === 'done' || message.type === 'error') done = true
        if (message.type !== 'tool') {
          receive(message)
          continue
        }
        const reply = { secret, id: message.id }
        try {
          reply.data = receive(message)
        } catch (error) {
          reply.error = error.message
        }
        const ack = await post('reply', reply, signal)
        if (!ack.ok) throw Error('工作台连接已过期。')
      }
    }
    if (!done) throw Error('本机服务已断开，请重新连接。')
  } finally {
    if (secret && !done) post('close', { secret }).catch(() => {})
    reader.cancel().catch(() => {})
  }
}
