<script setup>
import { computed, inject, onActivated, onDeactivated, reactive, ref } from 'vue'
import { catalog, createDoc, parseDoc, sampleIssues, shelf } from '../model.js'
import { directionPrompt, directionTask } from './agentDirections.js'
import { connect } from './agentConnection.js'
import { draftTool } from './agentDrafts.js'
import { loadProfile } from './profile.js'
import PaperPreview from './PaperPreview.vue'

const { ui, actions } = inject('workspace')
const available = ['127.0.0.1', 'localhost'].includes(location.hostname) && location.protocol === 'http:'
const endpoint = location.origin + '/mcp'
const sources = ref([])
const sourceId = ref('')
const source = ref(createDoc(false))
const profile = ref(null)
const fromProfile = computed(() => sourceId.value === 'profile')
const notes = ref('')
const directions = ref([])
const jobs = ref([])
const customRole = ref('')
const shortcuts = ['AI 应用开发', 'Java 后端开发', '全栈开发', '软件测试', '前端开发']
const roleChoices = computed(() => [...new Set([...shortcuts, ...directions.value])])

function toggleRole(role) {
  directions.value = directions.value.includes(role)
    ? directions.value.filter(r => r !== role)
    : [...directions.value, role]
}

function addRole() {
  const role = customRole.value.trim()
  if (role && !directions.value.includes(role)) toggleRole(role)
  customRole.value = ''
}
const warning = ref('')
const drafts = reactive([])
const enabled = ref(false)
const ai = reactive({ baseUrl: 'https://api.openai.com/v1', key: '', model: 'gpt-4o-mini', prompt: '' })
const states = reactive({
  ai: { busy: false, status: '', error: '', text: '' },
  mcp: { busy: false, status: '', error: '', token: '' },
})
const controllers = {}
const locked = computed(() => states.ai.busy || states.mcp.busy)
const activity = {
  get_profile: '已读取经历', list_templates: '正在参考岗位模板', create_resume: '已新建草稿',
  list_resumes: '正在查看草稿列表', get_resume: '正在查看草稿',
  update_section: '已更新内容', check_layout: '已检查分页',
}
const copied = ref(false)
const focus = ref('')
const visible = computed(() => drafts.filter(d => !focus.value || d.id === focus.value))
const sample = computed(() => sampleIssues(source.value, true).length > 0)
let aiGroup = crypto.randomUUID()

function selectSource() {
  directions.value = []
  jobs.value = []
  customRole.value = ''
  states.ai.status = states.ai.error = states.ai.text = ''
  aiGroup = crypto.randomUUID()
  warning.value = ''
  source.value = createDoc(false)
  try {
    if (fromProfile.value) source.value = parseDoc(profile.value)
    else if (sourceId.value) source.value = shelf.load(sourceId.value, false).content
  } catch {
    sourceId.value = ''
    warning.value = '读取失败，请选择其他简历。'
  }
}
onActivated(() => {
  profile.value = null
  sourceId.value = ''
  source.value = createDoc(false)
  try {
    sources.value = shelf.list()
    profile.value = loadProfile()
    if (profile.value) sourceId.value = 'profile'
    else if (sources.value.some(s => s.id === ui.fileId)) sourceId.value = ui.fileId
    selectSource()
  } catch {
    warning.value = '浏览器存储不可用，请先在下方填写经历。'
  }
})

function stop(kind) {
  if (kind === 'ai') {
    for (const job of jobs.value)
      if (['等待中', '生成中'].includes(job.status)) job.status = '已停止'
  }
  controllers[kind]?.abort()
  delete controllers[kind]
  const state = states[kind]
  state.busy = false
  state.status = kind === 'ai' ? '已停止' : ''
  if (kind === 'mcp') state.token = ''
}

function toggleAI() {
  enabled.value = !enabled.value
  if (!enabled.value) {
    stop('ai')
    ai.key = ''
    states.ai.status = ''
  }
}

onDeactivated(() => {
  if (enabled.value) toggleAI()
  stop('mcp')
})

