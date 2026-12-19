<script setup>
import { computed, inject, ref, onBeforeUnmount } from 'vue'
import { catalog, roleExample } from '../model.js'
import PaperPreview from './PaperPreview.vue'
const { ui, actions } = inject('workspace')
const featured = ['folio', 'sprout', 'iris', 'sunset'].map((key) => ({
  ...catalog.find((item) => item.key === key),
  resume: roleExample(key),
}))
const key = ref('folio')
const hero = computed(() => roleExample(key.value))
const switching = ref(false)
let timer
function select(next) {
  clearTimeout(timer)
  switching.value = true
  timer = setTimeout(() => {
    key.value = next
    switching.value = false
  }, 110)
}
onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <div id="landing" role="main" aria-labelledby="welcome">
    <section class="sky">
      <div class="sky-grain" aria-hidden="true"></div>
      <div class="home-width hero">
        <div class="intro">
          <div class="hero-eyebrow">
            <span class="pulse-dot" aria-hidden="true"></span><span>现代中文简历工坊 · 本地运行零上传</span>
          </div>
          <h1 id="welcome">
            你的经历，<br />值得<span
              >被看见<svg viewBox="0 0 212 18" aria-hidden="true">
                <path
                  d="M4 13.5Q78 1 206 9.5"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="5.5"
                  stroke-linecap="round"
                /></svg
            ></span>
          </h1>
          <p>挑选 24 套精排岗位模板，边写边看真实 A4 纸面效果，一键智能适配一页并导出矢量 PDF。</p>
          <div class="home-actions">
            <button class="btn ink-cta" data-act="editor" @click="actions.editor($event.currentTarget)">
              <span>{{ ui.starting ? '开始制作简历' : '继续编辑' }}</span
              ><Icon name="arrow" />
            </button>
            <button class="btn soft-cta" data-act="new" @click="actions.new($event.currentTarget)">
              <Icon name="filePlus" /><span>自定义空白新建</span>
            </button>
          </div>
          <div class="hero-trust">
            <span><Icon name="shield" />数据仅存本机浏览器</span>
            <span><Icon name="fit" />精准 A4 分页排版</span>
            <span><Icon name="layers" />24 套行业模板免费用</span>
          </div>
        </div>
        <div class="hero-showcase" aria-label="实时模板效果预览">
          <div class="showcase-halo" aria-hidden="true"></div>
          <div class="showcase-stage">
            <div class="showcase-back" aria-hidden="true"></div>
            <div class="showcase-sheet">
              <PaperPreview id="hero-paper" :resume="hero" :class="{ switching }" first-only />
            </div>
            <div class="showcase-badge">
              <span class="badge-dot" aria-hidden="true"></span>
              <span>A4 矢量排版 · 实时预览</span>
            </div>
            <div class="showcase-dock" role="group" aria-label="快速预览首页模板风格">
              <button
                data-act="heroPreset"
                @click="select('folio')"
                data-key="folio"
                :aria-pressed="key === 'folio'"
              >
                <i style="--dot: #1165bd"></i>青蓝书签
              </button>
              <button
                data-act="heroPreset"
                @click="select('sprout')"
                data-key="sprout"
                :aria-pressed="key === 'sprout'"
              >
                <i style="--dot: #047667"></i>青竹侧栏
              </button>
              <button
                data-act="heroPreset"
                @click="select('iris')"
                data-key="iris"
                :aria-pressed="key === 'iris'"
              >
                <i style="--dot: #7055ba"></i>紫藤序章
              </button>
              <button
                data-act="heroPreset"
                @click="select('ink')"
                data-key="ink"
                :aria-pressed="key === 'ink'"
              >
                <i style="--dot: #2d4752"></i>墨韵留白
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section class="home-width featured" aria-labelledby="featured-title">
      <div class="section-head between">
        <div>
          <span class="eyebrow">CURATED TEMPLATES</span>
          <h2 id="featured-title">精选简历模板</h2>
        </div>
        <a class="more-link" href="#templates"><span>查看全部 24 套模板</span><Icon name="arrow" /></a>
      </div>
      <div id="featured-list">
        <a
          v-for="t in featured"
          :key="t.key"
          :href="'#templates/' + t.key"
          class="featured-card"
          :style="{ '--tone': t.color }"
        >
          <div class="featured-cover">
            <PaperPreview class="featured-page" :resume="t.resume" first-only />
          </div>
          <div class="featured-label">
            <i class="tone-dot"></i><strong>{{ t.role }}</strong
            ><span>{{ t.stage }}</span
            ><Icon name="right" :size="16" />
          </div>
        </a>
      </div>
    </section>

    <section class="home-width highlights" aria-labelledby="highlights-title">
      <div class="section-head">
        <span class="eyebrow">CRAFT &amp; EXPERIENCE</span>
        <h2 id="highlights-title">专为打磨一份好简历而设计</h2>
      </div>
      <div class="bento-grid">
        <article class="bento-card">
          <div class="bento-icon"><Icon name="edit" /></div>
          <h3>所见即所得 · 点击纸面直达</h3>
          <p>真实 1:1 A4 坐标渲染，点击简历上的任意一行即可精准定位编辑，支持行内加粗、斜体与下划线。</p>
        </article>
        <article class="bento-card">
          <div class="bento-icon"><Icon name="fit" /></div>
          <h3>智能一键适配一页</h3>
          <p>内容略超一页时自动计算可读范围内的最优间距，双页并排预览前后差异，一字不删呈现紧凑版面。</p>
        </article>
        <article class="bento-card">
          <div class="bento-icon"><Icon name="layout" /></div>
          <h3>模块自由重组 · 个人版式</h3>
          <p>拖拽排序、技能标签、双列清单与自定义字段名，可将调好的版面存为个人版式，下次一键复用。</p>
        </article>
        <article class="bento-card">
          <div class="bento-icon"><Icon name="shield" /></div>
          <h3>本地优先 · 矢量 PDF 导出</h3>
          <p>简历草稿、12 份自动历史版本与照片均保存在当前浏览器，本机引擎输出文字清晰可复制的 A4 PDF。</p>
        </article>
      </div>
    </section>

    <footer class="site-footer">
      <div class="home-width footer-inner">
        <div class="footer-brand">
          <img src="mark.svg?v=3" alt="" width="24" height="24" />
          <strong>纸上见</strong>
          <span>·</span>
          <small>所有内容仅存本机浏览器，投递前请核对示例信息</small>
        </div>
        <div class="footer-links">
          <button data-act="editor" @click="actions.editor($event.currentTarget)">进入编辑器</button>
          <a href="#templates">模板库</a>
          <a href="#resumes">我的简历</a>
          <button data-act="new" @click="actions.new($event.currentTarget)">自定义新建</button>
          <button data-act="help" @click="actions.help($event.currentTarget)">使用帮助</button>
        </div>
      </div>
    </footer>
  </div>
</template>
