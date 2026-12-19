<script setup>
import { computed, inject } from 'vue'
import { kinds, isRepeated, itemLabels, sectionFormat } from '../model.js'
import TextField from './TextField.vue'
import Segments from './Segments.vue'
const props = defineProps({ section: Object })
const { actions, inputValue, isSample } = inject('workspace')
const multiple = computed(() => isRepeated(props.section))
const labels = computed(() => itemLabels(props.section))
const formats = { paragraph: '段落', list: '圆点', number: '编号', tags: '标签', columns: '双列' }
const layouts = { inline: '同行显示', stack: '标题分行', timeFirst: '时间在前' }
</script>

<template>
  <div class="edit-head">
    <h3><Icon :name="kinds[section.kind][1]" :size="16" />{{ section.name || kinds[section.kind][0] }}</h3>
    <div class="row">
      <button
        class="ico"
        data-act="toggle"
        :data-id="section.id"
        :title="section.hidden ? '显示模块' : '隐藏模块'"
        @click="actions.toggle($event.currentTarget)"
      >
        <Icon :name="section.hidden ? 'hide' : 'eye'" :size="17" />
      </button>
      <button class="ico" data-act="delete" title="删除模块" @click="actions.delete($event.currentTarget)">
        <Icon name="trash" :size="17" />
      </button>
    </div>
  </div>
  <button
    v-if="section.hidden"
    data-act="toggle"
    :data-id="section.id"
    class="notice"
    @click="actions.toggle($event.currentTarget)"
  >
    模块已隐藏，点击恢复显示
  </button>
  <TextField
    label="模块标题"
    field="name"
    :record="section"
    :limit="32"
    :placeholder="kinds[section.kind][0]"
  />
  <Segments type="field" field="format" label="内容格式" :options="formats" :value="sectionFormat(section)" />
  <Segments
    v-if="multiple"
    type="field"
    field="align"
    label="条目布局"
    :options="layouts"
    :value="section.align || 'inline'"
  />
  <label class="switch"
    ><span>从新的一页开始</span
    ><input
      type="checkbox"
      data-field="pageBreak"
      :checked="section.pageBreak"
      @change="inputValue(section, 'pageBreak', $event.target)"
  /></label>
  <div class="module-actions">
    <button v-if="multiple" class="link" data-act="renameLabels" @click="actions.renameLabels()">
      <Icon name="pen" :size="14" />修改字段名
    </button>
    <button v-else class="link" data-act="structureItem" @click="actions.structureItem()">
      <Icon name="layers" :size="14" />转为多条经历
    </button>
    <button class="link" data-act="duplicateSection" @click="actions.duplicateSection()">
      <Icon name="copy" :size="14" />复制模块
    </button>
  </div>
  <div v-for="(item, i) in section.items" :key="i" class="item" :data-index="i">
    <template v-if="multiple">
      <div class="between">
        <b>第 {{ i + 1 }} 条</b>
        <div class="row">
          <button
            class="ico"
            data-act="duplicateItem"
            title="复制条目"
            @click="actions.duplicateItem($event.currentTarget)"
          >
            <Icon name="copy" :size="17" />
          </button>
          <template v-if="section.items.length > 1">
            <button
              class="ico"
              data-act="itemUp"
              title="上移"
              :disabled="!i"
              @click="actions.itemUp($event.currentTarget)"
            >
              <Icon name="up" :size="17" />
            </button>
            <button
              class="ico"
              data-act="itemDown"
              title="下移"
              :disabled="i === section.items.length - 1"
              @click="actions.itemDown($event.currentTarget)"
            >
              <Icon name="down" :size="17" />
            </button>
            <button
              class="ico"
              data-act="delItem"
              title="删除这条经历"
              @click="actions.delItem($event.currentTarget)"
            >
              <Icon name="trash" :size="17" />
            </button>
          </template>
        </div>
      </div>
      <TextField :label="labels[0]" field="title" :limit="64" :index="i" :record="item" />
      <TextField :label="labels[1]" field="sub" :limit="64" :index="i" :record="item" />
      <div class="pair">
        <TextField
          label="开始时间"
          field="from"
          :limit="16"
          :index="i"
          :record="item"
          placeholder="2022.06"
        />
        <TextField label="结束时间" field="to" :limit="16" :index="i" :record="item" placeholder="至今" />
      </div>
      <TextField
        label="相关链接"
        field="link"
        :limit="512"
        :index="i"
        :record="item"
        placeholder="https://…（选填）"
      />
    </template>
    <div class="field description">
      <span v-if="isSample('text', i)" class="sample-label">示例</span>
      <div class="between">
        <label :for="'description-' + i">{{ multiple ? '经历描述' : '详细内容' }}</label>
        <div class="formatting" role="group" aria-label="选中文字设置格式">
          <button
            data-act="formatText"
            @click="actions.formatText($event.currentTarget)"
            data-marker="**"
            title="加粗 (⌘/Ctrl B)"
            aria-label="加粗"
          >
            <b>B</b>
          </button>
          <button
            data-act="formatText"
            @click="actions.formatText($event.currentTarget)"
            data-marker="~~"
            title="斜体 (⌘/Ctrl I)"
            aria-label="斜体"
          >
            <em>I</em>
          </button>
          <button
            data-act="formatText"
            @click="actions.formatText($event.currentTarget)"
            data-marker="__"
            title="下划线 (⌘/Ctrl U)"
            aria-label="下划线"
          >
            <u>U</u>
          </button>
        </div>
      </div>
      <textarea
        :id="'description-' + i"
        maxlength="20000"
        :rows="multiple ? 6 : 10"
        data-field="text"
        placeholder="每行填写一项内容，选中文字可设置格式"
        :value="item.text"
        @input="inputValue(item, 'text', $event.target)"
      ></textarea>
    </div>
  </div>
  <button v-if="multiple" data-act="addItem" class="add" @click="actions.addItem()">
    <Icon name="plus" />添加经历
  </button>
</template>
