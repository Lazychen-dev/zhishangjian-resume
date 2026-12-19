import { blankItem, makeSection, newKey, parseDoc } from '../model.js'
import { renderSheets } from '../paper.js'
import { checkExampleCopy, prepareTemplate, templateList } from './resumeTemplates.js'

// Only editable experience fields cross the connection. Identity and images stay in this tab.
function profile(doc) {
  return {
    role: doc.person.role,
    sections: doc.sections.filter(s => !s.hidden).map(({ id, kind, name, items }) => ({
      id, kind, name, items: items.filter(item => Object.values(item).some(Boolean)),
    })),
  }
}

function bodyText(doc) {
  return doc.sections.filter(s => !s.hidden && s.kind !== 'edu')
    .flatMap(s => s.items.map(i => i.text.trim())).filter(Boolean).sort().join('\n')
}

function measure(draft, source, accessible) {
  const doc = draft.doc
  const body = bodyText(doc)
  const issues = []
  const originalBody = Boolean(body && body === bodyText(source))
  if (!body) issues.push('缺少经历或技能正文，请补充本人资料。')
  else if (originalBody) issues.push('正文与原稿相同，请按目标岗位改写。')
  const duplicates = accessible.filter(d => d !== draft && d.doc.person.role !== doc.person.role &&
    body && body === bodyText(d.doc))
  if (duplicates.length) issues.push('正文与其他草稿相同，请针对不同岗位选材：' + duplicates.map(d => d.doc.title).join('、'))
  for (const section of doc.sections.filter(s => !s.hidden)) {
    if (section.items.some(i => i.text.split('\n').some(line => line.length > 120)))
      issues.push(section.name + '有超过 120 字的单行，建议按具体贡献拆分。')
    if (['work','intern','project'].includes(section.kind) && section.items.some(i => i.text && !i.title))
      issues.push(section.name + '缺少条目标题。请从本人材料提取公司或项目名，按实际经历拆成多个 items。')
  }
  const root = document.createElement('div')
  root.className = 'measurement'
  document.body.append(root)
  try {
    const pages = renderSheets(doc, root)
    const lastPageCharacters = root.lastElementChild?.textContent.trim().length || 0
    if (pages > 1 && lastPageCharacters < 120) issues.push('末页内容较少，请优先合并重复表述。')
    return { pages, lastPageCharacters, issues, hasBody: Boolean(body), originalBody, duplicateBody: Boolean(duplicates.length) }
  } finally {
    root.remove()
  }
}

function replaceSection(doc, args) {
  const next = parseDoc(doc)
  let section = next.sections.find(s => args.sectionId ? s.id === args.sectionId : s.kind === args.kind)
  if (args.sectionId && section?.kind !== args.kind) throw Error('模块编号与类型不匹配，请先获取草稿。')
  if (!section) {
    section = makeSection(args.kind, newKey())
    next.sections.push(section)
  }
  if (args.name) section.name = args.name
  section.hidden = !args.items.length
  if (args.items.length) section.items = args.items.map(item => ({ ...blankItem(), ...item }))
  if (args.position) {
    next.sections.splice(next.sections.indexOf(section), 1)
    next.sections.splice(args.position - 1, 0, section)
  }
  return parseDoc(next)
}

export function draftTool(drafts, group, source, notes, name, args) {
  const accessible = drafts.filter(d => d.group === group)
  if (name === 'get_profile') return { ...profile(source), notes }
  if (name === 'list_templates') return templateList(args?.ids)
  if (name === 'list_resumes') return accessible.map(({ id, doc }) => ({ id, title: doc.title, role: doc.person.role }))
  if (name === 'create_resume') {
    if (drafts.length >= 12) throw Error('已达 12 份临时草稿，请先保存并移除部分草稿。')
    const doc = parseDoc(source)
    doc.title = args.title
    doc.person.role = args.role
    const reference = prepareTemplate(doc, args)
    const id = crypto.randomUUID()
    drafts.push({ id, group, doc: parseDoc(doc), savedId: '', pages: 0, reference })
    return { id, title: doc.title, sections: doc.sections.map(({ id, kind }) => ({ id, kind })), reference }
  }
  const draft = accessible.find(d => d.id === args.id)
  if (!draft) throw Error('本次连接没有这份草稿，请先调用 list_resumes。')
  if (name === 'get_resume') return { title: draft.doc.title, ...profile(draft.doc), reference: draft.reference }
  if (name === 'check_layout') return measure(draft, source, accessible)
  if (name === 'update_section') {
    checkExampleCopy(args.items, source, notes)
    draft.doc = replaceSection(draft.doc, args)
    draft.savedId = ''
    draft.review = []
    return { id: draft.id, updated: args.kind }
  }
  throw Error('未知工具')
}
