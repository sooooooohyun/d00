import { resolve } from 'node:path'
import { text } from 'node:stream/consumers'
import { pathToFileURL } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

/** 개발 서버에서만: backend 코드를 배포하지 않고 이 컴퓨터에서 돌린다. */
const localBackend: Plugin = {
  name: 'local-backend',
  apply: 'serve',
  async configureServer(server) {
    // Vercel에는 frontend 폴더만 올라가므로 여기서 필요할 때만 불러온다.
    const file = pathToFileURL(resolve(import.meta.dirname, '../tools/local-backend.mjs')).href
    const { handleLocal } = await import(file)
    server.middlewares.use('/local-api', async (request, response) => {
      const answer = handleLocal(await text(request))
      response.setHeader('Content-Type', 'application/json;charset=utf-8')
      response.end(answer)
    })
  },
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    localBackend,
    // 앱 파일만 저장한다. Apps Script 요청은 옛 상태가 남지 않게 저장하지 않는다.
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        // 색을 바꿀 때 src/theme.css, index.html과 맞춘다.
        name: 'd00',
        short_name: 'd00',
        description: '1d100 판타지 TRPG',
        lang: 'ko',
        start_url: '/',
        display: 'standalone',
        background_color: '#f4f5f7',
        theme_color: '#f4f5f7',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
})
