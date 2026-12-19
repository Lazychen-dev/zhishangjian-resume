<script setup>
import { computed, inject, reactive } from 'vue'
import { palette, fonts, templates, styleModes } from '../model.js'
import Segments from './Segments.vue'
import PaperPreview from './PaperPreview.vue'
const { ui, actions, inputValue } = inject('workspace')
const style = computed(() => ui.doc.style)
const pages = reactive({})
const top = computed(() => {
  const list = templates.slice(0, 3)
  const chosen = templates.find(([key]) => key === style.value.template)
  if (!list.includes(chosen)) list[2] = chosen
  return list.map(([key, label, color]) => ({
    key,
    label,
    resume: {
      ...ui.doc,
      style: {
        ...style.value,
        template: key,
        color: key === style.value.template ? style.value.color : color,
      },
    },
  }))
})
const fontSamples = { sans: '黑体 Aa', modern: '现代 Aa', song: '宋体 雅', kai: '楷体 韵' }
const colors = ['蓝色', '深灰', '青色', '绿色', '紫色', '橙色', '红色']
const groups = [
  [
    '文字与排版',
    [
      ['size', '字号', 12, 20, 0.5],
      ['line', '行间距', 1, 2.5, 0.1],
      ['gap', '模块间距', 0, 60, 1],
      ['margin', '页边距', 16, 84, 1],
    ],
  ],
  [
    '页头与照片',
    [
      ['heading', '页头布局'],
      ['picture', '照片位置'],
      ['shape', '照片形状'],
      ['photoScale', '照片大小', 70, 140, 5],
      ['nameScale', '姓名大小', 70, 140, 5],
      ['contactIcon', '联系图标'],
    ],
  ],
  [
    '模块标题',
    [
      ['sectionTitle', '标题样式'],
      ['titleScale', '标题大小', 70, 140, 5],
      ['decoration', '标题图标'],
    ],
  ],
]
function scaleUnit(key) {
  return key === 'line' ? '' : key.endsWith('Scale') ? '%' : ' px'
}
</script>

<template>
  <section>
    <div class="between">
      <h3>简历模板</h3>
      <button class="link" data-act="templates" @click="actions.templates()">
        全部 {{ templates.length }} 套 <Icon name="right" :size="14" />
      </button>
    </div>
    <div class="choices">
      <button
        v-for="t in top"
        :key="t.key"
        class="choice"
        :class="{ chosen: style.template === t.key }"
        data-act="template"
        :data-key="t.key"
        :title="t.label + ' · ' + (pages[t.key] || 1) + ' 页'"
        :aria-pressed="style.template === t.key"
        @click="actions.template($event.currentTarget)"
      >
        <div class="mini-frame">
          <PaperPreview class="mini" :resume="t.resume" first-only @pages="pages[t.key] = $event" />
          <small v-if="pages[t.key] > 1" class="mini-count">{{ pages[t.key] }} 页</small>
          <span v-if="style.template === t.key"><Icon name="check" :size="12" /></span>
        </div>
        {{ t.label }}
      </button>
    </div>
  </section>
  <section>
    <div class="between">
      <h3>主题颜色</h3>
      <span class="color-hex">{{ style.color }}</span>
    </div>
    <div class="colors">
      <button
        v-for="(color, i) in palette"
        :key="color"
        class="color"
        data-act="color"
        :data-color="color"
        :style="{ '--c': color }"
        :aria-label="colors[i]"
        :aria-pressed="style.color === color"
        @click="actions.color($event.currentTarget)"
      >
        <Icon v-if="style.color === color" name="check" :size="15" />
      </button>
      <label
        class="custom color"
        title="自定义主题色"
        :style="palette.includes(style.color) ? null : { background: style.color }"
      >
        <Icon :name="palette.includes(style.color) ? 'plus' : 'check'" :size="13" />
        <input
          type="color"
          aria-label="自定义主题色"
          :value="style.color"
          data-style="color"
          @input="inputValue(style, 'color', $event.target)"
        />
      </label>
    </div>
  </section>
  <section v-for="([title, rows], i) in groups" :key="title" :class="{ tweak: i > 0 }">
    <h3>{{ title }}</h3>
    <div v-if="!i" class="font-grid" role="group" aria-label="字体选择">
      <button
        v-for="([label, family], key) in fonts"
        :key="key"
        class="font-card"
        data-act="setSeg"
        data-seg-type="style"
        data-seg-key="font"
        :data-seg-val="key"
        :aria-pressed="key === style.font"
        :style="{ fontFamily: family }"
        @click="actions.setSeg($event.currentTarget)"
      >
        <strong>{{ fontSamples[key] }}</strong
        ><span>{{ label }}</span>
      </button>
    </div>
    <template v-for="[key, label, min, max, step] in rows" :key="key">
      <Segments
        v-if="styleModes[key]"
        :field="key"
        :label="label"
        :options="styleModes[key]"
        :value="style[key]"
      />
      <label v-else class="setting"
        ><span>{{ label }}</span>
        <input
          type="range"
          :data-style="key"
          :value="style[key]"
          :min="min"
          :max="max"
          :step="step"
          :style="{ '--p': ((style[key] - min) / (max - min)) * 100 + '%' }"
          @input="inputValue(style, key, $event.target)"
        />
        <output>{{ style[key] }}{{ scaleUnit(key) }}</output>
      </label>
    </template>
  </section>
  <div class="keep-layout">
    <button class="link" data-act="saveStructure" @click="actions.saveStructure($event.currentTarget)">
      <Icon name="layout" :size="15" />保存为个人版式</button
    ><button class="link" data-act="new" @click="actions.new($event.currentTarget)">
      我的版式 <Icon name="right" :size="14" />
    </button>
  </div>
  <button class="reset btn" data-act="reset" @click="actions.reset($event.currentTarget)">
    <Icon name="reset" :size="15" />恢复默认样式
  </button>
</template>
