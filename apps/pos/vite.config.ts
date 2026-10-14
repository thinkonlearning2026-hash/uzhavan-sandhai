import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Ulavan Santhai POS — runs as a plain browser tab on the counter PC.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5176,
    strictPort: true,
  },
});
