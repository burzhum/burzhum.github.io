import { defineConfig } from 'vite'

export default defineConfig({
  server: { host: '127.0.0.1', port: 4927, strictPort: true },
  preview: { host: '127.0.0.1', port: 4927, strictPort: true },
  build: { target: 'es2022' },
  test: { globals: true },
})
