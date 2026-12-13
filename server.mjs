import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '0.0.0.0';
const ROOT = __dirname;
const DIST_DIR = path.join(ROOT, 'dist');
const PUBLIC_DATA_DIR = path.join(ROOT, 'public', 'data');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
};

const COMPRESSIBLE = new Set(['.html', '.js', '.mjs', '.css', '.json', '.svg', '.txt', '.xml']);

const syncState = {
  status: 'idle',
  mode: null,
  startedAt: null,
  finishedAt: null,
  exitCode: null,
  logs: [],
};
let activeProc = null;

function listDataFiles() {
  const dir = path.join(PUBLIC_DATA_DIR, 'gestoes', 'leg-19');
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    const st = fs.statSync(full);
    if (st.isFile() && name.endsWith('.json')) {
      results.push({
        name,
        sizeKb: Math.round((st.size / 1024) * 10) / 10,
        updatedAt: st.mtime.toISOString(),
        url: `/data/gestoes/leg-19/${name}`,
      });
    }
  }
  const gruposDir = path.join(dir, 'grupos');
  if (fs.existsSync(gruposDir)) {
    for (const name of fs.readdirSync(gruposDir)) {
      if (!name.endsWith('.json')) continue;
      const st = fs.statSync(path.join(gruposDir, name));
      results.push({
        name: `grupos/${name}`,
        sizeKb: Math.round((st.size / 1024) * 10) / 10,
        updatedAt: st.mtime.toISOString(),
        url: `/data/gestoes/leg-19/grupos/${name}`,
      });
    }
  }
  return results.sort((a, b) => a.name.localeCompare(b.name));
}

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(body);
}

function safeResolve(baseDir, urlPath) {
  let decoded;
  try {
    decoded = decodeURIComponent(urlPath);
  } catch {
    return null;
  }
  const cleanRel = decoded.replace(/^\/+/, '');
  const resolved = path.resolve(baseDir, cleanRel);
  if (resolved !== baseDir && !resolved.startsWith(baseDir + path.sep)) {
    return null;
  }
  return resolved;
}

function serveFile(req, res, filePath, cacheControl) {
  let stat;
  try {
    stat = fs.statSync(filePath);
  } catch {
    return false;
  }
  if (!stat.isFile()) return false;

  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  const etag = `W/"${stat.size}-${Math.floor(stat.mtimeMs)}"`;

  if (req.headers['if-none-match'] === etag) {
    res.writeHead(304, {
      ETag: etag,
      'Cache-Control': cacheControl,
    });
    res.end();
    return true;
  }

  const acceptEncoding = String(req.headers['accept-encoding'] || '');
  const shouldGzip = COMPRESSIBLE.has(ext) && stat.size > 1024 && acceptEncoding.includes('gzip');

  const headers = {
    'Content-Type': contentType,
    'Cache-Control': cacheControl,
    ETag: etag,
    'X-Content-Type-Options': 'nosniff',
  };

  if (shouldGzip) {
    headers['Content-Encoding'] = 'gzip';
    headers.Vary = 'Accept-Encoding';
  } else {
    headers['Content-Length'] = stat.size;
  }

  res.writeHead(200, headers);
  if (req.method === 'HEAD') {
    res.end();
    return true;
  }

  const stream = fs.createReadStream(filePath);
  stream.on('error', () => {
    if (!res.headersSent) res.writeHead(500);
    res.end();
  });

  if (shouldGzip) {
    stream.pipe(zlib.createGzip({ level: 6 })).pipe(res);
  } else {
    stream.pipe(res);
  }
  return true;
}

