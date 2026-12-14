import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Database,
  Download,
  ExternalLink,
  HardDrive,
  Loader2,
  RefreshCw,
  Server,
  Terminal,
} from 'lucide-react';
import { clearDataCache, loadIndex, loadMetadata } from '../lib/dataLoader';
import { formatDateTime, formatNumber } from '../lib/format';
import type { AdminStatusResponse, IndexData, MetadataData } from '../types/dados';
import { Badge } from '../components/Badge';

type SyncMode = 'incremental' | 'full' | 'reprocess';

export function AdminPage() {
  const [adminStatus, setAdminStatus] = useState<AdminStatusResponse | null>(null);
  const [backendAvailable, setBackendAvailable] = useState<boolean | null>(null);
  const [metadata, setMetadata] = useState<MetadataData | null>(null);
  const [indexData, setIndexData] = useState<IndexData | null>(null);
  const [triggerError, setTriggerError] = useState<string | null>(null);
  const [copiedCron, setCopiedCron] = useState(false);
  const prevStatusRef = useRef<string>('idle');
  const logEndRef = useRef<HTMLDivElement>(null);

  const fetchAdminStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/status', { cache: 'no-store' });
      const ct = res.headers.get('content-type') || '';
      if (!res.ok || !ct.includes('application/json')) {
        setBackendAvailable(false);
        return;
      }
      const data = (await res.json()) as AdminStatusResponse;
      setBackendAvailable(true);
      setAdminStatus(data);
      if (data.metadata) setMetadata(data.metadata);

      if (prevStatusRef.current === 'running' && data.sync.status === 'success') {
        clearDataCache();
        loadIndex().then(setIndexData).catch(() => {});
      }
      prevStatusRef.current = data.sync.status;
    } catch {
      setBackendAvailable(false);
    }
  }, []);

  useEffect(() => {
    fetchAdminStatus();
    loadIndex().then(setIndexData).catch(() => {});
    loadMetadata().then(setMetadata).catch(() => {});
  }, [fetchAdminStatus]);

  const isRunning = adminStatus?.sync.status === 'running';
  useEffect(() => {
    if (!isRunning) return;
    const timer = setInterval(fetchAdminStatus, 1200);
    return () => clearInterval(timer);
  }, [isRunning, fetchAdminStatus]);

  useEffect(() => {
    if (isRunning) {
      logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [adminStatus?.sync.logs.length, isRunning]);

  const startSync = async (mode: SyncMode) => {
    setTriggerError(null);
    try {
      const res = await fetch('/api/admin/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setTriggerError(data.error || `Erro HTTP ${res.status}`);
        return;
      }
      await fetchAdminStatus();
    } catch (e) {
      setTriggerError(e instanceof Error ? e.message : 'Erro ao conectar com o backend local.');
    }
  };

  const cronLine = `0 6 * * 1 cd /caminho/para/RadarCampinas && python3 scripts/atualizar_dados.py --mode incremental >> logs/cron-sync.log 2>&1`;

  const copyCron = () => {
    navigator.clipboard?.writeText(cronLine);
    setCopiedCron(true);
    setTimeout(() => setCopiedCron(false), 2000);
  };

  const syncState = adminStatus?.sync;

  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-6 py-8 lg:py-12 flex flex-col gap-9">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-slate-200/80">
        <div className="flex flex-col gap-1.5">
          <span className="font-label text-[11px] uppercase tracking-[0.12em] font-semibold text-slate-500">
            Administração · Sincronização SAPL
          </span>
          <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg font-bold tracking-tight text-slate-950">
            Central de Atualização de Dados
          </h1>
          <p className="font-body text-body-lg text-slate-600 max-w-2xl">
            Dispare coletas oficiais diretamente da API do SAPL da Câmara Municipal de Campinas, acompanhe os logs em tempo
            real e gerencie os snapshots em JSON.
          </p>
        </div>

        <div className="shrink-0">
          {backendAvailable === true && (
            <Badge variant="success">Servidor de sincronização ativo</Badge>
          )}
          {backendAvailable === false && (
            <Badge variant="warning">Modo estático (use o script CLI/cron)</Badge>
          )}
        </div>
      </div>

      {/* Sync Actions */}
      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-headline text-headline-md font-bold text-slate-950 flex items-center gap-2">
            <RefreshCw className={`w-5 h-5 text-blue-600 ${isRunning ? 'animate-spin' : ''}`} />
            Puxar dados atualizados do SAPL
          </h2>
          {metadata?.atualizado_em && (
            <span className="font-mono text-mono-sm text-slate-500 tabular-nums">
              Última atualização: {formatDateTime(metadata.atualizado_em)}
            </span>
          )}
        </div>

        {triggerError && (
          <div className="p-4 rounded-2xl border border-rose-200 bg-rose-50 text-rose-800 font-body text-body-sm flex items-center gap-2.5">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{triggerError}</span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-stretch">
          {/* Incremental */}
          <article className="bg-blue-50/45 border-2 border-blue-200/90 rounded-3xl p-6 flex flex-col justify-between gap-5 shadow-[0_2px_12px_rgba(37,99,235,0.06)]">
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <Badge variant="success">Recomendado</Badge>
                <span className="font-mono text-label-sm text-slate-500">~1 min</span>
              </div>
              <h3 className="font-headline text-title-lg font-bold text-slate-950">
                Atualização Incremental (2026)
              </h3>
              <p className="font-body text-body-sm text-slate-600 leading-relaxed">
                Baixa tabelas de referência, novas sessões, presenças, votações e matérias de 2026 do SAPL e regenera
                todos os JSONs do site mantendo 2025 em cache.
              </p>
            </div>
            <button
              type="button"
              disabled={!backendAvailable || isRunning}
              onClick={() => startSync('incremental')}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-slate-950 text-white font-label text-label-md hover:bg-slate-800 disabled:opacity-45 transition-colors"
            >
              {isRunning && syncState?.mode === 'incremental' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <RefreshCw className="w-4 h-4" />
              )}
              <span>Sincronizar agora (Incremental)</span>
            </button>
          </article>

          {/* Full */}
          <article className="bg-white border border-slate-200/90 rounded-3xl p-6 flex flex-col justify-between gap-5 shadow-[0_2px_12px_rgba(15,23,42,0.04)]">
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <Badge variant="neutral" dot={false}>
                  2025 + 2026
                </Badge>
                <span className="font-mono text-label-sm text-slate-500">~4 min</span>
              </div>
              <h3 className="font-headline text-title-lg font-bold text-slate-950">Coleta Completa da Gestão</h3>
              <p className="font-body text-body-sm text-slate-600 leading-relaxed">
                Rebaixa integralmente todos os dados da 19ª Legislatura (2025 e 2026) na API oficial do SAPL, ideal para
                auditorias mensais ou se houve retificação em atas antigas.
              </p>
            </div>
            <button
              type="button"
              disabled={!backendAvailable || isRunning}
              onClick={() => startSync('full')}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full border border-slate-200 bg-slate-50 hover:border-slate-400 hover:bg-slate-100 text-slate-900 font-label text-label-md disabled:opacity-45 transition-colors"
            >
              {isRunning && syncState?.mode === 'full' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Database className="w-4 h-4" />
              )}
              <span>Coleta completa (2025–2026)</span>
            </button>
          </article>

          {/* Reprocess */}
          <article className="bg-white border border-slate-200/90 rounded-3xl p-6 flex flex-col justify-between gap-5 shadow-[0_2px_12px_rgba(15,23,42,0.04)]">
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <Badge variant="warning" dot={false}>
                  Offline / Local
                </Badge>
                <span className="font-mono text-label-sm text-slate-500">~2 seg</span>
              </div>
              <h3 className="font-headline text-title-lg font-bold text-slate-950">Reprocessar JSONs Locais</h3>
              <p className="font-body text-body-sm text-slate-600 leading-relaxed">
                Recria os arquivos otimizados em{' '}
                <code className="font-mono text-[12px] bg-slate-100 px-1.5 py-0.5 rounded">public/data/</code> a partir
                dos dados brutos já salvos em{' '}
                <code className="font-mono text-[12px] bg-slate-100 px-1.5 py-0.5 rounded">data/sapl/</code>, sem
                acessar a internet.
              </p>
            </div>
            <button
              type="button"
              disabled={!backendAvailable || isRunning}
              onClick={() => startSync('reprocess')}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full border border-slate-200 bg-slate-50 hover:border-slate-400 hover:bg-slate-100 text-slate-900 font-label text-label-md disabled:opacity-45 transition-colors"
            >
              {isRunning && syncState?.mode === 'reprocess' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <HardDrive className="w-4 h-4" />
              )}
              <span>Reprocessar agora</span>
            </button>
          </article>
        </div>

        {/* Live Terminal Output */}
        {syncState && (syncState.logs.length > 0 || isRunning) && (
          <div className="bg-slate-950 text-slate-100 rounded-3xl border border-slate-800 overflow-hidden shadow-lg">
            <div className="px-5 py-3 border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-mono text-mono-sm">
                <Terminal className="w-4 h-4 text-emerald-400" />
                <span>Console de execução · modo: {syncState.mode}</span>
              </div>
              <div className="flex items-center gap-2 font-mono text-label-sm">
                {syncState.status === 'running' && (
                  <span className="text-emerald-400 flex items-center gap-1.5">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Executando...
                  </span>
                )}
                {syncState.status === 'success' && (
                  <span className="text-emerald-400 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Concluído com sucesso
                  </span>
                )}
                {syncState.status === 'error' && (
                  <span className="text-rose-400">Falha (código {syncState.exitCode})</span>
                )}
              </div>
            </div>
            <div className="p-5 max-h-72 overflow-y-auto font-mono text-[12px] leading-relaxed space-y-0.5">
              {syncState.logs.map((line, idx) => (
                <div key={idx} className="whitespace-pre-wrap break-all text-slate-200">
                  {line}
                </div>
              ))}
              <div ref={logEndRef} />
            </div>
          </div>
        )}
      </section>

      {/* Gestões armazenadas & Arquivos JSON */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Arquivos JSON gerados */}
        <section className="lg:col-span-7 bg-white border border-slate-200/90 rounded-3xl p-6 flex flex-col gap-4 shadow-[0_2px_12px_rgba(15,23,42,0.03)]">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-headline text-title-lg font-bold text-slate-950 flex items-center gap-2">
              <Server className="w-4 h-4 text-slate-600" />
              Arquivos JSON servidos pelo site (leg-19)
            </h2>
          </div>

          <div className="divide-y divide-slate-100">
            {(
              adminStatus?.files ?? [
                { name: 'resumo.json', sizeKb: 64, updatedAt: metadata?.atualizado_em ?? '', url: '/data/gestoes/leg-19/resumo.json' },
                { name: 'vereadores.json', sizeKb: 98, updatedAt: metadata?.atualizado_em ?? '', url: '/data/gestoes/leg-19/vereadores.json' },
                { name: 'gastos.json', sizeKb: 98, updatedAt: metadata?.atualizado_em ?? '', url: '/data/gestoes/leg-19/gastos.json' },
                { name: 'gastos_detalhe.json', sizeKb: 1923, updatedAt: metadata?.atualizado_em ?? '', url: '/data/gestoes/leg-19/gastos_detalhe.json' },
                { name: 'emendas.json', sizeKb: 1174, updatedAt: metadata?.atualizado_em ?? '', url: '/data/gestoes/leg-19/emendas.json' },
                { name: 'sessoes.json', sizeKb: 148, updatedAt: metadata?.atualizado_em ?? '', url: '/data/gestoes/leg-19/sessoes.json' },
                { name: 'votacoes.json', sizeKb: 2026, updatedAt: metadata?.atualizado_em ?? '', url: '/data/gestoes/leg-19/votacoes.json' },
                { name: 'pedidos_repetidos.json', sizeKb: 1380, updatedAt: metadata?.atualizado_em ?? '', url: '/data/gestoes/leg-19/pedidos_repetidos.json' },
                { name: 'grupos/melhorias_bairros.json', sizeKb: 5765, updatedAt: metadata?.atualizado_em ?? '', url: '/data/gestoes/leg-19/grupos/melhorias_bairros.json' },
                { name: 'grupos/perguntas_cobrancas.json', sizeKb: 457, updatedAt: metadata?.atualizado_em ?? '', url: '/data/gestoes/leg-19/grupos/perguntas_cobrancas.json' },
                { name: 'grupos/homenagens.json', sizeKb: 541, updatedAt: metadata?.atualizado_em ?? '', url: '/data/gestoes/leg-19/grupos/homenagens.json' },
                { name: 'grupos/propostas_lei.json', sizeKb: 1305, updatedAt: metadata?.atualizado_em ?? '', url: '/data/gestoes/leg-19/grupos/propostas_lei.json' },
                { name: 'grupos/outros.json', sizeKb: 4830, updatedAt: metadata?.atualizado_em ?? '', url: '/data/gestoes/leg-19/grupos/outros.json' },
                { name: 'metadata.json', sizeKb: 1, updatedAt: metadata?.atualizado_em ?? '', url: '/data/gestoes/leg-19/metadata.json' },
              ]
            ).map((f) => (
              <div key={f.name} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-mono-sm font-semibold text-slate-900">{f.name}</span>
                  <span className="px-2 py-0.5 rounded-full bg-slate-100 font-mono text-[11px] text-slate-600 tabular-nums">
                    {f.sizeKb} KB
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  {f.updatedAt && (
                    <span className="font-mono text-[11px] text-slate-400 hidden sm:inline">
                      {formatDateTime(f.updatedAt)}
                    </span>
                  )}
                  <a
                    href={f.url}
                    download={f.name}
                    className="inline-flex items-center gap-1 font-label text-label-sm font-semibold text-blue-700 hover:underline"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Baixar
                  </a>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Right: Histórico e Gestões */}
        <section className="lg:col-span-5 flex flex-col gap-5">
          <div className="bg-white border border-slate-200/90 rounded-3xl p-6 flex flex-col gap-3 shadow-[0_2px_12px_rgba(15,23,42,0.03)]">
            <h2 className="font-headline text-title-lg font-bold text-slate-950">
              Gestões armazenadas (comparativo futuro)
            </h2>
            <p className="font-body text-body-sm text-slate-600 leading-relaxed">
              Os dados ficam versionados por legislatura em{' '}
              <code className="font-mono text-[12px] bg-slate-100 px-1.5 py-0.5 rounded">public/data/gestoes/</code>. Na
              próxima gestão (20ª Legislatura, 2029–2032), a 19ª permanece preservada para comparativos.
            </p>
            <div className="flex flex-col gap-2 pt-1">
              {(indexData?.gestoes ?? []).map((g) => (
                <div
                  key={g.id}
                  className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-2"
                >
                  <div>
                    <span className="font-headline text-title-md font-bold text-slate-900 block">{g.titulo}</span>
                    <span className="font-mono text-[12px] text-slate-500">
                      {g.id} · {formatNumber(g.kpis.total_materias)} matérias · {formatNumber(g.kpis.total_votacoes)}{' '}
                      votações
                    </span>
                  </div>
                  {g.atual && <Badge variant="success">Atual</Badge>}
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-slate-200/90 rounded-3xl p-6 flex flex-col gap-3 shadow-[0_2px_12px_rgba(15,23,42,0.03)]">
            <h2 className="font-headline text-title-lg font-bold text-slate-950 flex items-center gap-2">
              <Clock className="w-4 h-4 text-slate-600" />
              Histórico de execuções
            </h2>
            <div className="divide-y divide-slate-100">
              {(metadata?.historico_sincronizacoes ?? []).slice(0, 6).map((h, i) => (
                <div key={i} className="py-2.5 flex items-center justify-between gap-2 text-body-sm">
                  <span className="font-mono text-[12px] text-slate-800 tabular-nums">
                    {formatDateTime(h.timestamp)}
                  </span>
                  <span className="font-mono text-[12px] text-slate-500 tabular-nums">
                    {formatNumber(h.materias)} mat. · {h.sessoes} sess.
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Cron Semanal Pronto */}
      <section className="bg-slate-50/90 border border-slate-200/80 rounded-3xl p-6 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-headline text-title-lg font-bold text-slate-950">Automação semanal via Cron</h2>
            <p className="font-body text-body-sm text-slate-600 mt-0.5">
              Para atualizar os JSONs automaticamente toda segunda-feira às 06h00 (ou via GitHub Actions), adicione ao
              seu <code className="font-mono bg-white px-1.5 py-0.5 rounded border border-slate-200">crontab -e</code>:
            </p>
          </div>
          <button
            type="button"
            onClick={copyCron}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-slate-200 bg-white hover:border-slate-400 font-label text-label-sm text-slate-800 transition-colors"
          >
            {copiedCron ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
            <span>{copiedCron ? 'Copiado!' : 'Copiar linha do cron'}</span>
          </button>
        </div>

        <pre className="p-4 rounded-2xl bg-slate-950 text-slate-100 font-mono text-[12px] overflow-x-auto">
          {cronLine}
        </pre>

        <div className="flex flex-wrap items-center gap-4 pt-1 text-body-sm text-slate-600">
          <span>
            Ou rode manualmente via npm:{' '}
            <code className="font-mono font-semibold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full">
              npm run sync
            </code>
          </span>
          <a
            href="https://sapl.campinas.sp.leg.br/api/schema/swagger-ui/"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 font-label text-label-sm font-semibold text-blue-700 hover:underline"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Documentação OpenAPI do SAPL
          </a>
        </div>
      </section>
    </div>
  );
}
