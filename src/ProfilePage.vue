<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import { kinds, makeSection, newKey, personal } from '../model.js'
import { blankProfile, hasProfile, loadProfile, optionalKinds, saveProfile } from './profile.js'
import ProfileSection from './ProfileSection.vue'
import { resizePhoto } from './photo.js'

defineProps({ inGallery: Boolean })
const emit = defineEmits(['finish'])

const doc = ref(blankProfile())
const saved = ref(false)
const error = ref('')
const photoError = ref('')
const uploading = ref(false)
const photoInput = ref(null)
const person = computed(() => doc.value.person)
const fields = ref(null)
const adding = ref(false)
const available = computed(() => optionalKinds.filter(kind =>
  kind === 'custom' || !doc.value.sections.some(s => s.kind === kind)))
function jumpTo(id, edit = false) {
  const section = fields.value.querySelector('[data-section="' + id + '"]')
  if (!section) return
  section.scrollIntoView({ block: 'start' })
  const target = edit ? section.querySelector('input,textarea') : section
  target.focus({ preventScroll: true })
}
function navigate(event) {
  adding.value = false
  const id = event.target.value
  event.target.value = ''
  nextTick(() => jumpTo(id))
}
async function addSection(kind) {
  const sections = doc.value.sections
  const section = makeSection(kind, newKey())
  if (kind === 'custom') section.repeated = true
  const index = kind === 'intern' ? sections.findIndex(s => s.kind === 'work') + 1 : sections.length
  sections.splice(index, 0, section)
  adding.value = false
  await nextTick()
  jumpTo(section.id, true)
}
function removeSection(section) {
  const filled = section.items.some(item => Object.values(item).some(v => v.trim()))
  if (filled && !confirm('移除「' + section.name + '」及其中的资料？已保存的简历会保留。')) return
  doc.value.sections.splice(doc.value.sections.indexOf(section), 1)
}
try {
  const stored = loadProfile()
  if (stored) {
    doc.value = stored
    saved.value = true
  }
} catch {
  error.value = '无法读取已存资料，请检查浏览器存储设置。'
}

function persist() {
  try {
    saveProfile(doc.value)
    saved.value = hasProfile(doc.value)
    error.value = ''
  } catch {
    saved.value = false
    error.value = '保存失败，请检查浏览器剩余空间，保留此页并重试。'
  }
}
watch(doc, persist, { deep: true })

async function upload(event) {
  const file = event.target.files[0]
  if (!file) return
  event.target.value = ''
  uploading.value = true
  photoError.value = ''
  try {
    person.value.photo = await resizePhoto(file)
  } catch (err) {
    photoError.value = err.message
  } finally {
    uploading.value = false
  }
}
function reset() {
  if (!confirm('清空此浏览器中的个人资料？已保存的简历会保留。')) return
  doc.value = blankProfile()
  photoError.value = ''
}
</script>

