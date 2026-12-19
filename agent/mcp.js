import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js'
import { invoke, tools } from './tools.js'

export async function serveMcp(channel, req, res, body) {
  const server = new McpServer({ name: 'zhishangjian', version: '1.0.0' }, {
    instructions: '先 get_profile，再按岗位分别 create_resume 和 update_section，最后 check_layout。仅使用用户提供的事实。所有结果是待用户保存的网页草稿。',
  })
  for (const tool of tools) {
    server.registerTool(tool.name, { description: tool.description, inputSchema: tool.input },
      async (args) => {
        const { content } = await invoke(channel, tool, args)
        return { content }
      })
  }
  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined, enableJsonResponse: true,
  })
  res.once('close', () => server.close().catch(() => {}))
  await server.connect(transport)
  await transport.handleRequest(req, res, body)
}
