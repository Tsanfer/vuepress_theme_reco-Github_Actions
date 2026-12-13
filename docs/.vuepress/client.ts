import { defineClientConfig } from 'vuepress/client'
import { createApp } from 'vue'
import XmPlayer from './components/XmPlayer.vue'

export default defineClientConfig({
  enhance({ app }) {
    app.component('XmPlayer', XmPlayer)
    if (typeof window === 'undefined') return
    window.setTimeout(() => {
      if (document.getElementById('global-xm-player')) return
      const mountPoint = document.createElement('div')
      mountPoint.id = 'global-xm-player'
      document.body.appendChild(mountPoint)
      createApp(XmPlayer).mount(mountPoint)
    }, 0)
  },
})
