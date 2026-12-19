<script setup>
import { inject } from 'vue'
defineProps({
  field: String,
  label: String,
  options: Object,
  value: String,
  type: { type: String, default: 'style' },
})
const { actions } = inject('workspace')
const short = (text) => (text === '跟随原版' ? '默认' : text === '色块页头' ? '色块' : text)
</script>

<template>
  <div class="seg-block">
    <span class="seg-label">{{ label }}</span>
    <div
      class="seg-group"
      :class="{ 'grid-3': field === 'sectionTitle' }"
      :style="{ '--cols': Object.keys(options).length }"
      role="group"
      :aria-label="label"
    >
      <button
        v-for="(text, key) in options"
        :key="key"
        data-act="setSeg"
        :data-seg-type="type"
        :data-seg-key="field"
        :data-seg-val="key"
        :aria-pressed="value === key"
        :title="text"
        @click="actions.setSeg($event.currentTarget)"
      >
        {{ short(text) }}
      </button>
    </div>
  </div>
</template>
