import { defineConfig } from 'vite';

export default defineConfig({
  // Replit shows the dev page through its own changing web address, so any host is allowed in dev.
  server: { host: '0.0.0.0', port: 5000, strictPort: true, allowedHosts: true },
  // index.html is the whole city. street.html is the older hand-made piece of Rainbow Street: it no longer builds, so it is
  // left out unless asked for with STREET=1. So a plain `npm run build` (Replit, Windows too) makes the city.
  build: { target: 'esnext', chunkSizeWarningLimit: 4000, rollupOptions: { input: process.env.STREET ? ['index.html', 'street.html'] : ['index.html'] } },
});
