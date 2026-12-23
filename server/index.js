import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { Server } from 'socket.io';
import * as db from './db.js';
import { pickSite } from './site.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const app = express();
app.use('/hd', express.static(path.join(root, 'public/hd'), { maxAge: '1d' }));       // models and textures for the realistic graphics
app.use('/audio', express.static(path.join(root, 'public/audio'), { maxAge: '7d' }));       // the ?v= number in audio.js goes up when a file changes
app.use(express.static(path.join(root, 'public')));
app.get('/shared/site.js', (_, res) => res.type('js').set('Cache-Control', 'no-cache').send(`export const SITE = ${JSON.stringify(globalThis.KW_SITE)};`));
app.use('/shared', express.static(path.join(root, 'shared')));
app.use('/vendor', express.static(path.join(root, 'node_modules/three/build')));
app.use('/vendor/addons', express.static(path.join(root, 'node_modules/three/examples/jsm')));
app.get('/healthz', (_, res) => res.send('ok'));

const server = http.createServer(app);
const io = new Server(server, { pingInterval: 10000, pingTimeout: 20000 });

await db.initDb();
const SITE = await pickSite(db);                         // before the land is made, because the city shapes it
const { Game } = await import('./game.js');
const game = new Game(io, db);
await game.init();
io.on('connection', s => game.connect(s));

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Kinwild running on http://localhost:${PORT}`));

async function shutdown() { try { await game.saveAll(); } catch (e) { console.error(e); } process.exit(0); }
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
