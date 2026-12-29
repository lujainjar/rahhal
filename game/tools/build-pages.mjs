// Makes the play page for GitHub Pages: ../index.html and ../play/. Run with: npm run pages
// The page takes its map, pictures and people straight from game/public, so nothing is stored twice.
import { build } from 'vite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const game = fileURLToPath(new URL('..', import.meta.url)), root = path.resolve(game, '..'), out = path.join(game, '.pages');
if (!fs.existsSync(path.join(root, '.nojekyll'))) { console.error('This only works inside the GitHub repo, where the game is in the folder "game".'); process.exit(1); }
process.env.VITE_DATA = './game/public/';
const names = { entryFileNames: 'play/[name].js', chunkFileNames: 'play/[name].js', assetFileNames: 'play/[name][extname]' };
await build({ configFile: false, root: game, base: './', publicDir: false, build: { outDir: out, emptyOutDir: true, assetsDir: 'play', target: 'esnext', chunkSizeWarningLimit: 4000, rollupOptions: { input: path.join(game, 'index.html'), output: names } }, worker: { rollupOptions: { output: names } } });
fs.rmSync(path.join(root, 'play'), { recursive: true, force: true });
fs.cpSync(path.join(out, 'play'), path.join(root, 'play'), { recursive: true });
fs.copyFileSync(path.join(out, 'index.html'), path.join(root, 'index.html'));
fs.rmSync(out, { recursive: true, force: true });
console.log('Done. Commit index.html and play/, then push: the play link updates in a few minutes.');
