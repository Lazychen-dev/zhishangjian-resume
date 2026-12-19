import { z } from 'zod'

const id = z.string().min(1).max(64)
const title = z.string().trim().min(1).max(100)
const entry = z.strictObject({
  title: z.string().max(160).optional(),
  sub: z.string().max(160).optional(),
  from: z.string().max(160).optional(),
  to: z.string().max(160).optional(),
  text: z.string().max(20000).describe('经历要点逐行分隔，不带项目符号'),
  link: z.string().max(512).regex(/^https?:\/\//i).optional(),
})

export const tools = [
  {
    name: 'get_profile',
    description: '读取用户本次选中的经历与补充资料。招聘要求、模板示例不能当作个人事实。',
    input: z.strictObject({}),
  },
  {
    name: 'list_templates',
    description: '查看可用模板及其 ID。仅套用样式，不生成示例经历。',
    input: z.strictObject({}),
  },
  {
    name: 'create_resume',
    description: '每个岗位单独创建一份草稿并实时显示。复制来源内容，返回新 id。之后用 update_section 定制各模块。',
    input: z.strictObject({ title, role: title, template: id.optional() }),
  },
  {
    name: 'list_resumes',
    description: '列出本次连接的草稿及 id，继续修改时先查询。',
    input: z.strictObject({}),
  },
  {
    name: 'get_resume',
    description: '查看一份草稿的可见模块、条目与模块 id。',
    input: z.strictObject({ id }),
  },
  {
    name: 'update_section',
    description: '替换指定草稿的整个模块，保留所有需要的条目。传 sectionId 修改已有模块，否则按 kind 匹配或新增。items 为空隐藏该模块。position 为从 1 开始的排序位置。',
    input: z.strictObject({
      id,
      kind: z.enum(['edu','work','project','skills','intern','awards','summary','school','portfolio','papers','volunteer','certificates','languages','interests','custom']),
      sectionId: id.optional(),
      name: title.optional(),
      items: z.array(entry).max(40),
      position: z.number().int().min(1).max(40).optional(),
    }),
  },
  {
    name: 'check_layout',
    description: '获取实际 A4 页数与末页文字量，用于精简或调整排序。',
    input: z.strictObject({ id }),
  },
]

export async function invoke(channel, tool, input) {
  const data = await channel.call(tool.name, tool.input.parse(input))
  return { content: [{ type: 'text', text: JSON.stringify(data) }], details: {} }
}
