import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { kairovoltApi } from './server/vite-plugin';

const sustitutoCrypto = fileURLToPath(new URL('./src/demo/navegador/node-crypto.ts', import.meta.url));

/** El backend demo corre también dentro del navegador: solo allí `node:crypto` se resuelve a un sustituto local. */
const cryptoDemoNavegador = (): Plugin => ({
  name: 'kairovolt-crypto-demo',
  enforce: 'pre',
  resolveId(id) {
    return id === 'node:crypto' && this.environment.config.consumer === 'client' ? sustitutoCrypto : null;
  },
});

export default defineConfig({
  plugins: [cryptoDemoNavegador(), react(), kairovoltApi()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    dedupe: ['react', 'react-dom'],
  },
  optimizeDeps: {
    include: ['react', 'react-dom', 'react-router-dom', 'lucide-react'],
  },
  test: { environment: 'node', include: ['src/**/*.test.ts', 'server/**/*.test.ts', 'supabase/**/*.test.ts'] },
});
