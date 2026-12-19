import { blankItem, makeSection, newKey, parseDoc, templates } from '../model.js'
import { renderSheets } from '../paper.js'

// Only editable experience fields cross the connection. Identity and images stay in this tab.
function profile(doc) {
  return {
    role: doc.person.role,
    sections: doc.sections.filter(s => !s.hidden).map(({ id, kind, name, items }) => ({
      id, kind, name, items: items.filter(item => Object.values(item).some(Boolean)),
    })),
  }
}

function measure(doc) {
  const root = document.createElement('div')
  root.className = 'measurement'
  document.body.append(root)
  try {
    const pages = renderSheets(doc, root)
    return { pages, lastPageCharacters: root.lastElementChild?.textContent.trim().length || 0 }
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
  if (name === 'list_templates') return templates.map(([id, name]) => ({ id, name }))
  if (name === 'list_resumes') return accessible.map(({ id, doc }) => ({ id, title: doc.title, role: doc.person.role }))
  if (name === 'create_resume') {
    if (drafts.length >= 12) throw Error('已达 12 份临时草稿，请先保存并移除部分草稿。')
    const doc = parseDoc(source)
    doc.title = args.title
    doc.person.role = args.role
    if (args.template) {
      const template = templates.find(t => t[0] === args.template)
      if (!template) throw Error('请用 list_templates 选择有效模板')
      doc.style.template = template[0]
      doc.style.color = template[2]
    }
    const id = crypto.randomUUID()
    drafts.push({ id, group, doc: parseDoc(doc), savedId: '', pages: 0 })
    return { id, title: doc.title, sections: doc.sections.map(({ id, kind }) => ({ id, kind })) }
  }
  const draft = accessible.find(d => d.id === args.id)
  if (!draft) throw Error('本次连接没有这份草稿，请先调用 list_resumes。')
  if (name === 'get_resume') return { title: draft.doc.title, ...profile(draft.doc) }
  if (name === 'check_layout') return measure(draft.doc)
  if (name === 'update_section') {
    draft.doc = replaceSection(draft.doc, args)
    draft.savedId = ''
    return { id: draft.id, updated: args.kind }
  }
  throw Error('未知工具')
}
