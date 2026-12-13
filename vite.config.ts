import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

type SyncState = {
  status: 'idle' | 'running' | 'success' | 'error';
  mode: string | null;
  startedAt: string | null;
  finishedAt: string | null;
  exitCode: number | null;
  logs: string[];
};

function radarAdminPlugin(): Plugin {
  const state: SyncState = {
    status: 'idle',
    mode: null,
    startedAt: null,
    finishedAt: null,
    exitCode: null,
    logs: [],
  };
  let activeProc: ChildProcess | null = null;

  const listDataFiles = (root: string) => {
    const dir = path.join(root, 'public', 'data', 'gestoes', 'leg-19');
    if (!fs.existsSync(dir)) return [];
    const results: { name: string; sizeKb: number; updatedAt: string; url: string }[] = [];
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
  };

  return {
    name: 'radar-campinas-admin-api',
    configureServer(server) {
      const root = server.config.root;

      server.middlewares.use('/api/admin/status', (_req, res) => {
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        const metaPath = path.join(root, 'public', 'data', 'gestoes', 'leg-19', 'metadata.json');
        let metadata = null;
        if (fs.existsSync(metaPath)) {
          try {
            metadata = JSON.parse(fs.readFileSync(metaPath, 'utf-8'));
          } catch {
            metadata = null;
          }
        }
        res.end(
          JSON.stringify({
            backendAvailable: true,
            sync: state,
            metadata,
            files: listDataFiles(root),
          }),
        );
      });

      server.middlewares.use('/api/admin/sync', (req, res) => {
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');

        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end(JSON.stringify({ error: 'Use POST /api/admin/sync' }));
          return;
        }

        if (activeProc && state.status === 'running') {
          res.statusCode = 409;
          res.end(JSON.stringify({ error: 'Já existe uma sincronização em andamento.', sync: state }));
          return;
        }

        let body = '';
        req.on('data', (chunk) => {
          body += chunk;
        });
        req.on('end', () => {
          let mode: 'incremental' | 'full' | 'reprocess' = 'incremental';
          try {
            const parsed = body ? JSON.parse(body) : {};
            if (parsed.mode === 'full' || parsed.mode === 'reprocess' || parsed.mode === 'incremental') {
              mode = parsed.mode;
            }
          } catch {
            // mantém padrão incremental
          }

          const scriptPath = path.join(root, 'scripts', 'atualizar_dados.py');
          state.status = 'running';
          state.mode = mode;
          state.startedAt = new Date().toISOString();
          state.finishedAt = null;
          state.exitCode = null;
          state.logs = [`[${new Date().toLocaleTimeString('pt-BR')}] Iniciando sincronização (${mode})...`];

          const proc = spawn('python3', [scriptPath, '--mode', mode], {
            cwd: root,
            env: { ...process.env, PYTHONUNBUFFERED: '1' },
          });
          activeProc = proc;

          const pushLines = (chunk: Buffer) => {
            const lines = chunk
              .toString('utf-8')
              .split(/\r?\n/)
              .filter((l) => l.length > 0);
            for (const line of lines) {
              state.logs.push(line);
              if (state.logs.length > 400) {
                state.logs.shift();
              }
            }
          };

          proc.stdout.on('data', pushLines);
          proc.stderr.on('data', pushLines);

          proc.on('close', (code) => {
            activeProc = null;
            state.exitCode = code ?? -1;
            state.finishedAt = new Date().toISOString();
            state.status = code === 0 ? 'success' : 'error';
            state.logs.push(
              code === 0
                ? `[${new Date().toLocaleTimeString('pt-BR')}] Sincronização concluída com sucesso.`
                : `[${new Date().toLocaleTimeString('pt-BR')}] Erro na sincronização (código ${code}).`,
            );
          });

          proc.on('error', (err) => {
            activeProc = null;
            state.exitCode = -1;
            state.finishedAt = new Date().toISOString();
            state.status = 'error';
            state.logs.push(`Erro ao iniciar python3: ${err.message}`);
          });

          res.statusCode = 202;
          res.end(JSON.stringify({ started: true, sync: state }));
        });
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), radarAdminPlugin()],
  server: {
    port: 5173,
    open: false,
  },
});
