import { createDoc, parseDoc, personal } from '../model.js'

const key = 'zhishangjian.profile.v1'

export function blankProfile() {
  const doc = createDoc(false)
  doc.title = '个人中心'
  return doc
}

export function hasProfile(doc) {
  return Boolean(doc.person.photo || Object.keys(personal).some(k => doc.person[k].trim()) ||
    doc.sections.some(s => s.items.some(item => Object.values(item).some(value => value.trim()))))
}

export function loadProfile() {
  const stored = localStorage.getItem(key)
  if (!stored) return null
  const doc = parseDoc(stored)
  const expected = blankProfile().sections
  if (doc.sections.length !== expected.length ||
      expected.some((s, i) => doc.sections[i].kind !== s.kind || doc.sections[i].items.length !== 1))
    throw Error('个人资料格式不正确')
  return doc
}

export function saveProfile(doc) {
  if (hasProfile(doc)) localStorage.setItem(key, JSON.stringify(parseDoc(doc)))
  else localStorage.removeItem(key)
}
