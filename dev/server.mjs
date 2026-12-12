import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

const ROOT = process.cwd();
const PORT = Number(process.env.PORT || 4173);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
};

const clients = new Set();
let debounceTimer = null;

function broadcastReload() {
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    for (const res of clients) {
      res.write('data: reload\n\n');
    }
  }, 80);
}

for (const entry of ['css', 'Styles', 'dev', 'base.css', 'main.css', 'HehVision.theme.css']) {
  const full = path.join(ROOT, entry);
  if (fs.existsSync(full)) {
    fs.watch(full, { recursive: fs.statSync(full).isDirectory() }, (_ev, file) => {
      if (!file || !file.endsWith('.input.css')) broadcastReload();
    });
  }
}

const twWatch = spawn('npm', ['run', 'watch:dev-css'], { stdio: 'inherit', shell: true });

const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];

  if (urlPath === '/__reload') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
    });
    res.write(':\n\n');
    clients.add(res);
    req.on('close', () => clients.delete(res));
    return;
  }

  const target = urlPath === '/' ? '/dev/index.html' : urlPath;
  const filePath = path.normalize(path.join(ROOT, target));
  if (!filePath.startsWith(ROOT)) {
    res.writeHead(403).end('Forbidden');
    return;
  }

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404).end('Not Found');
      return;
    }
    const ext = path.extname(filePath);
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(data);
  });
});

server.listen(PORT, () => {
  console.log(`\n[HehVision Dev] Live HTML preview: http://localhost:${PORT}/dev/index.html\n`);
});

function shutdown() {
  twWatch.kill();
  server.close();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
