import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  server: { proxy: { '/api': 'http://localhost:4000' } },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three/')) {
            if (/math\//.test(id)) return 'three-math';
            if (/renderers\//.test(id)) return 'three-renderers';
            if (/cameras\//.test(id)) return 'three-cameras';
            if (/scenes\//.test(id)) return 'three-scenes';
            return 'three-rest';
          }
        },
      },
    },
  },
})
