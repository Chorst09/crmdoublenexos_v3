import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'

// Agrupa dependencias em poucos chunks estaveis: sem isso, abrir um modulo
// baixa dezenas de chunks minusculos (ex.: um por icone do lucide), e cada
// requisicao paga o TTFB do servidor. Bibliotecas pesadas ficam isoladas
// para so baixarem nas telas que as usam.
function manualChunks(id) {
  if (!id.includes('node_modules')) return undefined
  if (/[\\/]node_modules[\\/](react|react-dom|scheduler|react-router|react-router-dom)[\\/]/.test(id)) return 'vendor-react'
  if (id.includes('@radix-ui')) return 'vendor-radix'
  if (id.includes('lucide-react')) return 'vendor-icons'
  if (id.includes('plotly')) return 'vendor-plotly'
  if (id.includes('tldraw') || id.includes('@tldraw')) return 'vendor-tldraw'
  if (id.includes('@xyflow')) return 'vendor-xyflow'
  if (id.includes('recharts') || id.includes('d3-')) return 'vendor-recharts'
  if (id.includes('chart.js') || id.includes('react-chartjs-2')) return 'vendor-chartjs'
  if (id.includes('jspdf') || id.includes('html2canvas') || id.includes('html-to-image') || id.includes('jszip')) return 'vendor-export'
  if (id.includes('firebase') || id.includes('@firebase')) return 'vendor-firebase'
  return 'vendor'
}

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
    // CSS dividido por rota: o CSS de um modulo so baixa ao abri-lo,
    // em vez de um unico arquivo global para o sistema inteiro.
    cssCodeSplit: true,
    rollupOptions: {
      output: {
        manualChunks
      }
    }
  }
})
