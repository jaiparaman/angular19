import { defineConfig } from 'vite';
import { resolve } from 'path';

export default defineConfig({
  server: {
    headers: {
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cross-Origin-Embedder-Policy': 'require-corp',
    },
    fs: {
      allow: ['..']
    },
    // Ensure proper MIME type for WASM files
    middlewareMode: false,
  },
  optimizeDeps: {
    exclude: ['@sqlite.org/sqlite-wasm'],
  },
  assetsInclude: ['**/*.wasm'],
  define: {
    // Help with WASM loading
    global: 'globalThis',
  },
  resolve: {
    alias: {
      // Ensure proper resolution of sqlite wasm files
      '@sqlite-wasm': resolve(__dirname, 'node_modules/@sqlite.org/sqlite-wasm/sqlite-wasm/jswasm')
    }
  }
});
