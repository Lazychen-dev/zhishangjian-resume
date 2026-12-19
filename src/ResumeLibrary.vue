<script setup>
import { inject, ref, onMounted } from 'vue'
import PaperPreview from './PaperPreview.vue'
const { ui, actions } = inject('workspace')
const view = ref('list')
const preference = 'zhishangjian.resumeView'
try {
  if (localStorage.getItem(preference) === 'grid') view.value = 'grid'
} catch {}
function changeView(next) {
  view.value = next
  try {
    localStorage.setItem(preference, next)
  } catch {}
}
onMounted(() => document.getElementById('resumes-title').focus({ preventScroll: true }))
</script>

<template>
  <div id="resumes" role="main" aria-labelledby="resumes-title">
    <div class="home-width">
      <header class="resumes-head">
        <div>
          <h1 id="resumes-title" tabindex="-1">
            我的简历
            <span id="resume-count" aria-live="polite">{{
              ui.entries ? ui.entries.length + ' 份' : ''
            }}</span>
          </h1>
          <p>
            简历仅保存在当前浏览器
            <button
              data-act="import"
              @click="actions.import($event.currentTarget)"
              title="导入 JSON 简历备份"
            >
              <Icon name="upload" />导入备份
            </button>
          </p>
        </div>
        <div class="resumes-tools">
          <div class="resume-switch" role="group" aria-label="显示方式">
            <button
              data-act="resumeView"
              @click="changeView('grid')"
              data-view="grid"
              :aria-pressed="view === 'grid'"
            >
              <Icon name="grid" />网格
            </button>
            <button
              data-act="resumeView"
              @click="changeView('list')"
              data-view="list"
              :aria-pressed="view === 'list'"
            >
              <Icon name="list" />列表
            </button>
          </div>
          <button class="btn blue" data-act="new" @click="actions.new($event.currentTarget)">
            <Icon name="plus" />新增简历
          </button>
        </div>
      </header>
      <div id="resume-entries" :data-view="view">
        <p v-if="!ui.entries">无法读取简历，请检查浏览器是否允许本地存储。</p>
        <article class="resume-card" v-for="r in ui.entries" :key="r.id" :data-file="r.id">
          <button
            class="resume-cover"
            data-act="switchFile"
            @click="actions.switchFile($event.currentTarget)"
            :aria-label="'打开' + r.title"
          >
            <PaperPreview class="resume-paper" :resume="r.resume" first-only placeholder />
          </button>
          <div class="resume-body">
            <div class="resume-title">
              <h2>
                <button
                  data-act="switchFile"
                  @click="actions.switchFile($event.currentTarget)"
                  :title="r.title"
                >
                  {{ r.title || '未命名简历' }}
                </button>
              </h2>
              <button
                v-if="r.id === ui.fileId"
                class="resume-versions"
                data-act="versions"
                @click="actions.versions()"
              >
                <Icon name="reset" :size="15" />历史版本
              </button>
            </div>
            <small
              >{{ r.created ? '创建于' : '更新于' }}
              {{ new Date(r.created || r.updated).toLocaleDateString('zh-CN') }}</small
            >
            <div class="resume-role">
              求职意向<strong>{{ r.role || '暂未填写' }}</strong>
            </div>
            <div class="resume-actions">
              <button
                class="btn blue"
                data-act="switchFile"
                @click="actions.switchFile($event.currentTarget)"
              >
                <Icon name="edit" />编辑
              </button>
              <button class="btn" data-act="renameFile" @click="actions.renameFile($event.currentTarget)">
                <Icon name="pen" />重命名
              </button>
              <button class="btn" data-act="copy" @click="actions.copy($event.currentTarget)">
                <Icon name="copy" />复制
              </button>
              <button class="btn" data-act="removeFile" @click="actions.removeFile($event.currentTarget)">
                <Icon name="trash" />删除
              </button>
            </div>
          </div>
        </article>
      </div>
      <section class="resumes-empty" :hidden="!ui.entries || ui.entries.length > 0">
        <div class="empty-papers" aria-hidden="true"><img src="mark.svg?v=3" alt="" /></div>
        <h2>还没有简历</h2>
        <p>从岗位模板开始，或导入之前备份的简历。</p>
        <a class="btn" href="#templates"><Icon name="layers" />浏览模板库</a>
      </section>
    </div>
  </div>
</template>
