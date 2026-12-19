import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js'
import { invoke, tools } from './tools.js'

export async function serveMcp(channel, req, res, body) {
  const server = new McpServer({ name: 'zhishangjian', version: '1.0.0' }, {
    instructions: '先 get_profile，按岗位与阶段用 list_templates 选模板，传 ids 对照示例写法。为各岗位分别 create_resume，根据本人材料用 update_section 重写完整模块，按经历拆分 items。逐份 check_layout 并处理 issues。示例是虚构的，严禁套用其中的数字、技术或业绩。草稿由用户在网页保存。',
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
