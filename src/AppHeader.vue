<script setup>
import { inject } from 'vue'
const { ui, actions, stack, future, statusClick } = inject('workspace')
</script>

<template>
  <header class="bar">
    <button
      class="brand"
      data-act="home"
      @click="actions.home($event.currentTarget)"
      aria-label="纸上见，返回首页"
      title="返回首页"
    >
      <img src="mark.svg?v=3" alt="" width="34" height="34" />
      <svg viewBox="0 0 294 96" aria-hidden="true">
        <g
          fill="none"
          stroke="currentColor"
          stroke-width="10.1"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path
            d="M23 10 8 37l19-3m6-11L10 61l20-5M8 82l22-7M82 10Q63 17 43 18v65l15-6M43 45l43-5M64 17C65 49 73 77 84 84l5-12"
          />
          <path d="M142 11v69m2-41h30M108 81h78" />
          <path d="M218 57V15h59v42M248 34c0 30-8 42-39 51m45-32v21q0 9 10 9h13q8 0 8-11" />
        </g>
      </svg>
    </button>
    <nav class="home-nav" aria-label="主导航">
      <div class="nav-links">
        <a href="#home" :aria-current="ui.page === 'home' ? 'page' : null">首页</a>
        <a href="#templates" :aria-current="ui.page === 'templates' ? 'page' : null">模板库</a>
        <a href="#resumes" :aria-current="ui.page === 'resumes' ? 'page' : null">我的简历</a>
        <a href="#agent" :aria-current="ui.page === 'agent' ? 'page' : null">AI 工作台</a>
        <button data-act="help" @click="actions.help($event.currentTarget)">使用帮助</button>
      </div>
      <div class="nav-actions">
        <a href="#profile" class="profile-link" aria-label="个人中心" title="个人中心"
          :aria-current="ui.page === 'profile' ? 'page' : null">
          <Icon name="user" :size="16" /><span>个人中心</span>
        </a>
        <button
          class="btn blue resume-edit"
          data-act="editor"
          @click="actions.editor($event.currentTarget)"
          :hidden="ui.page !== 'templates' || (ui.starting && !ui.fromEditor)"
        >
          <span>返回编辑器</span><Icon name="arrow" />
        </button>
      </div>
    </nav>
    <span class="separator"></span>
    <div class="file-actions">
      <button
        id="doc"
        data-act="menu"
        @click="actions.menu($event.currentTarget)"
        aria-haspopup="menu"
        :aria-expanded="ui.menu"
        title="简历文件"
      >
        <b>{{ ui.doc.title }}</b
        ><Icon name="down" />
      </button>
      <div id="fileMenu" class="popup" :hidden="!ui.menu">
        <button @click="actions.profile()">
          <Icon name="user" /><span>个人中心</span>
        </button>
        <button @click="actions.agent()">
          <Icon name="sparkles" /><span>AI 工作台</span>
        </button>
        <button data-act="library" @click="actions.library($event.currentTarget)">
          <Icon name="folder" /><span>我的简历</span>
        </button>
        <button data-act="copy" @click="actions.copy($event.currentTarget)">
          <Icon name="copy" /><span>复制为新版本</span>
        </button>
        <button data-act="versions" @click="actions.versions($event.currentTarget)">
          <Icon name="reset" /><span>历史版本</span>
        </button>
        <button data-act="rename" @click="actions.rename($event.currentTarget)">
          <Icon name="pen" /><span>重命名</span>
        </button>
        <hr />
        <button data-act="new" @click="actions.new($event.currentTarget)">
          <Icon name="filePlus" /><span>自定义新建</span>
        </button>
        <button data-act="saveStructure" @click="actions.saveStructure($event.currentTarget)">
          <Icon name="layout" /><span>保存为个人版式</span>
        </button>
        <hr />
        <button data-act="backup" @click="actions.backup($event.currentTarget)">
          <Icon name="download" /><span>备份简历文件</span><kbd>⌘S</kbd>
        </button>
        <button data-act="import" @click="actions.import($event.currentTarget)">
          <Icon name="upload" /><span>导入简历文件</span>
        </button>
        <hr />
        <button data-act="sample" @click="actions.sample($event.currentTarget)">
          <Icon name="sparkles" /><span>载入示例简历</span>
        </button>
      </div>
    </div>
    <div id="saveStatus" role="status" title="简历仅保存在当前浏览器" @click="statusClick">
      <template v-if="!ui.starting">
        <span class="status-dot"></span>
        <span>{{ ui.saved ? '已保存' : ui.conflict ? '另一窗口已修改，点此另存' : '保存失败，请备份' }}</span>
      </template>
    </div>
    <button class="catalog-open" data-act="templates" @click="actions.templates($event.currentTarget)">
      <Icon name="layers" /><span>模板库</span>
    </button>
    <div class="history" role="group" aria-label="历史操作">
      <button
        class="ico"
        :disabled="!stack.length"
        data-act="undo"
        @click="actions.undo($event.currentTarget)"
        title="撤销 (⌘/Ctrl Z)"
        aria-label="撤销"
      >
        <Icon name="undo" />
      </button>
      <button
        class="ico"
        :disabled="!future.length"
        data-act="redo"
        @click="actions.redo($event.currentTarget)"
        title="重做 (⌘/Ctrl Shift Z)"
        aria-label="重做"
      >
        <Icon name="redo" />
      </button>
    </div>
    <span class="separator"></span>
    <button data-act="preview" @click="actions.preview($event.currentTarget)" class="btn preview-btn">
      <Icon :name="ui.preview ? 'edit' : 'eye'" /><span>{{ ui.preview ? '返回编辑' : '预览' }}</span>
    </button>
    <button
      data-act="export"
      @click="actions.export($event.currentTarget)"
      class="btn blue export-btn"
      :disabled="ui.exporting"
    >
      <Icon v-if="!ui.exporting" name="download" /><span>{{ ui.exporting ? '正在生成…' : '导出 PDF' }}</span>
    </button>
  </header>
</template>
