import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: './',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: false,
    chunkSizeWarningLimit: 850,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three/')) return 'three-core';
          if (id.includes('node_modules/@react-three/') || id.includes('node_modules/three-stdlib/')) {
            return 'r3f-drei';
          }
          if (id.includes('node_modules/react/') || id.includes('node_modules/react-dom/')) {
            return 'react-vendor';
          }
          if (id.includes('node_modules/lucide-react/')) return 'lucide-icons';
          if (id.includes('/src/data/domains/') || id.includes('/src/data/cross-domain-connections.json')) {
            return 'arch-data';
          }
          if (
            id.includes('/src/primitives/') ||
            id.includes('/src/theme/') ||
            id.includes('/src/store/') ||
            id.includes('/src/schema/')
          ) {
            return 'atlas-core';
          }
          if (id.includes('/src/models/osb/')) return 'osb-models';
          if (id.includes('/src/models/microvm/') || id.includes('/src/models/fastlet/')) {
            return 'fsb-models';
          }
          return undefined;
        },
      },
    },
  },
  server: {
    host: '127.0.0.1',
    port: 4290,
  },
});
