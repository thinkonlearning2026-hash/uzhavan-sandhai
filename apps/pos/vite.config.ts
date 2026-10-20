import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Ulavan Santhai POS — runs as its own desktop app (Electron) on the
// counter PC, wrapping this same web app. base: './' makes the built
// asset paths relative, which the packaged app needs since it loads
// dist/index.html straight off disk (file://), not from a web server
// where absolute "/" paths would resolve correctly.
export default defineConfig({
  plugins: [react()],
  base: './',
  server: {
    port: 5176,
    strictPort: true,
  },
});
