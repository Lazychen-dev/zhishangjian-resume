<script setup>
import { computed, inject } from 'vue'
import { kinds, isRepeated } from '../model.js'
import PersonalForm from './PersonalForm.vue'
import SectionForm from './SectionForm.vue'
import StylePanel from './StylePanel.vue'
const { ui, actions, issues, currentSection, finishInput, reveal, paperClick, updateCount } =
  inject('workspace')
const modules = computed(() => [
  { id: 'basic', name: '基本信息', kind: 'basic' },
  ...ui.doc.sections.map((section) => ({
    ...section,
    count:
      !section.hidden && isRepeated(section)
        ? section.items.filter((item) => Object.values(item).some((v) => v?.trim())).length
        : 0,
  })),
])
</script>

<template>
  <main>
    <aside id="side">
      <div class="side-top">
        <button class="shelf" data-act="library" @click="actions.library($event.currentTarget)">
          <Icon name="folder" /><b>我的简历</b><span>{{ ui.count }}</span
          ><Icon name="right" />
        </button>
        <button class="design-new" data-act="new" @click="actions.new($event.currentTarget)">
          <Icon name="filePlus" /><span>自定义新建</span>
        </button>
      </div>
      <div class="side-head">
        <h2>简历模块</h2>
        <button
          class="ico"
          data-act="manage"
          @click="actions.manage($event.currentTarget)"
          title="管理模块"
          aria-label="管理模块"
        >
          <Icon name="settings" />
        </button>
      </div>
      <nav aria-label="简历模块" id="modules">
        <div
          v-for="s in modules"
          :key="s.id"
          class="module"
          :class="{ active: ui.active === s.id, muted: s.hidden }"
          :data-module="s.id"
          :draggable="s.id !== 'basic' ? true : null"
        >
          <button data-act="select" :data-id="s.id" @click="actions.select($event.currentTarget)">
            <Icon :name="kinds[s.kind][1]" :size="16" /><span>{{ s.name || kinds[s.kind][0] }}</span
            ><em v-if="s.count" class="mod-meta">{{ s.count }}</em>
          </button>
          <span v-if="s.id !== 'basic'" class="mod-tools">
            <button
              class="ico"
              :title="s.hidden ? '显示模块' : '隐藏模块'"
              data-act="toggle"
              :data-id="s.id"
              @click="actions.toggle($event.currentTarget)"
            >
              <Icon :name="s.hidden ? 'hide' : 'eye'" :size="17" />
            </button>
            <span class="grip" title="拖动排序"><Icon name="grip" :size="14" /></span>
          </span>
        </div>
      </nav>
      <div class="side-foot">
        <button class="add" data-act="add" @click="actions.add($event.currentTarget)">
          <Icon name="plus" /><span>添加模块</span>
        </button>
        <button class="help" data-act="help" @click="actions.help($event.currentTarget)">
          <Icon name="help" /><span>使用帮助</span><Icon name="right" />
        </button>
      </div>
    </aside>

    <div class="stage">
      <div class="tools-wrap">
        <div class="tools" :class="{ multipage: ui.total > 1 }">
          <div id="starter" :hidden="!ui.starting || ui.preview">
            <button data-act="startBlank" @click="actions.startBlank($event.currentTarget)">
              <Icon name="filePlus" />从空白开始
            </button>
            <button data-act="startExample" @click="actions.startExample($event.currentTarget)">
              用示例改写<Icon name="right" />
            </button>
          </div>
          <span class="guide" :hidden="ui.starting"
            ><Icon name="pointer" /><span>点击纸面内容即可编辑</span></span
          >
          <span class="pageCount">{{
            ui.total > 1 ? '第 ' + ui.currentPage + ' / ' + ui.total + ' 页' : ''
          }}</span>
          <button
            class="one-page"
            data-act="compact"
            @click="actions.compact($event.currentTarget)"
            title="预览并调整到一页"
          >
            <Icon name="fit" /><span>适配一页</span>
          </button>
          <div class="zoom">
            <button
              class="ico"
              :disabled="ui.scale <= 0.25"
              data-act="minus"
              @click="actions.minus($event.currentTarget)"
              title="缩小"
              aria-label="缩小"
            >
              <Icon name="minus" />
            </button>
            <button id="percent" data-act="fit" @click="actions.fit($event.currentTarget)" title="适应宽度">
              {{ Math.round(ui.scale * 100) }}%
            </button>
            <button
              class="ico"
              :disabled="ui.scale >= 1.8"
              data-act="plus"
              @click="actions.plus($event.currentTarget)"
              title="放大"
              aria-label="放大"
            >
              <Icon name="plus" />
            </button>
            <span class="separator"></span>
            <button
              class="ico"
              data-act="fitPage"
              @click="actions.fitPage($event.currentTarget)"
              title="显示完整页面"
              aria-label="显示完整页面"
            >
              <Icon name="fit" />
            </button>
            <button
              class="ico desk-toggle"
              data-act="toggleDesk"
              @click="actions.toggleDesk($event.currentTarget)"
              :title="ui.dark ? '切换柔和暖色画布' : '切换暗色专注画布'"
              aria-label="切换画布明暗"
            >
              <Icon :name="ui.dark ? 'sun' : 'moon'" :size="15" />
            </button>
          </div>
        </div>
      </div>
      <div id="viewport" @scroll="updateCount"><div id="sheets" @click="paperClick"></div></div>
    </div>

    <aside id="inspector">
      <div class="tabs-wrap">
        <div class="tabs" role="tablist">
          <button
            data-act="edit"
            :class="{ active: ui.mode === 'edit' }"
            :aria-selected="ui.mode === 'edit'"
            @click="actions.edit($event.currentTarget)"
            role="tab"
          >
            <Icon name="edit" /><span>内容编辑</span>
          </button>
          <button
            data-act="style"
            :class="{ active: ui.mode === 'style' }"
            :aria-selected="ui.mode === 'style'"
            @click="actions.style($event.currentTarget)"
            role="tab"
          >
            <Icon name="tune" /><span>样式设置</span>
          </button>
        </div>
        <button
          class="ico close-panel"
          data-act="closePanel"
          @click="actions.closePanel($event.currentTarget)"
          title="收起"
          aria-label="收起面板"
        >
          <Icon name="x" />
        </button>
      </div>
      <button
        id="review"
        data-act="review"
        :hidden="ui.mode !== 'edit' || !issues.length"
        @click="actions.review()"
      >
        <Icon name="help" :size="16" /><span>还有 {{ issues.length }} 项示例待核对</span
        ><Icon name="right" :size="15" />
      </button>
      <div
        id="panel"
        :class="ui.mode"
        @change="finishInput"
        @focusin="ui.mode === 'edit' && reveal(ui.active, $event.target.closest('.item')?.dataset.index)"
      >
        <StylePanel v-if="ui.mode === 'style'" />
        <PersonalForm v-else-if="ui.active === 'basic'" />
        <SectionForm v-else-if="currentSection()" :key="ui.active" :section="currentSection()" />
      </div>
    </aside>
  </main>
</template>
