<script setup>
import { computed, inject } from 'vue'
import { personal } from '../model.js'
import TextField from './TextField.vue'
const { ui, actions, isSample } = inject('workspace')
const person = computed(() => ui.doc.person)
const entries = Object.entries(personal)
</script>

<template>
  <div class="edit-head">
    <h3><Icon name="user" :size="16" />基本信息</h3>
  </div>
  <div class="photo">
    <img v-if="person.photo" :src="person.photo" alt="简历头像" />
    <Icon v-else name="user" :size="35" />
    <div>
      <button class="btn" data-act="photo" @click="actions.photo()">
        <Icon name="upload" :size="15" />{{ person.photo ? '更换' : '上传' }}照片
      </button>
      <button
        v-if="person.photo"
        class="ico"
        data-act="clearPhoto"
        title="移除照片"
        @click="actions.clearPhoto()"
      >
        <Icon name="trash" :size="17" />
      </button>
      <p><span v-if="isSample('photo')" class="sample-label">示例</span>支持 JPG、PNG、WebP</p>
    </div>
  </div>
  <TextField
    v-for="[key, label] in entries.slice(0, 6)"
    :key="key"
    :record="person"
    :field="key"
    :label="label"
  />
  <div class="pair">
    <TextField
      v-for="[key, label] in entries.slice(6, 8)"
      :key="key"
      :record="person"
      :field="key"
      :label="label"
    />
  </div>
  <details :open="!!(person.more.length || person.status || person.birth || person.site)">
    <summary>更多信息</summary>
    <TextField
      v-for="[key, label] in entries.slice(8)"
      :key="key"
      :record="person"
      :field="key"
      :label="label"
    />
    <div v-for="(item, i) in person.more" :key="i" class="pair more" :data-more="i">
      <TextField :record="item" field="key" label="名称" :limit="20" />
      <TextField :record="item" field="value" label="内容" />
      <button
        class="ico"
        title="移除信息"
        data-act="delMore"
        :data-i="i"
        @click="actions.delMore($event.currentTarget)"
      >
        <Icon name="x" :size="17" />
      </button>
    </div>
    <button class="add" data-act="more" @click="actions.more()"><Icon name="plus" />新增信息</button>
  </details>
</template>
