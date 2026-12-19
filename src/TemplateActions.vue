<script setup>
import { computed, inject } from 'vue'
const props = defineProps({ item: Object, own: Boolean, fresh: Boolean, profilePreview: Object })
const { ui, actions } = inject('workspace')
const current = computed(() => !props.fresh && ui.doc.style.template === props.item.key)
</script>

<template>
  <div class="cat-buttons">
    <button
      v-if="own"
      class="btn"
      data-act="useExample"
      :data-key="item.key"
      @click="actions.useExample(item)"
    >
      用示例新建<Icon name="arrow" :size="15" />
    </button>
    <button
      v-if="profilePreview"
      class="btn blue"
      data-act="useProfile"
      :data-key="item.key"
      @click="actions.useProfile(profilePreview, item)"
    >
      用我的内容新建
    </button>
    <button
      v-else
      class="btn"
      :class="{ blue: own }"
      :data-act="fresh ? 'blankTemplate' : 'applyLayout'"
      :data-key="item.key"
      :disabled="current"
      @click="fresh ? actions.blankTemplate(item) : actions.applyLayout(item)"
    >
      {{ fresh ? '从空白新建' : current ? '当前版式' : '只换版式'
      }}<Icon v-if="!fresh" :name="current ? 'check' : 'arrow'" :size="15" />
    </button>
    <button
      v-if="!own"
      class="btn blue"
      data-act="useExample"
      :data-key="item.key"
      @click="actions.useExample(item)"
    >
      用示例新建<Icon name="arrow" :size="15" />
    </button>
  </div>
</template>
