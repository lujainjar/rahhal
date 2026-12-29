import { defineConfig } from 'vite';

export default defineConfig({
  // Replit shows the dev page through its own changing web address, so any host is allowed in dev.
  server: { host: '0.0.0.0', port: 5000, strictPort: true, allowedHosts: true },
  // CITY=1 builds only the city, so code used only by the old street is shaken off
  // two pages: index.html is the whole city, street.html is the older hand-made piece of Rainbow Street
  build: { target: 'esnext', chunkSizeWarningLimit: 4000, rollupOptions: { input: process.env.CITY ? ['index.html'] : ['index.html', 'street.html'] } },
});
