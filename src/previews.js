import { renderSheets } from '../paper.js'
import { $$ } from './dom.js'

export function previewScale(root) {
  if (!root.clientWidth) return
  const factor = root.clientWidth / 794
  root.style.setProperty('--scale', factor)
  for (const page of $$('.page-wrap', root)) page.style.height = 1123 * factor + 'px'
}
export function paintPreview(root, data, firstOnly = false) {
  const pages = renderSheets(data, root)
  if (firstOnly) while (root.childElementCount > 1) root.lastChild.remove()
  previewScale(root)
  return pages
}
