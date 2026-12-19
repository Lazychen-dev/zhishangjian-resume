<script setup>
defineProps({ hasResume: Boolean, hasProfile: Boolean, usingProfile: Boolean })
const emit = defineEmits(['edit', 'switchSource'])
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
      @click="hasResume || hasProfile ? own = true : emit('edit')"
    >
      我的内容
    </button>
  </div>
  <div v-if="own" class="cat-content-source">
    <span><Icon name="user" :size="15" />{{ usingProfile ? '个人中心' : '当前简历' }}</span>
    <button v-if="hasResume && hasProfile" class="link" @click="emit('switchSource')">
      {{ usingProfile ? '切到当前简历' : '切到个人中心' }}
    </button>
    <button class="link" @click="emit('edit')">
      <Icon name="pen" :size="14" />{{ hasProfile ? '编辑个人资料' : '填写个人资料' }}
    </button>
  </div>
</template>
