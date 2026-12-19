import { createDoc, parseDoc, personal } from '../model.js'

// The first six sections are also the original single-entry profile format.
export const optionalKinds = ['intern', 'school', 'portfolio', 'certificates', 'languages', 'papers', 'volunteer', 'interests', 'custom']

const key = 'zhishangjian.profile.v1'

export function blankProfile() {
  const doc = createDoc(false)
  doc.title = '个人中心'
  return doc
}

export function hasProfile(doc) {
  return Boolean(doc.person.photo || doc.person.more.some(item => item.key.trim() || item.value.trim()) ||
    Object.keys(personal).some(k => doc.person[k].trim()) ||
    doc.sections.some(s => s.items.some(item => Object.values(item).some(value => value.trim()))))
}

export function loadProfile() {
  const stored = localStorage.getItem(key)
  if (!stored) return null
  const doc = parseDoc(stored)
  // parseDoc validates every entry and its limits. Preserve older free-text items as entered.
  if (blankProfile().sections.some(base => !doc.sections.some(s => s.kind === base.kind)))
    throw Error('个人资料格式不正确')
  return doc
}

export function saveProfile(doc) {
  if (hasProfile(doc)) localStorage.setItem(key, JSON.stringify(parseDoc(doc)))
  else localStorage.removeItem(key)
}
