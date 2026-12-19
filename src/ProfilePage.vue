<script setup>
import { computed, ref, watch } from 'vue'
import { personal } from '../model.js'
import { blankProfile, hasProfile, loadProfile, saveProfile } from './profile.js'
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
const education = computed(() => doc.value.sections.find(s => s.kind === 'edu').items[0])
const hints = {
  skills: '常用的技术、工具和熟练程度',
  work: '公司、职位、时间，以及你负责的工作和成果',
  project: '项目名称、你的职责、用过的技术和解决的问题',
  awards: '证书名称、获奖时间或等级',
  summary: '想让招聘方了解的优势和职业方向',
}
const labels = { work: '实习与工作经历', summary: '个人简介' }
const experiences = computed(() => doc.value.sections.filter(s => s.kind !== 'edu'))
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
watch(doc, persist, { deep: true, flush: 'sync' })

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
        <div class="profile-fields">
          <section>
            <h2><Icon name="user" />基本信息</h2>
            <div class="profile-form">
              <label v-for="key in ['name','role','phone','email','city','years']" :key="key">
                {{ personal[key] }}
                <input v-model="person[key]" maxlength="160"
                  :type="key === 'phone' ? 'tel' : key === 'email' ? 'email' : 'text'"
                  :placeholder="({name:'你的姓名',role:'例如，后端开发工程师',phone:'常用联系电话',email:'常用邮箱',city:'当前所在城市',years:'例如，2027 届毕业生或 3 年'})[key]" />
              </label>
            </div>
            <details :open="!!(person.site || person.gender || person.birth || person.age || person.status)">
              <summary>更多信息</summary>
              <div class="profile-form">
                <label v-for="key in ['site','gender','birth','age','status']" :key="key">
                  {{ personal[key] }}<input v-model="person[key]" maxlength="160" :placeholder="key === 'site' ? 'https://' : '选填'" />
                </label>
              </div>
            </details>
          </section>
          <section>
            <h2><Icon name="edu" />教育背景</h2>
            <div class="profile-form">
              <label>学校名称<input v-model="education.title" maxlength="160" placeholder="毕业院校或在读学校" /></label>
              <label>专业及学历<input v-model="education.sub" maxlength="160" placeholder="专业 · 学历" /></label>
              <label>入学时间<input v-model="education.from" maxlength="160" placeholder="例如，2022.09" /></label>
              <label>毕业时间<input v-model="education.to" maxlength="160" placeholder="例如，2026.06 或至今" /></label>
            </div>
            <label>教育经历补充<textarea v-model="education.text" rows="2" maxlength="20000" placeholder="主修课程、成绩、其他教育经历等" /></label>
          </section>
          <section>
            <h2><Icon name="job" />经历与技能</h2>
            <p>可以分行记录多段经历，AI 会根据岗位要求挑选相关内容。</p>
            <label v-for="section in experiences" :key="section.id">
              {{ labels[section.kind] || section.name }}
              <textarea v-model="section.items[0].text" :rows="['work','project'].includes(section.kind) ? 4 : 2"
                maxlength="20000" :placeholder="hints[section.kind]" />
            </label>
          </section>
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
              <p>求职意向、所在城市、工作经验、教育背景及经历与技能。开始生成时才会提供给所选模型。</p>
              <h3><Icon name="shield" :size="16" />仅在本机填写</h3>
              <p>姓名、手机、邮箱、照片和更多信息会直接填入简历。请避免在经历正文重复填写联系方式。</p>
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
