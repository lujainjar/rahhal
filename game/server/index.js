// Serves the built game. Add small API routes here if the game needs to save something (for example finished rounds).
import express from 'express';
import compression from 'compression';
import { fileURLToPath } from 'node:url';

const dist = fileURLToPath(new URL('../dist', import.meta.url));
const app = express();
app.use(compression());
app.use('/assets', express.static(dist + '/assets', { maxAge: '1y', immutable: true, fallthrough: false }));
app.use(express.static(dist, { maxAge: '1h' }));

const port = Number(process.env.PORT) || 5000;
app.listen(port, '0.0.0.0', () => console.log(`Live like a local is running on port ${port}`));
