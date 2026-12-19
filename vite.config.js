import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue({ template: { transformAssetUrls: false } })],
  define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  build: {
    // A classic script also runs from file:// after an offline build.
    lib: { entry: 'src/main.js', formats: ['iife'], name: 'ResumeApp', fileName: () => 'app.js' },
  },
})
