<script setup>
import { provide } from 'vue'
import { useWorkspace } from './useWorkspace.js'
import AppHeader from './AppHeader.vue'
import HomePage from './HomePage.vue'
import TemplateGallery from './TemplateGallery.vue'
import ResumeLibrary from './ResumeLibrary.vue'
import AgentWorkspace from './AgentWorkspace.vue'
import ProfilePage from './ProfilePage.vue'
import ResumeEditor from './ResumeEditor.vue'

const workspace = useWorkspace()
provide('workspace', workspace)
const { ui, actions, handleDialog, readPhoto, readBackup } = workspace
</script>

<template>
  <AppHeader />
  <HomePage v-if="ui.page === 'home'" />
  <TemplateGallery v-else-if="ui.page === 'templates'" :key="ui.routeKey" />
  <ResumeLibrary v-else-if="ui.page === 'resumes'" />
  <ProfilePage v-else-if="ui.page === 'profile'" />
  <KeepAlive>
    <AgentWorkspace v-if="ui.page === 'agent'" />
  </KeepAlive>
  <ResumeEditor />
  <div class="shade" data-act="closePanel" @click="actions.closePanel($event.currentTarget)"></div>
  <div class="mobile-nav">
    <button data-act="side" @click="actions.side($event.currentTarget)">
      <Icon name="layers" /><span>模块</span>
    </button>
    <button data-act="edit" @click="actions.edit($event.currentTarget)">
      <Icon name="edit" /><span>内容编辑</span>
    </button>
    <button data-act="style" @click="actions.style($event.currentTarget)">
      <Icon name="tune" /><span>样式设置</span>
    </button>
  </div>
  <dialog id="dialog" aria-labelledby="dialogTitle" @click="handleDialog"></dialog>
  <div id="toast" role="status" :hidden="!ui.toast">{{ ui.toast }}</div>
  <input type="file" id="photo" accept="image/jpeg,image/png,image/webp" hidden @change="readPhoto" />
  <input type="file" id="restore" accept=".json" hidden @change="readBackup" />
</template>
