import { createApp } from 'vue'
import App from './App.vue'
import Icon from './Icon.vue'
import { parseDoc } from '../model.js'
import { renderSheets } from '../paper.js'

if (location.search === '?print' && location.pathname === '/editor') {
  // PDF generation uses a fresh browser context and never opens the editor's draft.
  document.body.classList.remove('site')
  document.body.innerHTML =
    '<main><div class="stage"><div id="viewport"><div id="sheets"></div></div></div></main>'
  window.renderForPrint = (data) => {
    const resume = parseDoc(data)
    document.title = resume.title
    renderSheets(resume)
  }
} else {
  createApp(App).component('Icon', Icon).mount(document.body)
}
