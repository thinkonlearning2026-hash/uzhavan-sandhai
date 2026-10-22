import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

// Vite marks its built <script type="module"> tag "crossorigin" by
// default (for subresource-integrity on a real HTTPS deployment) — but
// Chromium silently refuses to execute a crossorigin-marked script
// when the page is loaded over file://, which is exactly how the
// packaged Electron app loads its UI. No error dialog, just a blank
// white window. Strips it from the built HTML since this app is never
// served over a real origin that needs it.
function stripCrossorigin(): Plugin {
  return {
    name: 'strip-crossorigin',
    transformIndexHtml(html) {
      return html.replace(/ crossorigin/g, '');
    },
  };
}

// Ulavan Santhai POS — runs as its own desktop app (Electron) on the
// counter PC, wrapping this same web app. base: './' makes the built
// asset paths relative, which the packaged app needs since it loads
// dist/index.html straight off disk (file://), not from a web server
// where absolute "/" paths would resolve correctly.
export default defineConfig({
  plugins: [react(), stripCrossorigin()],
  base: './',
  server: {
    port: 5176,
    strictPort: true,
  },
});
