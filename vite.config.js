import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'
import { Buffer } from 'node:buffer'
import { fileURLToPath } from 'node:url'

const rootDir = path.dirname(fileURLToPath(import.meta.url))
const tmdbImagePath = /^\/[a-zA-Z0-9._/-]+\.(?:jpg|jpeg|png|webp)$/i

function recapImageProxy() {
  return {
    name: 'cinesorte-recap-image-proxy',
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        const requestUrl = new URL(request.url || '/', 'http://localhost')
        if (requestUrl.pathname !== '/api/recap-image') {
          next()
          return
        }

        const imagePath = requestUrl.searchParams.get('path') || ''
        if (!tmdbImagePath.test(imagePath) || imagePath.includes('..')) {
          response.statusCode = 400
          response.end('Caminho de imagem inválido.')
          return
        }

        try {
          const imageResponse = await fetch(`https://image.tmdb.org/t/p/w500${imagePath}`)
          if (!imageResponse.ok) {
            response.statusCode = imageResponse.status
            response.end('Imagem não encontrada.')
            return
          }

          response.statusCode = 200
          response.setHeader('Content-Type', imageResponse.headers.get('content-type') || 'image/jpeg')
          response.setHeader('Cache-Control', 'public, max-age=86400')
          response.end(Buffer.from(await imageResponse.arrayBuffer()))
        } catch {
          response.statusCode = 502
          response.end('Não foi possível carregar a imagem.')
        }
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), recapImageProxy()],
  resolve: {
    alias: {
      '@': path.resolve(rootDir, 'src'),
      '@app': path.resolve(rootDir, 'src/app'),
      '@features': path.resolve(rootDir, 'src/features'),
      '@shared': path.resolve(rootDir, 'src/shared'),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined
          const normalizedId = id.split(path.sep).join('/')
          if (
            normalizedId.includes('/node_modules/react/') ||
            normalizedId.includes('/node_modules/react-dom/') ||
            normalizedId.includes('/node_modules/scheduler/') ||
            normalizedId.includes('/node_modules/react-router/') ||
            normalizedId.includes('/node_modules/react-router-dom/') ||
            normalizedId.includes('/node_modules/react-helmet-async/')
          ) return 'vendor-react'
          return undefined
        },
      },
    },
  },
})