async function start(kind, retry = null) {
  const state = states[kind]
  if (state.busy || !available || sample.value || (kind === 'mcp' && fromProfile.value)) return
  const batchMode = kind === 'ai' && fromProfile.value && (retry || directions.value.length)
  const controller = controllers[kind] = new AbortController()
  state.busy = true
  state.status = '正在连接…'
  state.error = ''
  if (kind === 'ai') state.text = ''
  copied.value = false
  focus.value = ''
  try {
    if (fromProfile.value) {
      const latest = loadProfile()
      if (!latest) throw Error('未找到个人资料，请重新选择资料来源。')
      source.value = latest
    }
    const input = parseDoc(source.value)
    const extra = notes.value
    if (!batchMode) {
      if (kind === 'ai') jobs.value = []
      await runRequest(kind, controller.signal, input, extra)
      return
    }
    if (!retry) {
      if (directions.value.length + drafts.length > 12)
        throw Error('临时草稿最多 12 份，请先保存并移除部分草稿。')
      jobs.value = directions.value.map(role => ({ role, status: '等待中', id: '', result: '' }))
    }
    const queue = retry ? [retry] : jobs.value
    for (const job of queue) {
      controller.signal.throwIfAborted()
      job.status = '生成中'
      job.result = ''
      state.status = '正在生成 · ' + job.role
      state.text = ''
      try {
        await runRequest(kind, controller.signal, input, extra, job)
        controller.signal.throwIfAborted()
        job.status = '已生成'
        job.result = state.text
      } catch (error) {
        if (controller.signal.aborted) throw error
        job.status = '待重试'
        job.result = error.message + (state.text ? '\n' + state.text : '')
      }
      state.text = ''
    }
    const count = jobs.value.filter(job => job.status === '已生成').length
    state.status = '已生成 ' + count + ' / ' + jobs.value.length + ' 份' +
      (count === jobs.value.length ? '，请核对后保存' : '，未完成的方向可单独重试')
  } catch (error) {
    if (!controller.signal.aborted) state.error = error.message || '连接失败，请检查本机服务。'
  } finally {
    if (controllers[kind] === controller) {
      delete controllers[kind]
      state.busy = false
      if (state.error) state.status = ''
      if (kind === 'mcp') state.token = ''
    }
  }
}

async function runRequest(kind, signal, input, extra, job) {
  const state = states[kind]
  const group = kind === 'ai' ? aiGroup : crypto.randomUUID()
  const config = kind === 'ai' ? { ...ai } : {}
  if (job) config.prompt = directionPrompt(job.role, ai.prompt)
  const task = job && directionTask(job, drafts, group, input, extra)
  let changes = 0
  await connect(kind, config, signal, message => {
    if (message.type === 'connected') {
      if (kind === 'mcp') state.token = message.token
      if (!job) state.status = kind === 'ai' ? '正在分析岗位与资料…' : '已开启，等待客户端调用'
    } else if (message.type === 'tool') {
      const result = task ? task.call(message.name, message.args)
        : draftTool(drafts, group, input, extra, message.name, message.args)
      state.status = (job ? job.role + ' · ' : '') + activity[message.name]
      if (['create_resume', 'update_section'].includes(message.name)) changes++
      if (message.name === 'check_layout') {
        const draft = drafts.find(d => d.id === message.args.id)
        if (draft) draft.review = result.issues
      }
      if (message.name === 'get_profile' && fromProfile.value && kind === 'ai') {
        result.city = input.person.city
        result.years = input.person.years
      }
      return result
    } else if (message.type === 'review') {
      state.text = ''
      state.status = '发现重复正文，正在按岗位复核…'
    } else if (message.type === 'text') state.text += message.text
    else if (message.type === 'error') throw Error(message.text)
    else if (message.type === 'done' && !job) {
      state.status = changes ? '生成结束，请核对后保存' : '本次未修改草稿'
      if (!changes && !state.text) state.error = '模型未返回内容，请检查是否支持流式工具调用。'
    }
  })
  signal.throwIfAborted()
  task?.verify()
}

async function copyConfig() {
  const config = { mcpServers: { zhishangjian: {
    type: 'http', url: endpoint, headers: { Authorization: 'Bearer ' + states.mcp.token },
  } } }
  try {
    await navigator.clipboard.writeText(JSON.stringify(config, null, 2))
    copied.value = true
  } catch {
    states.mcp.error = '复制失败，请手动复制地址和令牌。'
  }
}

function save(draft) {
  warning.value = ''
  try {
    draft.savedId = shelf.create(parseDoc(draft.doc)).id
    ui.count = shelf.count()
    sources.value = shelf.list()
  } catch {
    warning.value = '保存失败，浏览器空间可能不足。请保留此页并清理空间后重试。'
  }
}
function remove(draft) {
  if (!draft.savedId && !confirm('移除这份未保存的草稿？')) return
  drafts.splice(drafts.indexOf(draft), 1)
  if (jobs.value.some(job => job.id === draft.id)) {
    jobs.value = jobs.value.filter(job => job.id !== draft.id)
    states.ai.status = ''
  }
  focus.value = ''
}
</script>

