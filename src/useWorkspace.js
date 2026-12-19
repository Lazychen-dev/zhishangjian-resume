import { reactive, shallowReactive, computed, onMounted, onBeforeUnmount, nextTick, watch, toRaw } from 'vue'
import {
  blankItem,
  defaults,
  itemLabels,
  kinds,
  makeSection,
  newKey,
  palette,
  roleExample,
  sampleIssues,
  shelf,
  templates,
  createDoc,
  parseDoc,
} from '../model.js'
import { $, $$, esc } from './dom.js'
import { icon } from '../icons.js'
import { renderSheets, blocks, hasContent } from '../paper.js'
import { paintPreview, previewScale } from './previews.js'

export function useWorkspace() {
  const ui = reactive({
    doc: createDoc(),
    active: 'basic',
    mode: 'edit',
    scale: 1,
    total: 1,
    currentPage: 1,
    saved: true,
    conflict: false,
    starting: true,
    count: '',
    fileId: null,
    entries: [],
    menu: false,
    exporting: false,
    dark: false,
    preview: false,
    toast: '',
    page: 'home',
    routeKey: 0,
    fromEditor: false,
  })
  const stack = shallowReactive([]),
    future = shallowReactive([])
  let lastInput = null,
    toastTimer,
    dragId,
    priorZoom,
    zoom = 'width'
  let file = null,
    temporary = false
  let panel, dialog, viewport, sheets
  try {
    file = shelf.initial()
    if (file) {
      ui.fileId = file.id
      ui.doc = file.content
      ui.starting = false
    }
    ui.count = shelf.count()
    ui.dark = localStorage.getItem('zhishangjian.desk') === 'dark'
  } catch {
    ui.saved = false
    temporary = true
  }

  const issues = computed(() => sampleIssues(ui.doc))
  function isSample(key, index) {
    return issues.value.some((item) => item.id === ui.active && item.key === key && item.index == index)
  }
  function toast(message) {
    clearTimeout(toastTimer)
    ui.toast = message
    toastTimer = setTimeout(() => {
      ui.toast = ''
    }, 3000)
  }
  function syncFileInfo() {
    ui.fileId = file?.id
    ui.count = temporary ? '' : shelf.count()
  }
  function save() {
    if (ui.starting) {
      ui.starting = false
    }
    try {
      if (!file) {
        file = shelf.create(toRaw(ui.doc))
        if (stack.length) {
          shelf.record(file, stack.at(-1), '初始版本')
          shelf.write(file)
        }
        shelf.select(file.id)
      } else {
        file.content = toRaw(ui.doc)
        shelf.write(file)
      }
      ui.saved = true
      temporary = false
      ui.conflict = false
    } catch (error) {
      ui.saved = false
      ui.conflict = error.message === 'conflict'
      if (!ui.conflict) temporary = true
    }
    syncFileInfo()
  }
  function snapshot(input = null) {
    if (!input || input !== lastInput) {
      if (file) shelf.record(file, toRaw(ui.doc), '自动保存')
      stack.push(structuredClone(toRaw(ui.doc)))
      if (stack.length > 50) stack.shift()
    }
    lastInput = input
    future.length = 0
  }
  function historyStep(from, to) {
    if (!from.length) return
    if (file) shelf.record(file, toRaw(ui.doc), '撤销或重做前')
    to.push(toRaw(ui.doc))
    ui.doc = from.pop()
    lastInput = null
    if (!currentSection()) ui.active = 'basic'
    save()
  }
  function modify(change) {
    snapshot()
    change()
    save()
  }
  const currentSection = () => ui.doc.sections.find((v) => v.id === ui.active)
  const button = (act, symbol, title, attrs = '') =>
    `<button class="ico" title="${title}" aria-label="${title}" data-act="${act}" ${attrs}>${icon(symbol, 17)}</button>`
  function markActivePiece() {
    $$('.piece.active-piece', sheets).forEach((el) => el.classList.remove('active-piece'))
    if (isPreview()) return
    const target =
      $('.piece.block-title[data-id="' + ui.active + '"]', sheets) ||
      $('.piece.identity[data-id="' + ui.active + '"]', sheets)
    if (target) target.classList.add('active-piece')
  }
  function resizeSheet() {
    const width = viewport.clientWidth,
      height = viewport.clientHeight
    if (!width) return
    const inset = width <= 510 ? 22 : width <= 760 ? 44 : 64
    const fitWidth = (width - inset) / 794
    ui.scale =
      zoom === 'width'
        ? Math.min(1, fitWidth)
        : zoom === 'page'
          ? Math.min(fitWidth, (height - 22) / 1123)
          : zoom
    ui.scale = Math.max(0.15, ui.scale)
    sheets.style.setProperty('--scale', ui.scale)
    sheets.style.width = 794 * ui.scale + 'px'
    for (const w of $$('.page-wrap', sheets)) {
      w.style.width = 794 * ui.scale + 'px'
      w.style.height = 1123 * ui.scale + 'px'
    }
    updateCount()
  }
  function updateCount() {
    const total = sheets.childElementCount
    const page =
      1 +
      Math.min(
        total - 1,
        Math.floor((viewport.scrollTop + viewport.clientHeight * 0.4) / (1123 * ui.scale + 24)),
      )
    ui.total = total
    ui.currentPage = page
  }
  function drawPaper() {
    renderSheets(ui.doc)
    resizeSheet()
    if (!$('.piece', sheets) && !isPreview()) {
      $('.sheet-inner', sheets).innerHTML = blankCanvas()
    }
    markActivePiece()
  }
  function setZoom(next) {
    const pos = viewport.scrollTop / ui.scale
    zoom = next
    resizeSheet()
    viewport.scrollTop = Math.round(pos * ui.scale)
    viewport.scrollLeft = Math.max(0, (viewport.scrollWidth - viewport.clientWidth) / 2)
  }
  function reveal(id, index) {
    const el = $(
      '.piece[data-id="' + id + '"]' + (index == null ? '' : '[data-index="' + index + '"]'),
      sheets,
    )
    if (!el) return
    const delta = el.getBoundingClientRect().top - viewport.getBoundingClientRect().top
    if (delta < 0 || delta > viewport.clientHeight * 0.55)
      viewport.scrollBy({ top: delta - 40, behavior: 'smooth' })
  }
  function field(label, value, key, max = 160, placeholder = '') {
    return `<label class="field">${esc(label)}<input type="text" maxlength="${max}" value="${esc(value)}" data-field="${key}" placeholder="${esc(placeholder || '请输入' + label)}"></label>`
  }
  async function openPanel(tab, id = ui.active, index) {
    ui.active = id
    ui.mode = tab
    if (matchMedia('(max-width:850px)').matches) document.body.dataset.drawer = 'panel'
    else delete document.body.dataset.drawer
    await nextTick()
    panel.scrollTop = 0
    const item = index == null ? null : $('.item[data-index="' + index + '"]')
    if (item) panel.scrollTop = item.offsetTop - 20
  }
  function inputValue(record, field, input) {
    snapshot(input)
    if (
      record === ui.doc.person &&
      field === 'name' &&
      (ui.doc.title === '未命名简历' || ui.doc.title === record.name.trim().slice(0, 28) + '的简历')
    ) {
      const name = input.value.trim()
      ui.doc.title = name ? name.slice(0, 28) + '的简历' : '未命名简历'
    }
    record[field] =
      input.type === 'checkbox' ? input.checked : input.type === 'range' ? Number(input.value) : input.value
    save()
  }
  function finishInput() {
    lastInput = null
  }

  function modal(title, body, buttons = '', cls = '') {
    dialog.className = cls
    dialog.innerHTML = `<div class="between"><h2 id="dialogTitle">${title}</h2>${button('close', 'x', '关闭')}</div>${body}${buttons ? '<footer><button class="btn" data-act="close">取消</button>' + buttons + '</footer>' : ''}`
    if (!dialog.open) dialog.showModal()
  }
  function promptText(title, label, initial, done) {
    modal(
      title,
      field(label, initial, 'prompt', 32),
      '<button class="btn blue" data-act="confirm">确定</button>',
    )
    const input = $('input', dialog)
    input.select()
    const ok = $('[data-act="confirm"]', dialog)
    ok.onclick = () => {
      if (!input.value.trim()) {
        input.focus()
        return
      }
      dialog.close()
      done(input.value.trim())
    }
    input.onkeydown = (e) => {
      if (e.key === 'Enter' && !e.isComposing) ok.click()
    }
  }
  function verify(title, content, action, done) {
    modal(
      title,
      '<p>' + esc(content) + '</p>',
      `<button class="btn blue" data-act="confirm">${action}</button>`,
    )
    $('[data-act="confirm"]', dialog).onclick = () => {
      dialog.close()
      done()
    }
  }
  function setCurrentFile(next) {
    shelf.select(next?.id || '')
    file = next
    ui.fileId = next?.id
    ui.doc = next?.content || createDoc()
    ui.starting = !file
    ui.saved = true
    temporary = ui.conflict = false
    stack.length = future.length = 0
    lastInput = null
    ui.active = 'basic'
    ui.mode = 'edit'
  }
  function activate(next) {
    setCurrentFile(next)
    dialog.close()
    if (isPreview()) togglePreview()
    delete document.body.dataset.drawer
    enterEditor()
    viewport.scrollTop = panel.scrollTop = 0
  }
  function loadFile(next) {
    try {
      if (!ui.saved && !ui.starting && JSON.stringify(ui.doc) !== JSON.stringify(next)) {
        return storageHelp()
      }
      activate(shelf.create(next))
      toast('已创建「' + next.title + '」')
    } catch {
      storageHelp()
    }
  }
  function showManager() {
    modal(
      '管理模块',
      ui.doc.sections
        .map(
          (
            s,
            i,
          ) => `<div class="manage-line" data-i="${i}">${icon(kinds[s.kind][1])}<span>${esc(s.name || kinds[s.kind][0])}</span>
      ${button('moveUp', 'up', '上移', i ? '' : 'disabled')}${button('moveDown', 'down', '下移', i < ui.doc.sections.length - 1 ? '' : 'disabled')}
      ${button('toggle', s.hidden ? 'hide' : 'eye', s.hidden ? '显示模块' : '隐藏模块', 'data-id="' + s.id + '"')}
      ${button('delete', 'trash', '删除模块', 'data-id="' + s.id + '"')}</div>`,
        )
        .join('') +
        '<button class="add" data-act="add">' +
        icon('plus') +
        '添加模块</button>',
    )
  }
  function addSection(kind, name) {
    if (ui.doc.sections.length >= 40) return toast('最多可添加 40 个模块')
    const s = makeSection(kind, 's' + Date.now())
    if (name) s.name = name
    ui.doc.sections.push(s)
    ui.active = s.id
    openPanel('edit')
  }
  function reorder(arr, from, to) {
    if (from < 0 || to < 0 || from === to || from >= arr.length || to >= arr.length) return
    modify(() => arr.splice(to, 0, ...arr.splice(from, 1)))
  }
  function download(blob, ext, title = ui.doc.title) {
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = title + '.' + ext
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 10000)
  }
  async function exportPDF() {
    if (!$('.piece', sheets)) return toast('请先填写简历内容')
    if (ui.exporting) return
    const filename = ui.doc.title
    ui.exporting = true
    try {
      const local = ['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname)
      if (!local) throw Error()
      const response = await fetch('/pdf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(ui.doc),
        signal: AbortSignal.timeout(30000),
      })
      if (!response.ok || response.headers.get('Content-Type') !== 'application/pdf') throw Error()
      download(await response.blob(), 'pdf', filename)
      toast('PDF 已生成')
    } catch {
      modal(
        '保存为 PDF',
        '<p>在打印窗口中选择「另存为 PDF」，纸张设为 A4，关闭页眉和页脚，即可保存当前简历。</p>',
        '<button data-act="print" class="btn blue">打开打印窗口</button>',
      )
    } finally {
      ui.exporting = false
    }
  }
  function isPreview() {
    return ui.preview
  }
  function togglePreview() {
    ui.preview = !ui.preview
    delete document.body.dataset.drawer
    if (ui.preview) {
      priorZoom = zoom
      zoom = 'width'
    } else zoom = priorZoom
  }
  function closeMenu() {
    ui.menu = false
  }
  const actions = {
    home() {
      if (ui.page === 'home') $('#landing').scrollTop = 0
      else location.hash = 'home'
    },
    editor() {
      enterEditor()
    },
    menu() {
      ui.menu = !ui.menu
    },
    rename() {
      promptText('重命名简历', '简历名称', ui.doc.title, (value) => modify(() => (ui.doc.title = value)))
    },
    new() {
      openBuilder()
    },
    sample() {
      loadFile(createDoc())
    },
    backup() {
      download(new Blob([JSON.stringify(ui.doc, null, 2)], { type: 'application/json' }), 'json')
    },
    import() {
      $('#restore').click()
    },
    export() {
      if (sampleIssues(ui.doc).length) showReview(true)
      else exportPDF()
    },
    print() {
      dialog.close()
      const title = document.title
      document.title = ui.doc.title
      window.print()
      document.title = title
    },
    help() {
      modal(
        '使用帮助',
        `<div class="tips">
        <h3>编辑简历</h3><p>点击简历中的文字或从模块列表选择一项，即可填写内容。空白字段会自动省略。</p>
        <h3>调整顺序和样式</h3><p>拖动模块排序，或点击模块列表旁的设置按钮管理顺序和显隐。点击缩放百分比可让纸张适应窗口宽度。</p>
        <h3>保留不同版本</h3><p>在「我的简历」中为不同岗位复制简历。每份简历保留最近 12 个自动版本，也能手动保存版本。简历都保存在此浏览器，清除数据前请逐份备份。</p>
        <h3>快捷键</h3><p>⌘ / Ctrl + Z 撤销，加入 Shift 可重做。⌘ / Ctrl + S 备份，Esc 退出预览。</p></div>`,
      )
    },
    undo() {
      historyStep(stack, future)
    },
    redo() {
      historyStep(future, stack)
    },
    preview: togglePreview,
    minus() {
      setZoom(Math.max(0.25, +(ui.scale - 0.1).toFixed(2)))
    },
    plus() {
      setZoom(Math.min(1.8, +(ui.scale + 0.1).toFixed(2)))
    },
    fit() {
      setZoom('width')
    },
    fitPage() {
      setZoom(zoom === 'page' ? 'width' : 'page')
    },
    side() {
      document.body.dataset.drawer = 'side'
    },
    closePanel() {
      delete document.body.dataset.drawer
    },
    style() {
      openPanel('style')
    },
    edit() {
      openPanel('edit')
    },
    select(btn) {
      openPanel('edit', btn.dataset.id)
      reveal(ui.active)
    },
    manage: showManager,
    toggle(btn) {
      const s = ui.doc.sections.find((v) => v.id === btn.dataset.id)
      modify(() => (s.hidden = !s.hidden))
      if (dialog.open) showManager()
    },
    delete(btn) {
      const id = btn.dataset.id || ui.active
      const s = ui.doc.sections.find((v) => v.id === id)
      verify('删除模块', '确定删除「' + (s.name || kinds[s.kind][0]) + '」及其全部内容吗？', '删除', () => {
        modify(() => {
          ui.doc.sections.splice(ui.doc.sections.indexOf(s), 1)
          if (id === ui.active) ui.active = 'basic'
        })
      })
    },
    moveUp(btn) {
      const i = +btn.parentElement.dataset.i
      reorder(ui.doc.sections, i, i - 1)
      showManager()
    },
    moveDown(btn) {
      const i = +btn.parentElement.dataset.i
      reorder(ui.doc.sections, i, i + 1)
      showManager()
    },
    add() {
      const choices = Object.entries(kinds).filter(
        ([key]) => key === 'custom' || (key !== 'basic' && !ui.doc.sections.some((s) => s.kind === key)),
      )
      modal(
        '添加模块',
        '<div class="new-choices">' +
          choices
            .map(
              ([key, [name, symbol]]) =>
                `<button class="btn" data-act="create" data-key="${key}">${icon(symbol)}${name}</button>`,
            )
            .join('') +
          '</div>',
      )
    },
    create(btn) {
      const kind = btn.dataset.key
      dialog.close()
      if (kind === 'custom') customModuleDialog()
      else modify(() => addSection(kind))
    },
    photo() {
      $('#photo').click()
    },
    clearPhoto() {
      modify(() => (ui.doc.person.photo = ''))
    },
    more() {
      if (ui.doc.person.more.length >= 15) return toast('最多可新增 15 条信息')
      modify(() => ui.doc.person.more.push({ key: '', value: '' }))
      nextTick(() => (panel.scrollTop = panel.scrollHeight))
    },
    delMore(btn) {
      modify(() => ui.doc.person.more.splice(+btn.dataset.i, 1))
    },
    addItem() {
      const items = currentSection().items
      if (items.length >= 40) return toast('单个模块最多添加 40 条经历')
      modify(() => items.push(blankItem()))
      nextTick(() => (panel.scrollTop = $('.item', panel).at(-1).offsetTop - 10))
    },
    itemUp(btn) {
      const i = +btn.closest('.item').dataset.index
      reorder(currentSection().items, i, i - 1)
    },
    itemDown(btn) {
      const i = +btn.closest('.item').dataset.index
      reorder(currentSection().items, i, i + 1)
    },
    delItem(btn) {
      const i = +btn.closest('.item').dataset.index
      verify('删除经历', '确定删除这条经历吗？', '删除', () =>
        modify(() => currentSection().items.splice(i, 1)),
      )
    },
    templates() {
      dialog.close()
      if (location.hash === '#templates') $('.cat-scroll').scrollTop = 0
      else location.hash = 'templates'
    },
    template(btn) {
      dialog.close()
      const [key, , color] = templates.find(([k]) => k === btn.dataset.key)
      if (key !== ui.doc.style.template) modify(() => Object.assign(ui.doc.style, { template: key, color }))
    },
    color(btn) {
      modify(() => (ui.doc.style.color = btn.dataset.color))
    },
    setSeg(btn) {
      const { segType, segKey, segVal } = btn.dataset
      if (segType === 'style') {
        if (ui.doc.style[segKey] === segVal) return
        modify(() => (ui.doc.style[segKey] = segVal))
      } else if (segType === 'field') {
        const s = currentSection()
        if (!s) return
        modify(() => {
          s[segKey] = segVal
          if (segKey === 'format') s.bullets = segVal === 'list'
        })
      }
    },
    toggleDesk() {
      ui.dark = !ui.dark
      try {
        localStorage.setItem('zhishangjian.desk', ui.dark ? 'dark' : 'light')
      } catch {}
    },
    reset() {
      modify(() => (ui.doc.style = { ...defaults }))
      toast('已恢复默认样式')
    },
    close() {
      dialog.close()
    },
  }

  function handleDialog(event) {
    const btn = event.target.closest('[data-act]')
    if (event.target === dialog) {
      const r = dialog.getBoundingClientRect()
      if (
        event.clientX < r.left ||
        event.clientX > r.right ||
        event.clientY < r.top ||
        event.clientY > r.bottom
      )
        dialog.close()
      return
    }
    if (btn) {
      actions[btn.dataset.act]?.(btn)
      return
    }
  }
  function paperClick(event) {
    const btn = event.target.closest('[data-act]')
    if (btn) {
      actions[btn.dataset.act]?.(btn)
      return
    }
    if (event.target.closest('#sheets a') && !isPreview()) event.preventDefault()
    const block = event.target.closest('.piece')
    if (block && !isPreview() && sheets.contains(block)) {
      const key =
        event.target.closest('[data-target]')?.dataset.target ||
        (block.matches('.desc,.groups')
          ? 'text'
          : block.matches('.work-link')
            ? 'link'
            : block.matches('.entry')
              ? 'title'
              : 'name')
      focusField({
        id: block.dataset.id,
        index: block.dataset.index,
        key,
        line: event.target.closest('[data-line]')?.dataset.line,
      })
    }
  }
  function keydown(e) {
    if (dialog.open || e.isComposing || onSite()) return
    if (e.key === 'Escape') {
      closeMenu()
      actions.closePanel()
      if (isPreview()) togglePreview()
    }
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.piece')) {
      e.preventDefault()
      e.target.click()
    }
    if (!e.ctrlKey && !e.metaKey) return
    const key = e.key.toLowerCase()
    if (key === 's') {
      e.preventDefault()
      actions.backup()
    }
    if (e.target.matches('#panel textarea') && ['i', 'b', 'u'].includes(key)) {
      e.preventDefault()
      const marker = { i: '~~', b: '**', u: '__' }[key]
      formatSelected(e.target, marker)
      return
    }
    if (e.target.matches('input,textarea,select')) return
    if (key === 'z' || key === 'y') {
      e.preventDefault()
      ;(e.shiftKey || key === 'y' ? actions.redo : actions.undo)()
    }
  }
  async function readPhoto(event) {
    const file = event.target.files[0]
    if (!file) return
    event.target.value = ''
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 15 * 1024 * 1024)
      return toast('请选择 15 MB 以内的 JPG、PNG 或 WebP 照片')
    try {
      const originalDoc = ui.doc
      const img = await createImageBitmap(file)
      const canvas = document.createElement('canvas')
      const ratio = Math.min(1, 720 / Math.max(img.width, img.height))
      canvas.width = Math.max(1, img.width * ratio)
      canvas.height = Math.max(1, img.height * ratio)
      const ctx = canvas.getContext('2d')
      ctx.fillStyle = '#fff'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
      img.close()
      if (ui.doc !== originalDoc) return
      modify(() => (ui.doc.person.photo = canvas.toDataURL('image/jpeg', 0.91)))
    } catch {
      toast('无法读取该照片，请更换文件')
    }
  }
  async function readBackup(e) {
    const file = e.target.files[0]
    if (!file) return
    e.target.value = ''
    try {
      if (file.size > 4000000) throw Error()
      loadFile(parseDoc(await file.text()))
    } catch {
      toast('请导入「纸上见」的 JSON 简历备份')
    }
  }

  function bindDrag() {
    const nav = $('#modules')
    function endDrag() {
      $$('.drop-top,.drop-bottom,.dragging', nav).forEach((el) =>
        el.classList.remove('drop-top', 'drop-bottom', 'dragging'),
      )
    }
    nav.ondragstart = (e) => {
      const row = e.target.closest('[draggable]')
      if (!row) return
      dragId = row.dataset.module
      e.dataTransfer.effectAllowed = 'move'
      e.dataTransfer.setData('text/plain', dragId)
      row.classList.add('dragging')
    }
    nav.ondragover = (e) => {
      const target = e.target.closest('[draggable]')
      $$('.drop-top,.drop-bottom', nav).forEach((el) => el.classList.remove('drop-top', 'drop-bottom'))
      if (!target || !dragId || dragId === target.dataset.module) return
      e.preventDefault()
      target.classList.add(
        e.clientY < target.getBoundingClientRect().top + target.offsetHeight / 2 ? 'drop-top' : 'drop-bottom',
      )
    }
    nav.ondrop = (e) => {
      e.preventDefault()
      const target = e.target.closest('[draggable]')
      if (!target || !dragId) return
      const ids = ui.doc.sections.map((s) => s.id)
      const i = ids.indexOf(dragId),
        j = ids.indexOf(target.dataset.module)
      if (j !== i)
        reorder(ui.doc.sections, i, j + (target.classList.contains('drop-bottom') ? 1 : 0) - (i < j ? 1 : 0))
      endDrag()
      dragId = null
    }
    nav.ondragend = () => {
      dragId = null
      endDrag()
    }
  }

  function storageHelp() {
    modal(
      '草稿尚未保存',
      '<p>请先下载当前内容作为备份。浏览器空间不足或存储被禁用时，可以继续编辑并手动备份。</p>',
      '<button class="btn blue" data-act="safeBackup">下载备份</button>',
    )
  }
  function dateLabel(time) {
    return new Date(time).toLocaleString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    })
  }
  function showLibrary() {
    try {
      ui.entries = shelf.list().map((entry) => {
        try {
          return { ...entry, resume: shelf.load(entry.id, false).content }
        } catch {
          return { ...entry, resume: null }
        }
      })
    } catch {
      ui.entries = null
    }
    syncFileInfo()
  }
  function showVersions() {
    const entries = file?.versions || []
    modal(
      '历史版本',
      `<div class="between version-head"><b>${esc(ui.doc.title)}</b><button class="btn" data-act="pin">${icon('plus', 16)}保存版本</button></div>
      <p class="footnote">自动保留最近 12 个版本，另存的命名版本会一直保留在此浏览器。</p>
      ${
        entries
          .map(
            (v, i) => `<div class="record" data-version="${i}">
        <button class="record-title" data-act="viewVersion"><strong>${esc(v.name)}</strong><small>${dateLabel(v.time)} · ${esc(v.content.title)}</small></button>
        <button class="link" data-act="viewVersion">查看 ${icon('right', 15)}</button>
      </div>`,
          )
          .join('') || '<p class="empty">还没有历史版本</p>'
      }`,
      '',
      'library',
    )
  }
  function copyToNew(source) {
    promptText('复制为新版本', '简历名称', source.title.slice(0, 27) + ' · 副本', (name) => {
      try {
        const next = structuredClone(toRaw(source))
        next.title = name
        const copy = shelf.create(next)
        if (ui.page !== 'resumes') activate(copy)
        else {
          showLibrary()
          $('#resumes').scrollTop = 0
        }
        toast('已创建副本，原简历已保留')
      } catch {
        storageHelp()
      }
    })
  }
  function getFile(btn) {
    const id = btn.closest('[data-file]')?.dataset.file
    if (!id) return file
    try {
      const target = shelf.load(id)
      if (target) {
        if (id !== file?.id) return target
        if (ui.saved && file.stamp !== target.stamp) setCurrentFile(target)
        return file
      }
    } catch {}
    showLibrary()
    toast('无法读取这份简历，请检查本地数据')
    return null
  }
  async function focusField({ id, index, key, line, value }) {
    dialog.close()
    if (isPreview()) togglePreview()
    await openPanel('edit', id, index)
    const group = index == null ? panel : $('.item[data-index="' + index + '"]', panel)
    if (!group) return
    const el =
      key === 'photo'
        ? $('[data-act="photo"]', panel)
        : key.startsWith('more')
          ? $('[data-more="' + key.slice(4) + '"] [data-field="value"]', panel)
          : $('[data-field="' + key + '"]', group)
    if (!el) return
    const details = el.closest('details')
    if (details) details.open = true
    el.focus({ preventScroll: true })
    const r = el.getBoundingClientRect(),
      bounds = panel.getBoundingClientRect()
    if (r.top < bounds.top + 20 || r.bottom > bounds.bottom - 16) panel.scrollTop += r.top - bounds.top - 60
    if (key === 'text') {
      const text = el.value
      const pos = value
        ? Math.max(0, text.indexOf(value))
        : line == null
          ? 0
          : text
              .split('\n')
              .slice(0, +line)
              .reduce((a, v) => a + v.length + 1, 0)
      const end = value ? pos + value.length : text.indexOf('\n', pos)
      el.setSelectionRange(Math.max(0, pos), end < 0 ? text.length : end)
      el.scrollTop = Math.max(
        0,
        (text.slice(0, pos).split('\n').length - 2) * parseFloat(getComputedStyle(el).lineHeight),
      )
    } else if (el.matches('input[type=text]')) el.select()
  }
  let reviewing = [],
    exportAfter = false
  function showReview(beforeExport = false) {
    reviewing = sampleIssues(ui.doc)
    exportAfter = beforeExport
    if (!reviewing.length) {
      dialog.close()
      if (beforeExport) exportPDF()
      else toast('示例已全部核对')
      return
    }
    let previous = ''
    const lines = reviewing
      .map((item, i) => {
        const heading = item.section === previous ? '' : `<h3>${esc(item.section)}</h3>`
        previous = item.section
        return `${heading}<div class="check-row" data-issue="${i}">
        <button data-act="jump"><b>${item.label}</b><span>${esc(item.key === 'photo' ? '示例头像' : item.value)}</span>${icon('right', 14)}</button>
        <button class="link" data-act="keep">确认保留</button></div>`
      })
      .join('')
    modal(
      beforeExport ? '导出前核对示例' : '核对示例内容',
      `<p>有 ${reviewing.length} 项与示例一致。点击内容可直接修改，符合实际的项目可以确认保留。</p><div class="issue-list">${lines}</div>`,
      beforeExport
        ? '<button class="btn blue" data-act="exportAnyway">仍然导出 PDF</button>'
        : '<button class="btn blue" data-act="firstIssue">修改第一项</button>',
      'review-dialog',
    )
  }
  Object.assign(actions, {
    library() {
      location.hash = 'resumes'
    },
    startBlank() {
      openBuilder()
    },
    startExample() {
      save()
      focusField({ id: 'basic', key: 'name' })
    },
    switchFile(btn) {
      const next = getFile(btn)
      if (!next) return
      if (next === file) {
        dialog.close()
        if (onSite()) enterEditor()
        return
      }
      if (!ui.saved) return storageHelp()
      activate(next)
    },
    copy(btn) {
      const target = getFile(btn)
      if (target) copyToNew(target.content)
      else if (!btn.closest('[data-file]')) copyToNew(ui.doc)
    },
    renameFile(btn) {
      const target = getFile(btn)
      if (!target) return
      if (target === file && !ui.saved) return storageHelp()
      promptText('重命名简历', '简历名称', target.content.title, (name) => {
        if (target === file) {
          snapshot()
          ui.doc.title = name
          save()
          if (!ui.saved) return storageHelp()
        } else {
          shelf.record(target, target.content, '重命名前')
          target.content.title = name
          try {
            shelf.write(target)
          } catch {
            return toast('未能保存，请重新打开简历列表')
          }
        }
        showLibrary()
        $('#resumes').scrollTop = 0
      })
    },
    removeFile(btn) {
      const target = getFile(btn)
      if (!target) return
      if (target === file && !ui.saved) return storageHelp()
      verify(
        '删除简历',
        '将删除「' + target.content.title + '」及其全部历史版本，删除后无法恢复。',
        '删除',
        () => {
          try {
            if (shelf.load(target.id, false)?.stamp !== target.stamp) {
              showLibrary()
              return toast('简历已在其他窗口变更，请重新确认')
            }
            if (target === file) {
              const next = shelf.list().find((r) => r.id !== target.id)
              setCurrentFile(next ? shelf.load(next.id) : null)
            }
            shelf.remove(target.id)
          } catch {
            return toast('删除失败，请重新打开简历列表')
          }
          showLibrary()
          toast('已删除简历')
        },
      )
    },
    versions: showVersions,
    pin() {
      promptText('保存历史版本', '版本名称', '投递版', (name) => {
        if (!file) save()
        if (!file || !ui.saved) return storageHelp()
        shelf.record(file, toRaw(ui.doc), name, true)
        save()
        if (ui.saved) showVersions()
        else storageHelp()
      })
    },
    viewVersion(btn) {
      const v = file.versions[+btn.closest('[data-version]').dataset.version]
      modal(
        esc(v.name),
        `<p>${dateLabel(v.time)} · ${esc(v.content.title)}</p><div id="versionPaper"></div>`,
        '<button class="btn" data-act="versions">历史列表</button><button class="btn blue" data-act="restoreVersion">恢复此版</button>',
        'version-preview',
      )
      paintPreview($('#versionPaper'), v.content)
      $('[data-act="restoreVersion"]', dialog).onclick = () => {
        dialog.close()
        if (onSite()) enterEditor()
        ui.active = 'basic'
        modify(() => (ui.doc = structuredClone(v.content)))
        toast('已恢复历史版本，可撤销')
      }
    },
    safeBackup() {
      dialog.close()
      actions.backup()
    },
    review() {
      showReview()
    },
    jump(btn) {
      focusField(reviewing[+btn.parentElement.dataset.issue])
    },
    firstIssue() {
      focusField(reviewing[0])
    },
    keep(btn) {
      const item = reviewing[+btn.parentElement.dataset.issue]
      const pos = $('.issue-list').scrollTop
      modify(() => ui.doc.reviewed.push(item.token))
      showReview(exportAfter)
      if (dialog.open && $('.issue-list')) $('.issue-list').scrollTop = pos
    },
    exportAnyway() {
      dialog.close()
      exportPDF()
    },
  })
  function statusClick() {
    if (ui.conflict) copyToNew(ui.doc)
    else if (!ui.saved) storageHelp()
  }
  // Test candidate styles at actual paper size. Never modify the live draft while measuring.
  function suggestStyle() {
    const test = document.createElement('div')
    test.className = 'measurement'
    document.body.append(test)
    const base = ui.doc.style
    const limits = {
      gap: Math.min(12, base.gap),
      line: Math.min(1.4, base.line),
      margin: Math.min(32, base.margin),
      size: Math.min(14, base.size),
    }
    const tryFit = (style) =>
      renderSheets({ ...ui.doc, style }, test) === 1 &&
      $('.sheet-inner', test).scrollHeight <= $('.sheet-inner', test).clientHeight + 1
    try {
      if (!tryFit({ ...base, ...limits })) return null
      let current = { ...base }
      for (const k of ['gap', 'line', 'margin', 'size']) {
        const step = { gap: 2, line: 0.1, margin: 2, size: 0.5 }[k]
        while (current[k] > limits[k]) {
          current[k] = Math.max(limits[k], +(current[k] - step).toFixed(1))
          if (tryFit(current)) {
            // Restore as much whitespace as possible after a change that affects line wrapping.
            for (const prior of ['gap', 'margin', 'line', 'size']) {
              const delta = prior === 'line' ? 0.1 : prior === 'size' ? 0.5 : 1
              while (current[prior] < base[prior]) {
                const back = {
                  ...current,
                  [prior]: Math.min(base[prior], +(current[prior] + delta).toFixed(1)),
                }
                if (!tryFit(back)) break
                current = back
              }
            }
            return current
          }
        }
      }
      return null
    } finally {
      test.remove()
    }
  }
  actions.compact = () => {
    const total = sheets.childElementCount
    if (total <= 1) return toast('当前简历已在一页内')
    if (ui.doc.sections.some((s) => s.pageBreak && !s.hidden && hasContent(s)))
      return toast('已设置手动分页，请先取消模块的「从新的一页开始」')
    const next = suggestStyle()
    if (!next) {
      modal(
        '建议保留 ' + total + ' 页',
        '<p>在可读的字号和间距下，当前内容无法放进一页。可以精简经历描述，或隐藏与岗位无关的模块后再试。</p>',
        '<button class="btn blue" data-act="manage">管理模块</button>',
      )
      return
    }
    const names = { gap: '模块间距', line: '行间距', margin: '页边距', size: '字号' }
    const changes = Object.keys(names)
      .filter((k) => next[k] !== ui.doc.style[k])
      .map((k) => names[k] + ' ' + ui.doc.style[k] + ' → ' + next[k] + (k === 'line' ? '' : ' px'))
    modal(
      '适配一页',
      `<div class="fit-grid">
      <div><b>当前 · ${total} 页</b><div class="fit-sheet"></div></div>
      <div><b>调整后 · 1 页</b><div class="fit-sheet"></div></div></div>
      <div class="diff">${changes.map((t) => '<span>' + t + '</span>').join('')}</div><p class="footnote">仅调整排版，保留全部内容。应用后可撤销。</p>`,
      '<button class="btn blue" data-act="applyFit">应用排版</button>',
      'fit-dialog',
    )
    const [before, after] = $$('.fit-sheet', dialog)
    paintPreview(before, ui.doc)
    paintPreview(after, { ...ui.doc, style: next })
    $('[data-act="applyFit"]', dialog).onclick = () => {
      dialog.close()
      modify(() => (ui.doc.style = next))
      viewport.scrollTop = 0
      toast('已适配一页，可撤销')
    }
  }
  function layoutDocument(t) {
    const style = {
      ...ui.doc.style,
      template: t.key,
      color: ui.doc.style.template === t.key ? ui.doc.style.color : t.color,
    }
    return { ...ui.doc, style }
  }
  Object.assign(actions, {
    applyLayout(t) {
      enterEditor()
      if (isPreview()) togglePreview()
      const next = layoutDocument(t)
      if (t.key !== ui.doc.style.template) modify(() => (ui.doc.style = next.style))
      if (!blocks(ui.doc).length) openPanel('edit', 'basic')
      toast('当前版式 · ' + t.layout)
    },
    blankTemplate(t) {
      loadFile(blankStructure(roleExample(t.key)))
    },
    useExample(t) {
      loadFile(roleExample(t.key))
    },
  })

  // Blank workspace and reusable layouts deliberately omit all personal values.
  const structureStore = 'zhishangjian.structures.v1'
  function structures() {
    try {
      return JSON.parse(localStorage.getItem(structureStore) || '[]').map((v) => ({
        name: v.name,
        doc: parseDoc(v.doc),
      }))
    } catch {
      return []
    }
  }
  function saveStructures(list) {
    try {
      localStorage.setItem(structureStore, JSON.stringify(list))
      return true
    } catch {
      toast('浏览器空间不足，未能保存版式')
      return false
    }
  }
  function blankStructure(source = ui.doc) {
    const result = createDoc(false)
    result.style = { ...source.style }
    result.sections = source.sections.map((s) => ({ ...s, items: [blankItem()] }))
    result.person.more = source.person.more.map((v) => ({ key: v.key, value: '' }))
    return result
  }
  function blankCanvas() {
    return `<div class="blank-workspace">
      <button data-act="select" data-id="basic" class="starter-id">
        <span><strong>填写姓名和求职意向</strong><small>添加联系方式、个人主页或照片</small></span>
        <span class="id-add">${icon('user', 30)}</span>
      </button>
      ${ui.doc.sections
        .filter((s) => !s.hidden)
        .map(
          (s) => `<button class="starter-section" data-act="select" data-id="${s.id}">
        ${icon(kinds[s.kind][1], 20)}<b>${esc(s.name || kinds[s.kind][0])}</b><span></span>${icon('plus', 18)}填写</button>`,
        )
        .join('')}
      <button class="add" data-act="add">${icon('plus')}添加模块</button>
    </div>`
  }
  let builder
  function openBuilder() {
    delete document.body.dataset.drawer
    builder = { draft: createDoc(false), preset: -1, saved: structures() }
    builder.draft.style.template = 'plain'
    builder.draft.style.heading = 'left'
    modal(
      '自定义新建',
      `<p class="build-intro">先挑选需要的模块，再按想要的顺序排列。创建后可以随时修改。</p>
      <div class="build-presets"></div>
      <div class="build-cols">
        <div>
          <div class="between"><h3>选择模块</h3><button class="link" data-act="emptyBuild">全部取消</button></div>
          <div class="build-options"></div>
          <div class="build-extra"><input type="text" aria-label="自定义模块名称" maxlength="32" placeholder="自定义模块名称"><select aria-label="自定义模块类型"><option value="text">文本</option><option value="entry">多条经历</option><option value="tags">标签</option><option value="columns">双列清单</option></select><button class="btn" data-act="extraBuild">添加</button></div>
          <div class="build-visual"><h3>页头布局</h3><div class="head-options"></div></div>
          <div class="build-tone"><b>主题色</b><div class="colors"></div></div>
        </div>
        <div class="build-outline">
          <div class="between"><h3>简历顺序</h3><span>上移或下移调整</span></div>
          <div class="outline-list"></div>
        </div>
      </div>`,
      '<button class="btn blue" data-act="finishBuild">创建空白简历' + icon('arrow', 16) + '</button>',
      'builder',
    )
    $('.build-extra input').onkeydown = (e) => {
      if (e.key === 'Enter' && !e.isComposing) {
        e.preventDefault()
        actions.extraBuild()
      }
    }
    drawBuilder()
  }
  function drawBuilder() {
    const { draft, saved, preset } = builder
    const modules = draft.sections
    const maxed = modules.length >= 40
    $('.build-extra button').disabled = maxed
    $('.build-extra input').disabled = maxed
    $('.build-extra input').placeholder = maxed ? '最多添加 40 个模块' : '自定义模块名称'
    $('.build-presets').innerHTML = saved.length
      ? `<label>我的版式<select data-presets>
      <option value="-1">从零搭建</option>${saved.map((v, i) => `<option value="${i}" ${preset === i ? 'selected' : ''}>${esc(v.name)}</option>`).join('')}</select></label>
      ${preset >= 0 ? '<button class="link" data-act="removeStructure">删除此版式</button>' : ''}`
      : ''
    const presets = $('[data-presets]')
    if (presets)
      presets.onchange = () => {
        const i = +presets.value
        builder.preset = i
        builder.draft = i < 0 ? createDoc(false) : structuredClone(saved[i].doc)
        if (i < 0) Object.assign(builder.draft.style, { template: 'plain', heading: 'left' })
        drawBuilder()
      }
    $('.build-options').innerHTML = Object.entries(kinds)
      .filter(([k]) => !['basic', 'custom'].includes(k))
      .map(([k, [label, symbol]]) => {
        const selected = modules.some((s) => s.kind === k)
        return `<button data-act="toggleBuild" ${maxed && !selected ? 'disabled' : ''} data-type="${k}" aria-pressed="${selected}">${icon(symbol, 16)}${label}${selected ? icon('check', 13) : ''}</button>`
      })
      .join('')
    $('.outline-list').innerHTML =
      `<div class="outline-item fixed">${icon('user', 16)}<b>基本信息</b><small>固定</small></div>` +
      modules
        .map(
          (s, i) => `<div class="outline-item" data-n="${i}">
      ${icon(kinds[s.kind][1], 16)}<b>${esc(s.name || kinds[s.kind][0])}</b>
      ${button('buildUp', 'up', '上移', i ? '' : 'disabled') + button('buildDown', 'down', '下移', i === modules.length - 1 ? 'disabled' : '') + button('buildRemove', 'x', '移除模块')}
    </div>`,
        )
        .join('')
    const headOptions = { left: '左对齐', center: '居中', band: '色块' }
    $('.head-options').innerHTML = Object.entries(headOptions)
      .map(
        ([
          k,
          label,
        ]) => `<button data-act="headBuild" data-head="${k}" aria-pressed="${draft.style.heading === k || (draft.style.heading === 'auto' && preset < 0 && k === 'left')}">
      <span class="head-sample ${k}"><i></i><i></i><i></i></span>${label}</button>`,
      )
      .join('')
    const colors = palette.includes(draft.style.color) ? palette : [...palette, draft.style.color]
    $('.build-tone .colors').innerHTML = colors
      .map(
        (c, i) =>
          `<button aria-label="${['蓝色', '深灰', '青色', '绿色', '紫色', '橙色', '红色', '保存的颜色'][i]}" data-act="colorBuild" data-color="${c}" style="--c:${c}" class="color" aria-pressed="${draft.style.color === c}">${draft.style.color === c ? icon('check', 15) : ''}</button>`,
      )
      .join('')
    dialog.style.setProperty('--builder-color', draft.style.color)
  }
  function moveBuilding(btn, delta) {
    const i = Number(btn.parentElement.dataset.n),
      modules = builder.draft.sections
    if (delta === 0) modules.splice(i, 1)
    else modules.splice(i + delta, 0, ...modules.splice(i, 1))
    drawBuilder()
    $('.outline-list [data-n="' + (i + delta) + '"]')?.scrollIntoView({ block: 'nearest' })
  }
  function customModuleDialog() {
    modal(
      '自定义模块',
      field('模块名称', '', 'customName', 32, '例如 开源贡献、讲座分享') +
        `<div class="type-list">
        <label><input type="radio" name="module-type" value="text" checked><span>自由文本<small>段落、项目符号或编号列表</small></span></label>
        <label><input type="radio" name="module-type" value="entry"><span>多条经历<small>标题、副标题、时间、链接和描述</small></span></label>
        <label><input type="radio" name="module-type" value="tags"><span>技能标签<small>每行一个标签，自动换行</small></span></label>
        <label><input type="radio" name="module-type" value="columns"><span>双列清单<small>每行一项，左右并排</small></span></label>
      </div>`,
      '<button class="btn blue" data-act="finishModule">添加模块</button>',
    )
    $('input', dialog).focus()
    $('input', dialog).onkeydown = (e) => {
      if (e.key === 'Enter' && !e.isComposing) actions.finishModule()
    }
  }
  function newCustom(name, type) {
    const s = makeSection('custom', newKey())
    s.name = name
    s.repeated = type === 'entry'
    s.format = type === 'text' ? 'paragraph' : s.repeated ? 'list' : type
    return s
  }
  function formatSelected(input, marker) {
    let a = input.selectionStart,
      b = input.selectionEnd
    if (a === b) {
      toast('请先选中要设置格式的文字')
      input.focus()
      return
    }
    const value = input.value
    if (a >= 2 && value.slice(a - 2, a) === marker && value.slice(b, b + 2) === marker) {
      a -= 2
      b += 2
    }
    const original = value.slice(a, b)
    const lines = original.split('\n')
    const clean = lines.every((s) => !s.trim() || (s.startsWith(marker) && s.endsWith(marker)))
    const result = lines.map((s) => (!s.trim() ? s : clean ? s.slice(2, -2) : marker + s + marker)).join('\n')
    if (value.length + result.length - original.length > input.maxLength) return toast('文字超过长度限制')
    lastInput = null
    input.setRangeText(result, a, b, 'select')
    input.dispatchEvent(new Event('input', { bubbles: true }))
    lastInput = null
    input.focus({ preventScroll: true })
  }
  Object.assign(actions, {
    saveStructure() {
      promptText('保存为个人版式', '版式名称', ui.doc.title.slice(0, 24) + ' · 版式', (name) => {
        const list = structures()
        if (list.some((v) => v.name === name)) return toast('已有同名版式，请换个名字')
        list.push({ name, doc: blankStructure() })
        if (saveStructures(list)) toast('已保存结构和样式，可在「自定义新建」使用')
      })
      $('.field', dialog).insertAdjacentHTML(
        'afterend',
        '<p class="footnote">保存模块顺序、字段名称和样式。个人资料、照片和经历内容会留空。</p>',
      )
    },
    removeStructure() {
      const btn = $('[data-act="removeStructure"]', dialog)
      if (!btn.dataset.confirm) {
        btn.dataset.confirm = 'yes'
        btn.textContent = '确认删除'
        return
      }
      const list = builder.saved.filter((_, i) => i !== builder.preset)
      if (saveStructures(list)) {
        builder.saved = list
        builder.preset = -1
        drawBuilder()
      }
    },
    toggleBuild(btn) {
      const key = btn.dataset.type
      const modules = builder.draft.sections
      if (modules.some((s) => s.kind === key)) builder.draft.sections = modules.filter((s) => s.kind !== key)
      else if (modules.length < 40) modules.push(makeSection(key, newKey()))
      drawBuilder()
    },
    emptyBuild() {
      builder.draft.sections = []
      drawBuilder()
    },
    buildRemove(btn) {
      moveBuilding(btn, 0)
    },
    buildUp(btn) {
      moveBuilding(btn, -1)
    },
    buildDown(btn) {
      moveBuilding(btn, 1)
    },
    extraBuild() {
      const input = $('.build-extra input')
      if (!input.value.trim()) {
        input.focus()
        return
      }
      if (builder.draft.sections.length >= 40) return
      builder.draft.sections.push(newCustom(input.value.trim(), $('.build-extra select').value))
      input.value = ''
      drawBuilder()
      $('.outline-list').scrollTop = $('.outline-list').scrollHeight
    },
    headBuild(btn) {
      builder.draft.style.heading = btn.dataset.head
      drawBuilder()
    },
    colorBuild(btn) {
      builder.draft.style.color = btn.dataset.color
      drawBuilder()
    },
    finishBuild() {
      if ($('.build-extra input').value.trim()) actions.extraBuild()
      loadFile(builder.draft)
      if (toRaw(ui.doc) === builder.draft && !matchMedia('(max-width:850px)').matches)
        focusField({ id: 'basic', key: 'name' })
    },
    finishModule() {
      const name = $('input', dialog).value.trim()
      if (!name) {
        $('input', dialog).focus()
        return
      }
      const section = newCustom(name, $('[name="module-type"]:checked', dialog).value)
      dialog.close()
      if (ui.doc.sections.length >= 40) return toast('最多可添加 40 个模块')
      modify(() => {
        ui.doc.sections.push(section)
        ui.active = section.id
        ui.mode = 'edit'
      })
      focusField({ id: ui.active, index: 0, key: section.repeated ? 'title' : 'text' })
    },
    formatText(btn) {
      formatSelected($('textarea', btn.closest('.item')), btn.dataset.marker)
    },
    renameLabels() {
      const s = currentSection(),
        [a, b] = itemLabels(s)
      modal(
        '修改字段名',
        field('主标题字段', a, 'first', 40) + field('副标题字段', b, 'second', 40),
        '<button class="btn blue" data-act="finishLabels">保存</button>',
      )
    },
    finishLabels() {
      const s = currentSection()
      const [a, b] = $$('input', dialog).map((el) => el.value.trim())
      dialog.close()
      modify(() => {
        s.mainLabel = a
        s.subLabel = b
      })
    },
    structureItem() {
      modify(() => (currentSection().repeated = true))
      actions.renameLabels()
    },
    duplicateItem(btn) {
      const i = +btn.closest('.item').dataset.index
      const items = currentSection().items
      if (items.length >= 40) return toast('单个模块最多添加 40 条经历')
      modify(() => items.splice(i + 1, 0, structuredClone(toRaw(items[i]))))
      focusField({ id: ui.active, index: i + 1, key: 'title' })
    },
    duplicateSection() {
      if (ui.doc.sections.length >= 40) return toast('最多可添加 40 个模块')
      const s = currentSection()
      const copy = {
        ...structuredClone(toRaw(s)),
        id: newKey(),
        name: (s.name || kinds[s.kind][0]).slice(0, 26) + ' · 副本',
      }
      modify(() => {
        ui.doc.sections.splice(ui.doc.sections.indexOf(s) + 1, 0, copy)
        ui.active = copy.id
      })
      focusField({ id: ui.active, key: 'name' })
    },
  })

  function onSite() {
    return ui.page !== 'editor'
  }
  actions.agent = () => { location.hash = '#agent' }
  actions.openDraft = (id) => {
    if (!ui.saved && !ui.starting) return storageHelp()
    const saved = shelf.load(id)
    if (saved) activate(saved)
    else toast('未找到已保存的简历')
  }
  function enterEditor() {
    if (!editorRoute()) history.pushState(null, '', '#editor')
    ui.page = 'editor'
    ui.entries = []
    document.title = '纸上见 · 在线简历编辑器'
    syncFileInfo()
  }
  function editorRoute() {
    return location.hash === '#editor' || (!location.hash && location.pathname === '/editor')
  }
  function route() {
    dialog.close()
    closeMenu()
    delete document.body.dataset.drawer
    if (editorRoute()) return enterEditor()
    if (isPreview()) togglePreview()
    ui.toast = ''
    const fromEditor = ui.page === 'editor'
    ui.page = /^#templates(?:\/|$)/.test(location.hash)
      ? 'templates'
      : location.hash === '#resumes'
        ? 'resumes'
        : location.hash === '#agent' ? 'agent' : 'home'
    ui.routeKey++
    ui.fromEditor = history.state?.fromEditor ?? fromEditor
    ui.entries = []
    if (ui.page === 'resumes') showLibrary()
    document.title =
      '纸上见 · ' + { home: '在线简历制作', templates: '简历模板库', resumes: '我的简历', agent: 'AI 工作台' }[ui.page]
    if (location.hash === '#new') {
      history.replaceState(null, '', '#home')
      openBuilder()
    }
  }
  watch(
    () => [ui.page, ui.preview, ui.saved, ui.starting, ui.dark],
    () => {
      for (const [key, value] of Object.entries({
        site: onSite(),
        preview: ui.preview,
        'save-error': !ui.saved,
        starting: ui.starting,
        'desk-dark': ui.dark,
      }))
        document.body.classList.toggle(key, value)
    },
    { immediate: true, flush: 'sync' },
  )
  watch(
    [() => ui.page, () => ui.preview, () => ui.doc],
    () => {
      if (onSite()) sheets.replaceChildren()
      else drawPaper()
    },
    { deep: true, flush: 'post' },
  )
  watch(() => ui.active, markActivePiece, { flush: 'post' })
  let observer
  const listeners = new AbortController()
  function listen(target, name, fn) {
    target.addEventListener(name, fn, { signal: listeners.signal })
  }
  onMounted(() => {
    panel = $('#panel')
    dialog = $('#dialog')
    viewport = $('#viewport')
    sheets = $('#sheets')
    bindDrag()
    observer = new ResizeObserver(resizeSheet)
    observer.observe(viewport)
    for (const width of [850, 1100])
      listen(matchMedia('(max-width:' + width + 'px)'), 'change', actions.closePanel)
    listen(document, 'click', (e) => {
      if (!e.target.closest('#doc')) closeMenu()
    })
    listen(document, 'keydown', keydown)
    listen(window, 'hashchange', route)
    listen(window, 'resize', () => $$('#versionPaper,.fit-sheet').forEach(previewScale))
    route()
  })
  onBeforeUnmount(() => {
    listeners.abort()
    observer?.disconnect()
    clearTimeout(toastTimer)
  })
  return {
    ui,
    actions,
    stack,
    future,
    issues,
    currentSection,
    handleDialog,
    readPhoto,
    readBackup,
    statusClick,
    inputValue,
    isSample,
    finishInput,
    reveal,
    paperClick,
    updateCount,
  }
}
