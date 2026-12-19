import { draftTool } from './agentDrafts.js'

export function directionPrompt(role, request) {
  return [
    '本轮只制作一份简历。目标岗位为「' + role + '」。',
    '先调用 get_profile 读取完整的本人资料，无需用户重新提供。原求职意向仅供参考。',
    '参考岗位模板，用 create_resume 创建这一个方向的草稿。若已存在，沿用返回的 id。',
    '根据岗位重新选材并用 update_section 写入工作或项目经历，按需调整技能和排序，完成后检查排版。',
    '仅根据真实经历写作，缺少关键证据时说明缺口。',
    request.trim() && '本次附加要求或招聘信息：' + request.trim(),
  ].filter(Boolean).join('\n')
}

// Give each Pi session one writable draft. Compare against sibling drafts only during review.
export function directionTask(job, drafts, group, source, notes) {
  let read = false
  const current = () => drafts.find(d => d.id === job.id && d.group === group)
  function call(name, args) {
    const draft = current()
    if (name === 'get_profile') read = true
    if (name === 'list_resumes') return draft ? [{ id: draft.id, title: draft.doc.title, role: job.role }] : []
    if (name === 'create_resume') {
      if (!read) throw Error('请先调用 get_profile 读取本人的完整资料。')
      if (draft) return { id: draft.id, title: draft.doc.title, reference: draft.reference, existing: true }
      const result = draftTool(drafts, group, source, notes, name, {
        ...args, role: job.role, title: job.role + '简历',
      })
      job.id = result.id
      return result
    }
    if (['get_resume', 'update_section', 'check_layout'].includes(name) && (!draft || args.id !== draft.id))
      throw Error('本轮只能编辑当前方向的草稿。')
    if (name === 'update_section' && !read) throw Error('请先调用 get_profile 读取本人资料。')
    return draftTool(drafts, group, source, notes, name, args)
  }
  function verify() {
    const draft = current()
    if (!draft) throw Error('模型没有创建该方向的草稿。')
    if (!read) throw Error('模型未读取个人资料。')
    const report = call('check_layout', { id: draft.id })
    draft.review = report.issues
    if (report.originalBody || report.duplicateBody || !report.hasBody)
      throw Error(report.issues[0])
  }
  return { call, verify }
}
