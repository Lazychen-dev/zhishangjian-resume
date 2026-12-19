<script setup>
import { computed, inject, nextTick, onMounted, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { catalog, roleExample } from '../model.js'
import { blocks } from '../paper.js'
import PaperPreview from './PaperPreview.vue'
import TemplateActions from './TemplateActions.vue'
import TemplateMode from './TemplateMode.vue'
import ProfilePage from './ProfilePage.vue'
import { loadProfile } from './profile.js'
const { ui } = inject('workspace')
const filters = [
  '全部',
  'Java',
  '后端开发',
  '前端开发',
  'AI应用开发',
  '大模型算法',
  'Go',
  'C++',
  '嵌入式',
  '测试开发',
  'Python',
  '数据分析',
  '产品经理',
  '运营',
  '设计',
  '大学生',
]
const stages = ['全部', '校招', '实习', '社招']
const pageSize = 8
const groups = [
  { key: 'stage', label: '求职阶段', values: stages },
  { key: 'tag', label: '岗位方向', values: filters },
]
const saved = history.state || {}
const fresh = ui.starting && !ui.fromEditor
const hasResume = !ui.starting && !!blocks(ui.doc).length
const profile = ref(null)
const editing = ref(false)
const profileDialog = ref(null)
function readProfile() {
  try {
    profile.value = loadProfile()
  } catch {
    profile.value = null
  }
}
readProfile()
const defaults = { stage: '全部', tag: '全部', query: '', page: 1 }
const browse = reactive({
  ...defaults,
  ...saved,
  fromEditor: ui.fromEditor,
  own: !!(hasResume || profile.value) && (saved.own ?? (ui.fromEditor && hasResume)),
  useProfile: !!profile.value && (!hasResume || (saved.useProfile ?? !ui.fromEditor)),
})
const usingProfile = computed(() => browse.own && browse.useProfile && !!profile.value)
const content = computed(() => usingProfile.value ? profile.value : ui.doc)
const modeProps = computed(() => ({
  hasResume, hasProfile: !!profile.value, usingProfile: usingProfile.value,
}))
async function editProfile() {
  editing.value = true
  await nextTick()
  profileDialog.value.showModal()
  profileDialog.value.scrollTop = 0
}
function finishProfile() {
  editing.value = false
  readProfile()
  browse.useProfile = !!profile.value
  browse.own = !!profile.value || (browse.own && hasResume)
}
const scroll = ref(null)
const search = ref(null)
const pages = reactive({})
const selected = ref(location.hash.split('/')[1])
const matches = computed(matchingTemplates)
const last = computed(() => Math.ceil(matches.value.length / pageSize))
const index = computed(() => matches.value.findIndex((t) => t.key === selected.value))
const detail = computed(() => matches.value[index.value])
const batch = computed(() => matches.value.slice((browse.page - 1) * pageSize, browse.page * pageSize))
const previews = computed(() =>
  Object.fromEntries(
    (detail.value ? [detail.value] : batch.value).map((t) => [
      t.key,
      browse.own
        ? {
            ...content.value,
            style: {
              ...content.value.style,
              template: t.key,
              color: t.key === content.value.style.template ? content.value.style.color : t.color,
            },
          }
        : roleExample(t.key),
    ]),
  ),
)
function setFilter(key, value) {
  browse[key] = value
  browse.page = 1
}

function matchingTemplates() {
  const words = browse.query.normalize('NFKC').trim().toLowerCase().split(/\s+/)
  return catalog.filter((t) => {
    const search = [t.role, t.stage, ...t.tags, t.layout, t.skills, t.description, t.project, t.team]
      .join(' ')
      .toLowerCase()
    return (
      (browse.stage === '全部' || browse.stage === t.stage) &&
      (browse.tag === '全部' || t.tags.includes(browse.tag)) &&
      words.every((word) => search.includes(word) || search.replace(/\s/g, '').includes(word))
    )
  })
}
function remember(extra = {}) {
  const { stage, tag, query, page, own, useProfile, fromEditor } = browse
  history.replaceState(
    { stage, tag, query, page, own, useProfile, fromEditor, ...extra },
    '',
    detail.value ? '#templates/' + detail.value.key : '#templates',
  )
}
function show(t, push = false) {
  if (!t) return
  if (push) {
    remember({ top: scroll.value.scrollTop, focusKey: t.key })
    history.pushState({ fromList: true }, '', '#templates/' + t.key)
  }
  selected.value = t.key
  document.title = '纸上见 · ' + t.role + t.stage + '简历模板'
  remember({ fromList: history.state?.fromList })
  nextTick(() => document.querySelector('.cat-detail h3')?.focus({ preventScroll: true }))
}
function back() {
  if (history.state?.fromList) history.back()
  else location.hash = 'templates'
}
function keyboard(e) {
  if (e.isComposing || document.querySelector('dialog[open]') || e.target.matches('input,textarea,select'))
    return
  if (detail.value) {
    if (e.key === 'Escape') back()
    if (e.key === 'ArrowLeft') show(matches.value[index.value - 1])
    if (e.key === 'ArrowRight') show(matches.value[index.value + 1])
  } else if (e.key === '/') {
    e.preventDefault()
    search.value.focus()
  }
}
watch(browse, () => {
  remember(detail.value ? { fromList: history.state?.fromList } : {})
})
watch(() => [browse.stage, browse.tag, browse.query, browse.page].join('\n'), () => {
  if (scroll.value) scroll.value.scrollTop = 0
})
onMounted(() => {
  document.addEventListener('keydown', keyboard)
  if (detail.value) return show(detail.value)
  remember({ top: saved.top, focusKey: saved.focusKey })
  scroll.value.scrollTop = saved.top || 0
  if (saved.focusKey)
    Array.from(scroll.value.querySelectorAll('.cat-cover'))
      .find((el) => el.dataset.key === saved.focusKey)
      ?.focus({ preventScroll: true })
})
onBeforeUnmount(() => document.removeEventListener('keydown', keyboard))
</script>

<template>
  <div id="catalog" role="main" aria-label="简历模板库">
    <div v-if="!detail" ref="scroll" class="cat-scroll">
      <header class="cat-hero">
        <div class="home-width cat-hero-inner">
          <div class="cat-hero-copy">
            <span class="eyebrow">TEMPLATE LIBRARY</span>
            <h1 tabindex="-1">简历模板库</h1>
            <p>点击「我的内容」填写或使用个人中心的资料，直接对比不同版式。</p>
          </div>
          <label class="cat-search">
            <Icon name="search" />
            <input
              v-model="browse.query"
              ref="search"
              @input="browse.page = 1"
              type="search"
              aria-label="搜索模板"
              placeholder="搜索岗位、技能或模板名…"
              maxlength="100"
            />
            <kbd aria-hidden="true">/</kbd>
          </label>
        </div>
      </header>
      <div class="cat-filters">
        <div class="home-width">
          <div
            v-for="group in groups"
            :key="group.key"
            class="catalog-filter"
            role="group"
            :aria-label="group.label"
          >
            <b>{{ group.label }}</b>
            <div>
              <button
                v-for="tag in group.values"
                :key="tag"
                :data-filter="group.key"
                :data-value="tag"
                data-act="filterCatalog"
                :aria-pressed="tag === browse[group.key]"
                @click="setFilter(group.key, tag)"
              >
                {{ tag }}
              </button>
            </div>
          </div>
        </div>
      </div>
      <div class="home-width cat-body">
        <div class="cat-count">
          <strong role="status"
            >共 <b>{{ matches.length }}</b> 套模板</strong
          >
          <button
            v-if="browse.tag !== '全部' || browse.stage !== '全部' || browse.query"
            class="link"
            data-act="resetCatalog"
            @click="Object.assign(browse, defaults)"
          >
            清空筛选
          </button>
          <TemplateMode v-model="browse.own" v-bind="modeProps" @edit="editProfile"
            @switch-source="browse.useProfile = !browse.useProfile" />
        </div>
        <div class="cat-grid">
          <article v-for="t in batch" :key="t.key" class="cat-card" :style="{ '--tone': t.color }">
            <button
              class="cat-cover"
              :data-key="t.key"
              data-act="inspectTemplate"
              :aria-label="'放大预览' + t.role + t.stage + '模板'"
              :title="t.layout + ' · ' + (pages[t.key] || 1) + ' 页'"
              @click="show(t, true)"
            >
              <PaperPreview
                class="cat-preview"
                :resume="previews[t.key]"
                first-only
                @pages="pages[t.key] = $event"
              />
              <span v-if="pages[t.key] > 1" class="cat-total">{{ pages[t.key] }} 页</span>
              <span class="enlarge"><Icon name="eye" :size="16" />放大预览</span>
            </button>
            <div class="cat-info">
              <h3>
                {{ t.role }}<span>{{ t.stage }}</span>
              </h3>
              <div class="cat-meta-line">
                <i></i><span>{{ t.layout }}</span>
              </div>
              <p>{{ t.description }}</p>
              <TemplateActions :item="t" :own="browse.own" :fresh="fresh"
                :profile-preview="usingProfile ? previews[t.key] : null" />
            </div>
          </article>
          <div v-if="!matches.length" class="cat-empty">
            <Icon name="search" :size="30" />
            <h3>没有匹配的模板</h3>
            <p>换个关键词，或试试其他求职阶段。</p>
            <button data-act="resetCatalog" class="btn" @click="Object.assign(browse, defaults)">
              查看全部模板
            </button>
          </div>
        </div>
        <nav v-if="last > 1" class="cat-pages" aria-label="模板分页">
          <button
            data-act="catalogPage"
            :data-n="browse.page - 1"
            aria-label="上一页"
            :disabled="browse.page === 1"
            @click="browse.page--"
          >
            <Icon name="left" :size="16" />
          </button>
          <button
            v-for="n in last"
            :key="n"
            data-act="catalogPage"
            :data-n="n"
            :aria-current="browse.page === n ? 'page' : null"
            @click="browse.page = n"
          >
            {{ n }}
          </button>
          <button
            data-act="catalogPage"
            :data-n="browse.page + 1"
            aria-label="下一页"
            :disabled="browse.page === last"
            @click="browse.page++"
          >
            <Icon name="right" :size="16" />
          </button>
        </nav>
      </div>
    </div>
    <div v-else class="cat-detail">
      <header class="cat-header">
        <button data-act="backCatalog" @click="back"><Icon name="left" :size="16" />返回模板库</button>
        <div class="cat-browse">
          <button
            class="ico"
            data-act="previousTemplate"
            aria-label="上一套"
            :disabled="index === 0"
            @click="show(matches[index - 1])"
          >
            <Icon name="left" :size="17" />
          </button>
          <span>{{ index + 1 }} / {{ matches.length }}</span>
          <button
            class="ico"
            data-act="nextTemplate"
            aria-label="下一套"
            :disabled="index === matches.length - 1"
            @click="show(matches[index + 1])"
          >
            <Icon name="right" :size="17" />
          </button>
        </div>
      </header>
      <div class="cat-detail-stage" :style="{ '--tone': detail.color }">
        <div class="cat-compare">
          <div class="cat-large-area">
            <PaperPreview
              class="cat-large"
              :resume="previews[detail.key]"
              @pages="pages[detail.key] = $event"
            />
          </div>
          <div class="cat-info">
            <h3 tabindex="-1">{{ detail.role }} · {{ detail.stage }}</h3>
            <div class="cat-tags">
              <span>{{ detail.stage }}</span
              ><span v-for="tag in detail.tags.slice(0, 3)" :key="tag">{{ tag }}</span>
            </div>
            <p>{{ detail.description }}</p>
            <TemplateMode v-model="browse.own" v-bind="modeProps" @edit="editProfile"
              @switch-source="browse.useProfile = !browse.useProfile" />
            <div class="layout-caption">
              <i></i><span>{{ detail.layout }} · A4 · {{ pages[detail.key] || 1 }} 页</span>
            </div>
            <TemplateActions :item="detail" :own="browse.own" :fresh="fresh"
              :profile-preview="usingProfile ? previews[detail.key] : null" />
            <small v-if="usingProfile">用个人中心的资料新建一份简历，之后可以独立编辑。</small>
            <small v-else>{{
              fresh
                ? '从空白新建仅使用模板版式。用示例新建会带入示例内容，投递前请按实际情况修改。'
                : '只换版式会保留当前文字和照片，可撤销。用示例新建会单独保存一份简历。'
            }}</small>
          </div>
        </div>
      </div>
    </div>
    <dialog ref="profileDialog" class="cat-profile-dialog" aria-label="填写我的内容" @close="finishProfile">
      <ProfilePage v-if="editing" in-gallery @finish="profileDialog.close()" />
    </dialog>
  </div>
</template>
