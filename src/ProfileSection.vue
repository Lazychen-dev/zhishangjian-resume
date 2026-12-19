<script setup>
import { computed, nextTick, ref } from 'vue'
import { blankItem, isRepeated, itemLabels, kinds } from '../model.js'

const props = defineProps({ section: Object, optional: Boolean })
const emit = defineEmits(['remove'])
const root = ref(null)
const labels = computed(() => itemLabels(props.section))
const repeated = computed(() => isRepeated(props.section))
const titles = { edu: '教育经历', portfolio: '作品', certificates: '证书', papers: '论文', custom: '条目' }
const entryName = computed(() => titles[props.section.kind] || props.section.name)
const dateLabels = computed(() => ({
  edu: ['入学时间', '毕业时间'],
  certificates: ['颁发时间', '有效期至'],
  papers: ['发表时间'],
})[props.section.kind] || ['开始时间', '结束时间'])
const hints = {
  edu: '主修课程、成绩和在校成果',
  work: '说明你的职责、解决的问题和可核实的成果',
  intern: '记录参与的任务、使用的工具和交付成果',
  project: '简述项目目标、个人贡献、技术选择与结果',
  skills: '按方向分行填写常用技术、熟练程度和应用场景',
  awards: '奖项名称、时间、等级和颁发单位',
  summary: '你的优势和职业方向',
  certificates: '可补充等级、成绩或认证范围',
  portfolio: '介绍作品、你的贡献和展示效果',
  languages: '语言、熟练程度及考试成绩',
  school: '参与的活动和承担的工作',
  volunteer: '服务内容、时长和影响',
  papers: '研究内容、个人贡献和发表情况',
  interests: '与岗位相关的兴趣或长期实践',
}
function textLabel(index) {
  const kind = props.section.kind
  const label = { edu: '教育经历补充', summary: '个人简介' }[kind] || props.section.name || kinds[kind][0]
  return index ? label + ' ' + (index + 1) : label
}
async function add() {
  const items = props.section.items
  if (items.length >= 40) return
  items.push(blankItem())
  await nextTick()
  root.value.querySelector('.profile-entry:last-of-type input')?.focus()
}
function move(i, offset) {
  const items = props.section.items.slice()
  const [item] = items.splice(i, 1)
  items.splice(i + offset, 0, item)
  props.section.items = items
}
function remove(i) {
  const item = props.section.items[i]
  if (Object.values(item).some(v => v.trim()) &&
    !confirm('移除「' + (item.title || entryName.value + ' ' + (i + 1)) + '」？已保存的简历会保留。')) return
  props.section.items.splice(i, 1)
}
</script>

<template>
  <section ref="root" class="profile-section" :data-kind="section.kind" :data-section="section.id" tabindex="-1">
    <div class="profile-section-head">
      <h2>
        <Icon :name="kinds[section.kind][1]" />
        {{ section.kind === 'summary' ? '个人简介' : section.name || kinds[section.kind][0] }}
        <small v-if="section.items.length > 1">{{ section.items.length }} 段</small>
      </h2>
      <button v-if="optional" class="ico" :aria-label="'移除模块 ' + section.name" title="移除模块" @click="emit('remove')">
        <Icon name="x" :size="16" />
      </button>
    </div>
    <label v-if="section.kind === 'custom'">模块名称
      <input v-model="section.name" maxlength="40" placeholder="例如，开源贡献" />
    </label>
    <div v-for="(item, i) in section.items" :key="i" class="profile-entry">
      <div v-if="section.items.length > 1" class="profile-entry-tools">
        <strong>第 {{ i + 1 }} 段</strong>
        <button class="ico" :disabled="!i" :aria-label="'上移第 ' + (i + 1) + ' 段'" title="上移" @click="move(i, -1)"><Icon name="up" :size="15" /></button>
        <button class="ico" :disabled="i === section.items.length - 1" :aria-label="'下移第 ' + (i + 1) + ' 段'" title="下移" @click="move(i, 1)"><Icon name="down" :size="15" /></button>
        <button class="ico" :aria-label="'移除第 ' + (i + 1) + ' 段'" title="移除这段经历" @click="remove(i)"><Icon name="trash" :size="15" /></button>
      </div>
      <template v-if="repeated">
        <div class="profile-form">
          <label>{{ labels[0] }}<input v-model="item.title" maxlength="160" :placeholder="'填写' + labels[0]" /></label>
          <label>{{ labels[1] }}<input v-model="item.sub" maxlength="160" :placeholder="section.kind === 'edu' ? '专业 · 学历' : '选填'" /></label>
          <label>{{ dateLabels[0] }}<input v-model="item.from" maxlength="160" placeholder="例如，2022.09" /></label>
          <label v-if="dateLabels[1]">{{ dateLabels[1] }}<input v-model="item.to" maxlength="160" placeholder="例如，2026.06 或至今" /></label>
        </div>
        <label v-if="!['edu','school','volunteer'].includes(section.kind)">
          {{ section.kind === 'project' ? '项目链接' : section.kind === 'portfolio' ? '作品链接' : '相关链接' }}
          <input v-model="item.link" maxlength="512" placeholder="https://" />
        </label>
      </template>
      <label>
        <template v-if="repeated">{{ section.kind === 'edu' ? '教育经历补充' : '经历描述' }}</template>
        <textarea v-model="item.text" :aria-label="textLabel(i)" :rows="['work','project','intern'].includes(section.kind) ? 4 : 2"
          maxlength="20000" :placeholder="hints[section.kind] || '分行填写具体内容'" />
      </label>
    </div>
    <button v-if="repeated" class="profile-add" :disabled="section.items.length >= 40" @click="add">
      <Icon name="plus" :size="15" />添加{{ entryName }}
    </button>
  </section>
</template>
