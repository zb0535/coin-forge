/**
 * wrangler 없이 로컬에서 돌려 보는 개발 서버 (Node 22+).
 *   node scripts/dev-server.js [port]
 * D1 대신 node:sqlite 파일 DB를 쓰고, public/ 정적 파일을 서빙한다.
 */
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import worker from '../src/index.js';
import { D1Shim } from '../test/d1-shim.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const publicDir = path.join(root, 'public');
const dataDir = path.join(root, '.local');
const dbFile = path.join(dataDir, 'coinforge.db');
const port = Number(process.argv[2] || process.env.PORT || 8788);

mkdirSync(dataDir, { recursive: true });

const db = new D1Shim(dbFile);
db.db.exec(readFileSync(path.join(root, 'schema.sql'), 'utf8'));

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

const ASSETS = {
  async fetch(request) {
    const url = new URL(request.url);
    let rel = decodeURIComponent(url.pathname);
    if (rel === '/' || rel === '') rel = '/index.html';
    const filePath = path.join(publicDir, rel);
    if (!filePath.startsWith(publicDir) || !existsSync(filePath)) {
      return new Response('Not found', { status: 404 });
    }
    const body = await readFile(filePath);
    return new Response(body, {
      status: 200,
      headers: { 'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream' },
    });
  },
};

const env = {
  DB: db,
  ASSETS,
  PIN_PEPPER: process.env.PIN_PEPPER || 'local-dev-pepper',
  ACTION_COOLDOWN_MS: process.env.ACTION_COOLDOWN_MS ?? '',
};

const server = http.createServer(async (req, res) => {
  try {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const body = chunks.length ? Buffer.concat(chunks) : undefined;
    const headers = new Headers();
    for (const [key, value] of Object.entries(req.headers)) {
      if (value !== undefined) headers.set(key, Array.isArray(value) ? value.join(', ') : value);
    }
    const request = new Request(`http://localhost:${port}${req.url}`, {
      method: req.method,
      headers,
      body: req.method === 'GET' || req.method === 'HEAD' ? undefined : body,
    });
    const response = await worker.fetch(request, env);
    res.writeHead(response.status, Object.fromEntries(response.headers));
    const buffer = Buffer.from(await response.arrayBuffer());
    res.end(buffer);
  } catch (err) {
    console.error(err);
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('server error');
  }
});

server.listen(port, () => {
  console.log(`Coin Forge dev server → http://localhost:${port}`);
  console.log(`DB: ${dbFile}`);
});
