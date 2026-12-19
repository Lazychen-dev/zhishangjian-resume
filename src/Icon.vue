<script setup>
import { paths } from '../icons.js'
defineProps({ name: String, size: { type: Number, default: 18 } })
</script>

<template>
  <svg
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    aria-hidden="true"
    stroke="currentColor"
    fill="none"
    stroke-linecap="round"
    stroke-linejoin="round"
    :stroke-width="name === 'grip' ? 3.2 : 1.75"
  >
    <path :d="paths[name]" />
  </svg>
</template>
