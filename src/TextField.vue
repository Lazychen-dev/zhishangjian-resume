<script setup>
import { inject } from 'vue'
defineProps({
  record: Object,
  field: String,
  label: String,
  limit: { type: Number, default: 160 },
  placeholder: String,
  index: Number,
})
const { inputValue, isSample } = inject('workspace')
</script>

<template>
  <label class="field">
    <span v-if="isSample(field, index)" class="sample-label">示例</span>{{ label }}
    <input
      type="text"
      :maxlength="limit"
      :value="record[field] || ''"
      :data-field="field"
      :placeholder="placeholder || '请输入' + label"
      @input="inputValue(record, field, $event.target)"
    />
  </label>
</template>