const server = http.createServer((req, res) => {
  const urlObj = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const pathname = urlObj.pathname;

  // Healthcheck para o Coolify / Docker
  if (pathname === '/health') {
    return sendJson(res, 200, { status: 'ok', timestamp: new Date().toISOString() });
  }

  // API Admin: status
  if (pathname === '/api/admin/status') {
    const metaPath = path.join(PUBLIC_DATA_DIR, 'gestoes', 'leg-19', 'metadata.json');
    let metadata = null;
    if (fs.existsSync(metaPath)) {
      try {
        metadata = JSON.parse(fs.readFileSync(metaPath, 'utf-8'));
      } catch {
        metadata = null;
      }
    }
    return sendJson(res, 200, {
      backendAvailable: true,
      sync: syncState,
      metadata,
      files: listDataFiles(),
    });
  }

  // API Admin: disparar sincronização SAPL
  if (pathname === '/api/admin/sync') {
    if (req.method !== 'POST') {
      return sendJson(res, 405, { error: 'Use POST /api/admin/sync' });
    }
    if (activeProc && syncState.status === 'running') {
      return sendJson(res, 409, { error: 'Já existe uma sincronização em andamento.', sync: syncState });
    }

    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 16384) req.destroy();
    });
    req.on('end', () => {
      let mode = 'incremental';
      try {
        const parsed = body ? JSON.parse(body) : {};
        if (parsed.mode === 'full' || parsed.mode === 'reprocess' || parsed.mode === 'incremental') {
          mode = parsed.mode;
        }
      } catch {
        // mantém padrão incremental
      }

      const scriptPath = path.join(ROOT, 'scripts', 'atualizar_dados.py');
      syncState.status = 'running';
      syncState.mode = mode;
      syncState.startedAt = new Date().toISOString();
      syncState.finishedAt = null;
      syncState.exitCode = null;
      syncState.logs = [`[${new Date().toLocaleTimeString('pt-BR')}] Iniciando sincronização (${mode})...`];

      const proc = spawn('python3', [scriptPath, '--mode', mode], {
        cwd: ROOT,
        env: { ...process.env, PYTHONUNBUFFERED: '1' },
      });
      activeProc = proc;

      const pushLines = (chunk) => {
        const lines = chunk
          .toString('utf-8')
          .split(/\r?\n/)
          .filter((l) => l.length > 0);
        for (const line of lines) {
          syncState.logs.push(line);
          if (syncState.logs.length > 400) syncState.logs.shift();
        }
      };

      proc.stdout.on('data', pushLines);
      proc.stderr.on('data', pushLines);

      proc.on('close', (code) => {
        activeProc = null;
        syncState.exitCode = code ?? -1;
        syncState.finishedAt = new Date().toISOString();
        syncState.status = code === 0 ? 'success' : 'error';
        syncState.logs.push(
          code === 0
            ? `[${new Date().toLocaleTimeString('pt-BR')}] Sincronização concluída com sucesso.`
            : `[${new Date().toLocaleTimeString('pt-BR')}] Erro na sincronização (código ${code}).`,
        );
      });

      proc.on('error', (err) => {
        activeProc = null;
        syncState.exitCode = -1;
        syncState.finishedAt = new Date().toISOString();
        syncState.status = 'error';
        syncState.logs.push(`Erro ao iniciar python3: ${err.message}`);
      });

      sendJson(res, 202, { started: true, sync: syncState });
    });
    return;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Method Not Allowed');
    return;
  }

  // Dados JSON servidos direto de public/data (reflete atualizações do /admin-campinas e cron sem rebuild)
  if (pathname.startsWith('/data/')) {
    const rel = pathname.slice('/data/'.length);
    const dataFile = safeResolve(PUBLIC_DATA_DIR, rel);
    if (dataFile && serveFile(req, res, dataFile, 'public, max-age=60, must-revalidate')) {
      return;
    }
    res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: 'Arquivo de dados não encontrado' }));
    return;
  }

  // Assets estáticos gerados pelo Vite
  const distFile = safeResolve(DIST_DIR, pathname);
  if (distFile && pathname !== '/') {
    const cache = pathname.startsWith('/assets/')
      ? 'public, max-age=31536000, immutable'
      : 'public, max-age=300';
    if (serveFile(req, res, distFile, cache)) {
      return;
    }
  }

  // SPA fallback -> dist/index.html
  const indexPath = path.join(DIST_DIR, 'index.html');
  if (!serveFile(req, res, indexPath, 'no-cache')) {
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Build não encontrado. Rode npm run build.');
  }
});

server.listen(PORT, HOST, () => {
  console.log(`[Radar Campinas] Servidor ativo em http://${HOST}:${PORT}`);
});

function shutdown(signal) {
  console.log(`[Radar Campinas] Recebido ${signal}, encerrando...`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 5000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
