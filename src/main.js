import { createApp } from 'vue'
import App from './App.vue'
import './style.css'
import { applyTheme, getInitialTheme } from './lib/theme.js'

applyTheme(getInitialTheme())

createApp(App).mount('#app')

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {})
  })
}
