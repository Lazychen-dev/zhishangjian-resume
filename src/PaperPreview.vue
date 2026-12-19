<script setup>
import { onMounted, onBeforeUnmount, ref, watch } from 'vue'
import { paintPreview, previewScale } from './previews.js'
const props = defineProps({ resume: Object, firstOnly: Boolean, placeholder: Boolean })
const emit = defineEmits(['pages'])
const root = ref(null)
let observer
function draw() {
  const page = root.value
  if (!props.resume) {
    page.textContent = '预览不可用'
    return
  }
  const count = paintPreview(page, props.resume, props.firstOnly)
  if (props.placeholder && !page.querySelector('.piece')) page.textContent = '空白简历'
  emit('pages', count)
}
onMounted(() => {
  draw()
  observer = new ResizeObserver(() => previewScale(root.value))
  observer.observe(root.value)
})
watch(() => props.resume, draw, { deep: true, flush: 'post' })
onBeforeUnmount(() => observer?.disconnect())
</script>

<template>
  <div ref="root" aria-hidden="true" inert></div>
</template>
