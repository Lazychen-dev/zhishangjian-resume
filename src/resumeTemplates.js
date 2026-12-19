import { catalog, roleExample } from '../model.js'

// Rank only against the target role. Skills on the original CV may belong to a different job.
const specialties = [
  [/测开|测试|^qa|sdet/i, ['jade', 'glacier']],
  [/ai应用|大模型应用|智能体|agent|llm应用/i, ['iris', 'plain']],
  [/golang|go后端|go开发/i, ['track']],
  [/python/i, ['pure']],
  [/全栈/, ['indigo']],
  [/java(?!script)|后端开发|后端工程师/i, ['folio', 'formal']],
  [/前端|javascript|typescript/i, ['classic', 'sprout']],
  [/算法|大模型训练/, ['line']],
]

const compact = text => text.toLowerCase().replace(/\s+/g, '')
const structure = sample => sample.sections.map(s => s.kind)

export function selectReference({ role, stage }) {
  const target = compact(role)
  const hiring = stage || ['实习', '校招', '社招'].find(label => target.includes(label))
  const exact = catalog.filter(t => target.includes(compact(t.role)))
    .sort((a, b) => b.role.length - a.role.length)[0]
  const family = specialties.find(([, ids]) => ids.includes(exact?.key))
    || (!exact && specialties.find(([pattern]) => pattern.test(target)))
  if (!family) return exact
  const candidates = family[1].map(id => catalog.find(t => t.key === id))
  return candidates.find(t => t.stage === hiring) || exact || candidates[0]
}

function byId(id) {
  const template = catalog.find(t => t.key === id)
  if (!template) throw Error('请用 list_templates 选择有效模板')
  return template
}

export function templateList(ids) {
  if (ids?.length) return ids.map(id => writingGuide(byId(id)))
  return catalog.map(t => ({
    id: t.key, name: t.layout, role: t.role, stage: t.stage, focus: t.description,
  }))
}

// Use the very same entries as the gallery. No example names, employers, titles, dates or contacts.
export function writingGuide(template) {
  if (!template) return null
  const sample = roleExample(template.key)
  const lines = kind => sample.sections.find(s => s.kind === kind)?.items[0].text.split('\n')
  return {
    id: template.key, role: template.role, stage: template.stage,
    focus: template.description, sectionOrder: structure(sample),
    fictionalExamples: {
      instruction: '只参考行文方法与篇幅。示例中的业务、数字、技术均非用户事实，必须从本人材料重新取证。',
      skills: lines('skills').slice(1),
      experience: lines('work') || lines('intern'),
      project: lines('project'),
    },
  }
}

// Keep every original section, including custom ones. A job and an internship share a slot,
// but their labels and dates are never converted into each other.
export function prepareTemplate(doc, args) {
  const keepStyle = args.template === 'source'
  const selected = args.template && !keepStyle ? byId(args.template) : null
  const reference = selectReference(args) || selected
  const guide = writingGuide(reference)
  if (!reference || keepStyle) return guide
  const { template, color, gap, line, margin } = roleExample((selected || reference).key).style
  Object.assign(doc.style, { template, color, gap, line, margin })
  const stage = args.stage || ['实习', '校招', '社招'].find(label => args.role.includes(label))
  const structureExample = stage && reference.stage !== stage ? catalog.find(t => t.stage === stage) : null
  const order = structureExample ? structure(roleExample(structureExample.key)) : guide.sectionOrder
  const rank = kind => {
    const slot = kind === 'work' || kind === 'intern' ? order.findIndex(k => k === 'work' || k === 'intern') : order.indexOf(kind)
    return slot === -1 ? order.length : slot
  }
  doc.sections.sort((a, b) => rank(a.kind) - rank(b.kind))
  return guide
}

// An exact copied demonstration line is actionable feedback. Matching a technology name isn't.
const normalize = text => text.replace(/[\s*~_，。、；：,.!！]/g, '')
const demoLines = catalog.flatMap(t => {
  const { skills, experience, project } = writingGuide(t).fictionalExamples
  return [...skills, ...experience, ...project].map(normalize)
})

export function checkExampleCopy(items, source, notes) {
  const supplied = normalize([notes, ...source.sections.filter(s => !s.hidden)
    .flatMap(s => s.items.map(item => item.text))].join('\n'))
  for (const item of items) {
    const line = normalize(item.text)
    if (demoLines.some(demo => line.includes(demo) && !supplied.includes(demo)))
      throw Error('检测到直接引用模板示例。请根据 get_profile 中的本人经历改写后重试。')
  }
}
