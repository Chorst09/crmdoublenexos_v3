import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src/precificacao')
    }
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:3100',
        changeOrigin: true,
        secure: false
      },
      '/uploads': {
        target: 'http://localhost:3100',
        changeOrigin: true,
        secure: false
      }
    }
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    // CSS dividido por rota: o CSS de um modulo so baixa ao abri-lo.
    cssCodeSplit: true
    // SEM manualChunks: agrupar dependencias em chunks manuais criou
    // dependencia circular com o React (vendor generico importando
    // PureComponent de um React ainda nao inicializado) e quebrou a
    // abertura do sistema em producao (2026-12-17). O cache imutavel
    // de assets (.htaccess) ja cobre a maior parte do ganho.
  }
})
