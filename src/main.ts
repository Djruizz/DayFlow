import { createApp } from 'vue'
import { createPinia } from 'pinia'
import './style.css'
import App from './App.vue'

if (typeof window !== 'undefined') {
  const isStandalone =
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  const isAppleMobile =
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

  if (isStandalone) {
    document.documentElement.classList.add('is-standalone')
  }
  if (isStandalone && isAppleMobile) {
    document.documentElement.classList.add('is-ios-standalone')
  }
}

const app = createApp(App)
app.use(createPinia())
app.mount('#app')
