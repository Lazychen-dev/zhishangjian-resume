<script setup>
defineProps({ available: Boolean })
const own = defineModel({ type: Boolean })
</script>
<template>
  <div class="cat-modes">
    <button data-act="catalogMode" data-mode="sample" :aria-pressed="!own" @click="own = false">
      岗位示例
    </button>
    <button
      data-act="catalogMode"
      data-mode="own"
      :aria-pressed="own"
      :disabled="!available"
      :title="available ? null : '当前简历为空'"
      @click="own = true"
    >
      我的内容
    </button>
  </div>
</template>
