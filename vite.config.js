import { defineConfig } from 'vite'
import { fill } from './src/render.js'

export default defineConfig({
  plugins: [{ name: 'fill-lists', transformIndexHtml: { order: 'pre', handler: fill } }],
  server: { host: '127.0.0.1', port: 4927, strictPort: true },
  preview: { host: '127.0.0.1', port: 4927, strictPort: true },
  build: { target: 'es2022' },
  test: { globals: true },
})