<template>
  <div id="agent" role="main">
    <div class="home-width">
      <div class="agent-intro">
        <h1>AI 工作台</h1>
        <p>选一份经历，按不同岗位制作简历。原稿会保留，满意后再保存副本。</p>
      </div>
      <p v-if="!available" class="agent-alert">请运行 npm start 并从纸上见本机地址打开工作台。离线版可继续手动编辑。</p>
      <div class="agent-grid">
        <div class="agent-controls">
          <section>
            <div class="between">
              <h2><Icon name="folder" />个人资料</h2>
              <a v-if="!locked" href="#profile" class="link">{{ profile ? '编辑个人资料' : '去个人中心填写' }}</a>
            </div>
            <label>简历来源
              <select v-model="sourceId" :disabled="locked" @change="selectSource">
                <option v-if="profile" value="profile">个人中心 · 我的资料</option>
                <option value="">从空白开始</option>
                <option v-for="file in sources" :key="file.id" :value="file.id">{{ file.title }}</option>
              </select>
            </label>
            <details :open="!fromProfile || !!notes">
              <summary>{{ fromProfile ? '本次补充经历（选填）' : '补充经历' }}</summary>
              <label><textarea aria-label="补充经历" v-model="notes" rows="3" maxlength="30000" :disabled="locked"
                placeholder="粘贴项目、实习和技能，或补充原简历没写的成果。" /></label>
            </details>
            <p v-if="sample" class="agent-alert">这份简历含模板示例。请先在编辑器替换虚构内容。</p>
            <p v-if="fromProfile">已载入个人中心，后续生成会自动复用。姓名、联系方式和照片只在本机填入。</p>
            <p v-else>开启后可读取求职意向、可见模块和补充经历。基本信息里的姓名、联系方式和照片留在浏览器。</p>
          </section>

          <section>
            <div class="between">
              <h2><Icon name="sparkles" />内置 AI</h2>
              <button class="agent-switch" role="switch" aria-label="内置 AI" :aria-checked="enabled"
                :disabled="!available" @click="toggleAI"></button>
            </div>
            <p v-if="!enabled">连接支持流式工具调用的 OpenAI Chat 兼容模型。</p>
            <form v-else @submit.prevent="addRole(); start('ai')">
              <fieldset class="direction-picker" v-if="fromProfile" :disabled="states.ai.busy">
                <legend>选择岗位方向（可多选）</legend>
                <div class="direction-options">
                  <button type="button" v-for="role in roleChoices" :key="role"
                    :aria-pressed="directions.includes(role)" @click="toggleRole(role)">
                    <Icon v-if="directions.includes(role)" name="check" :size="14" />{{ role }}
                  </button>
                </div>
                <div class="direction-custom">
                  <input v-model="customRole" aria-label="其他岗位" list="agent-roles" maxlength="80"
                    placeholder="输入其他岗位名称" @keydown.enter.prevent="addRole" />
                  <datalist id="agent-roles"><option v-for="t in catalog" :key="t.key" :value="t.role" /></datalist>
                  <button class="btn" type="button" :disabled="!customRole.trim()" @click="addRole">添加</button>
                </div>
                <p v-if="directions.length">每个方向单独调用模型，依次生成 {{ directions.length }} 份简历。</p>
              </fieldset>
              <label>Base URL
                <input v-model.trim="ai.baseUrl" type="url" required :disabled="states.ai.busy" @input="ai.key = ''" />
              </label>
              <div class="agent-pair">
                <label>模型 ID<input v-model.trim="ai.model" required maxlength="200" :disabled="states.ai.busy" /></label>
                <label>API Key<input v-model.trim="ai.key" type="password" required autocomplete="off"
                  placeholder="仅本次使用" :disabled="states.ai.busy" /></label>
              </div>
              <label>生成要求或岗位描述
                <textarea v-model="ai.prompt" rows="3" :required="!directions.length && !customRole.trim()"
                  :maxlength="directions.length || customRole.trim() ? 23000 : 24000" :disabled="states.ai.busy"
                  :placeholder="directions.length ? '选填。可补充招聘要求或指定页数。' : '输入要求或粘贴招聘信息，也可以直接选择岗位。'" />
              </label>
              <p>生成时资料将发给所选模型。修改地址、关闭内置 AI 或离开工作台会清除密钥。</p>
              <button v-if="states.ai.busy" type="button" class="btn" @click="stop('ai')">停止生成</button>
              <button v-else type="submit" class="btn blue" :disabled="sample || (!directions.length && !customRole.trim() && !ai.prompt.trim())">
                <Icon name="sparkles" />{{ directions.length ? '生成 ' + directions.length + ' 份简历' : drafts.some(d => d.group === aiGroup) ? '继续生成' : '开始生成' }}
              </button>
              <p class="agent-status" role="status">{{ states.ai.status }}</p>
              <div v-for="job in jobs" :key="job.role" class="direction-job">
                <div class="between">
                  <strong>{{ job.role }}</strong><span>{{ job.status }}</span>
                  <button v-if="['待重试','已停止'].includes(job.status)" type="button" class="link"
                    :disabled="states.ai.busy || !ai.key || !ai.model || !ai.baseUrl"
                    :aria-label="'重试' + job.role" @click="start('ai', job)">重试</button>
                </div>
                <details v-if="job.result" :open="job.status === '待重试'">
                  <summary>{{ job.status === '待重试' ? '查看原因' : '查看生成说明' }}</summary>
                  <div class="agent-reply">{{ job.result }}</div>
                </details>
              </div>
              <p class="agent-alert" v-if="states.ai.error" role="alert">{{ states.ai.error }}</p>
              <div v-if="states.ai.text" class="agent-reply">{{ states.ai.text }}</div>
            </form>
          </section>

          <section>
            <div class="between">
              <h2><Icon name="code" />外部 Agent · MCP</h2>
              <button class="agent-switch" role="switch" aria-label="MCP" :aria-checked="states.mcp.busy"
                :disabled="!available || sample || fromProfile" @click="states.mcp.busy ? stop('mcp') : start('mcp')"></button>
            </div>
            <p v-if="fromProfile">个人中心仅供内置 AI 使用。连接外部 Agent 时，请选择已有简历或从空白开始。</p>
            <p v-else-if="!states.mcp.busy">允许本机 Agent 使用所选资料创建和更新草稿。离开工作台即断开。</p>
            <p v-else class="agent-status" role="status">{{ states.mcp.status }}</p>
            <template v-if="states.mcp.token">
              <label>Streamable HTTP<input readonly :value="endpoint" @focus="$event.target.select()" /></label>
              <label>Bearer 令牌<input readonly type="password" :value="states.mcp.token" @focus="$event.target.select()" /></label>
              <button class="btn" @click="copyConfig"><Icon name="copy" />{{ copied ? '已复制配置' : '复制 MCP 配置' }}</button>
              <p>配置含临时令牌，仅交给信任的客户端。每次重新开启都需更新令牌。</p>
            </template>
            <p class="agent-alert" v-if="states.mcp.error" role="alert">{{ states.mcp.error }}</p>
          </section>
        </div>
        <div class="agent-stage">
          <div class="between">
            <h2>实时预览 <small v-if="drafts.length">{{ drafts.length }} 份草稿</small></h2>
            <button v-if="focus" class="link" @click="focus = ''">并排查看</button>
            <small v-else>{{ drafts.length ? '临时草稿刷新后清空' : 'A4 · 纸上见' }}</small>
          </div>
          <p v-if="warning" role="alert" class="agent-alert">{{ warning }}</p>
          <div v-if="drafts.length" class="agent-papers" :class="{ single: visible.length === 1 }">
            <article v-for="d in visible" :key="d.id" class="agent-draft">
              <div class="between">
                <h3>{{ d.doc.title }}</h3>
                <button class="ico" title="移除草稿" :disabled="locked" @click="remove(d)"><Icon name="x" /></button>
              </div>
              <small v-if="d.reference" :title="d.reference.focus">写作参考 · {{ d.reference.role }}（{{ d.reference.stage }}）</small>
              <div class="between">
                <small>{{ d.pages }} 页</small>
                <button v-if="visible.length > 1" class="link" @click="focus = d.id">放大查看</button>
                <button v-if="!d.savedId" class="btn" :disabled="states.ai.busy && d.group === aiGroup" @click="save(d)">保存副本</button>
                <button v-else class="btn" :disabled="locked" @click="actions.openDraft(d.savedId)">编辑已保存副本</button>
              </div>
              <details v-if="d.review?.length && !states.ai.busy">
                <summary>待核对 · {{ d.review.length }} 项</summary>
                <p v-for="issue in d.review" :key="issue">{{ issue }}</p>
              </details>
              <PaperPreview class="agent-paper" :resume="d.doc" @pages="d.pages = $event" />
            </article>
          </div>
          <div v-else-if="sourceId" class="agent-original">
            <p>{{ fromProfile ? '个人中心 · 资料预览' : '原稿 · ' + source.title }}</p>
            <PaperPreview class="agent-paper" :resume="source" />
          </div>
          <div v-else class="agent-empty">
            <div class="agent-art" aria-hidden="true">
              <div v-for="i in 2" :key="i"><b></b><i v-for="n in 7" :key="n"></i></div>
              <Icon name="sparkles" />
            </div>
            <h2>在这里对比不同岗位的简历</h2>
            <p>填写经历，开启内置 AI 或连接外部 Agent。<br />每写好一个模块，预览就会更新。</p>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