<template>
  <div id="profile" :role="inGallery ? 'region' : 'main'" aria-labelledby="profile-title">
    <div class="home-width">
      <div class="profile-head">
        <div>
          <h1 id="profile-title">{{ inGallery ? '我的内容' : '个人中心' }}</h1>
          <p v-if="inGallery">这里与个人中心共用一份资料。填写任意一项就能试排。</p>
          <p v-else>把常用信息和经历保存在这里，制作不同岗位的简历时直接复用。</p>
        </div>
        <div class="profile-save" role="status">
          <template v-if="error">{{ error }}<button class="link" @click="persist">重试</button></template>
          <template v-else><Icon :name="saved ? 'check' : 'shield'" :size="16" />{{ saved ? '已保存到当前浏览器' : '自动保存到当前浏览器' }}</template>
        </div>
        <button v-if="inGallery" class="btn blue" :disabled="uploading" @click="emit('finish')">
          {{ saved ? '完成并试排' : '返回模板库' }}
        </button>
      </div>
      <div class="profile-grid">
        <div class="profile-fields" ref="fields">
          <div class="profile-nav" @keydown.esc="adding = false">
            <div>
              <select aria-label="跳转到资料模块" @change="navigate">
                <option value="" disabled selected>快速定位</option>
                <option value="basic">基本信息</option>
                <option v-for="s in doc.sections" :key="s.id" :value="s.id">
                  {{ s.kind === 'summary' ? '个人简介' : s.name || kinds[s.kind][0] }}
                </option>
              </select>
              <button v-if="doc.sections.length < 40" class="btn" :aria-expanded="adding" @click="adding = !adding">
                <Icon :name="adding ? 'x' : 'plus'" :size="15" />{{ adding ? '收起选项' : '添加资料模块' }}
              </button>
            </div>
            <div v-if="adding" class="profile-options">
              <button v-for="kind in available" :key="kind" class="btn" @click="addSection(kind)">
                <Icon name="plus" :size="15" />{{ kinds[kind][0] }}
              </button>
            </div>
          </div>
          <section data-section="basic" tabindex="-1">
            <h2><Icon name="user" />基本信息</h2>
            <div class="profile-form">
              <label v-for="key in ['name','role','phone','email','city','years']" :key="key">
                {{ personal[key] }}
                <input v-model="person[key]" maxlength="160"
                  :type="key === 'phone' ? 'tel' : key === 'email' ? 'email' : 'text'"
                  :placeholder="({name:'你的姓名',role:'例如，后端开发工程师',phone:'常用联系电话',email:'常用邮箱',city:'当前所在城市',years:'例如，2027 届毕业生或 3 年'})[key]" />
              </label>
            </div>
            <details :open="!!(person.more.length || person.site || person.gender || person.birth || person.age || person.status)">
              <summary>更多信息</summary>
              <div class="profile-form">
                <label v-for="key in ['site','gender','birth','age','status']" :key="key">
                  {{ personal[key] }}<input v-model="person[key]" maxlength="160" :placeholder="key === 'site' ? 'https://' : '选填'" />
                </label>
              </div>
              <div v-for="(field, i) in person.more" :key="i" class="profile-extra">
                <label>字段名称<input v-model="field.key" maxlength="20" placeholder="例如，GitHub" /></label>
                <label>字段内容<input v-model="field.value" maxlength="160" placeholder="填写展示内容" /></label>
                <button class="ico" :aria-label="'移除自定义信息 ' + (i + 1)" @click="person.more.splice(i, 1)"><Icon name="trash" :size="16" /></button>
              </div>
              <button class="profile-add" :disabled="person.more.length >= 15" @click="person.more.push({ key: '', value: '' })">
                <Icon name="plus" :size="15" />添加自定义信息
              </button>
            </details>
          </section>
          <ProfileSection v-for="section in doc.sections" :key="section.id" :section="section"
            :optional="optionalKinds.includes(section.kind)" @remove="removeSection(section)" />
        </div>
        <aside class="profile-aside">
          <section>
            <div class="profile-card">
              <img v-if="person.photo" :src="person.photo" alt="个人照片" />
              <div v-else class="profile-avatar"><Icon name="user" :size="33" /></div>
              <div>
                <h2>{{ person.name || '我的资料' }}</h2>
                <p>{{ person.role || '填写求职意向' }}</p>
                <input ref="photoInput" hidden type="file" accept="image/jpeg,image/png,image/webp" @change="upload" />
                <button class="link" @click="photoInput.click()" :disabled="uploading">{{ uploading ? '处理中…' : person.photo ? '更换照片' : '上传照片' }}</button>
                <button class="link" v-if="person.photo" :disabled="uploading" @click="person.photo = ''">移除照片</button>
              </div>
            </div>
            <p role="alert" v-if="photoError">{{ photoError }}</p>
            <div v-if="inGallery" class="profile-access">
              <h3><Icon name="layers" :size="16" />用这份资料试排</h3>
              <p>完成后可查看不同模板的排版。选中喜欢的版式，点击「用我的内容新建」即可单独编辑。</p>
            </div>
            <div v-else class="profile-access">
              <h3><Icon name="sparkles" :size="16" />内置 AI 可读取</h3>
              <p>生成时，所选模型可读取求职意向、城市、工作经验，以及各资料模块的内容和链接。</p>
              <h3><Icon name="shield" :size="16" />仅在本机填写</h3>
              <p>姓名、手机、邮箱、照片和「更多信息」由浏览器直接填入简历。请避免在经历正文重复填写联系方式。</p>
            </div>
            <button v-if="inGallery" class="btn" :disabled="uploading" @click="emit('finish')">返回模板库</button>
            <a v-else-if="saved && !uploading" href="#agent" class="btn blue">用我的资料制作简历<Icon name="arrow" /></a>
            <p v-else-if="!error" class="profile-hint">填写资料后即可前往 AI 工作台</p>
          </section>
          <button v-if="saved" class="profile-clear" :disabled="uploading" @click="reset"><Icon name="trash" :size="14" />清空个人资料</button>
        </aside>
      </div>
    </div>
  </div>
</template>
