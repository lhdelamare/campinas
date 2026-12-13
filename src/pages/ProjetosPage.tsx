import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileText,
  MapPin,
  RotateCcw,
  Search,
} from 'lucide-react';
import { loadGrupoPropostas, loadResumo, loadVereadores } from '../lib/dataLoader';
import {
  formatDate,
  formatNumber,
  normalizeText,
  situacaoMeta,
  temaLabel,
  TEMAS_LABELS,
  tipoSimples,
} from '../lib/format';
import { GRUPOS_VISUAL } from '../lib/grupoColors';
import { saplLinks } from '../lib/saplLinks';
import type { GrupoSlug, PropostaItem, ResumoData, Vereador } from '../types/dados';
import { Badge } from '../components/Badge';
import { RegraClassificacaoBox } from '../components/RegraClassificacaoBox';
import { SourceNumber } from '../components/SourceNumber';

const PAGE_SIZE = 20;
const VALID_GRUPOS: GrupoSlug[] = [
  'melhorias_bairros',
  'perguntas_cobrancas',
  'homenagens',
  'propostas_lei',
  'outros',
];

export function ProjetosPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const [resumo, setResumo] = useState<ResumoData | null>(null);
  const [vereadores, setVereadores] = useState<Vereador[]>([]);
  const [items, setItems] = useState<PropostaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingGrupo, setLoadingGrupo] = useState(false);

  const rawGrupo = searchParams.get('grupo') as GrupoSlug | null;
  const legacyTipo = searchParams.get('tipo');
  const grupo: GrupoSlug =
    rawGrupo && VALID_GRUPOS.includes(rawGrupo)
      ? rawGrupo
      : legacyTipo === 'requerimentos'
        ? 'melhorias_bairros'
        : legacyTipo === 'emendas'
          ? 'outros'
          : legacyTipo === 'outros'
            ? 'homenagens'
            : 'melhorias_bairros';

  const tema = searchParams.get('tema') || 'todos';
  const situacao = searchParams.get('situacao') || 'todos';
  const ano = searchParams.get('ano') || 'todos';
  const bairro = searchParams.get('bairro') || 'todos';
  const autor = searchParams.get('autor') || 'todos';
  const qParam = searchParams.get('q') || '';

  const [searchInput, setSearchInput] = useState(qParam);
  const [page, setPage] = useState(1);

  useEffect(() => {
    setSearchInput(qParam);
  }, [qParam]);

  useEffect(() => {
    Promise.all([loadResumo(), loadVereadores()])
      .then(([r, v]) => {
        setResumo(r);
        setVereadores(v);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoadingGrupo(true);
    loadGrupoPropostas(grupo)
      .then((data) => {
        if (!cancelled) setItems(data);
      })
      .finally(() => {
        if (!cancelled) setLoadingGrupo(false);
      });
    return () => {
      cancelled = true;
    };
  }, [grupo]);

  const updateParam = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (key === 'grupo') next.delete('tipo');
    if (!value || value === 'todos') next.delete(key);
    else next.set(key, value);
    setSearchParams(next, { replace: true });
    setPage(1);
  };

  const resetFilters = () => {
    setSearchInput('');
    setSearchParams({ grupo }, { replace: true });
    setPage(1);
  };

  const vereadoresMap = useMemo(() => new Map(vereadores.map((v) => [v.id, v])), [vereadores]);
  const vereadoresAtivos = useMemo(
    () => vereadores.filter((v) => v.ativo).sort((a, b) => a.nome.localeCompare(b.nome)),
    [vereadores],
  );

  const situacaoCounts = useMemo(() => {
    const counts = new Map<string, number>();
    const q = normalizeText(qParam);
    const autorNum = autor !== 'todos' ? Number(autor) : null;
    for (const item of items) {
      if (tema !== 'todos' && item.tema !== tema) continue;
      if (ano !== 'todos' && String(item.ano) !== ano) continue;
      if (bairro !== 'todos' && item.bairro !== bairro) continue;
      if (autorNum && !item.autores_parl_ids.includes(autorNum)) continue;
      if (q) {
        const hay = normalizeText(`${item.titulo} ${item.ementa} ${item.autores_nomes.join(' ')} ${item.bairro ?? ''}`);
        if (!hay.includes(q)) continue;
      }
      counts.set(item.situacao, (counts.get(item.situacao) ?? 0) + 1);
    }
    return counts;
  }, [items, tema, ano, bairro, autor, qParam]);

  const temaCounts = useMemo(() => {
    const counts = new Map<string, number>();
    const q = normalizeText(qParam);
    const autorNum = autor !== 'todos' ? Number(autor) : null;
    for (const item of items) {
      if (ano !== 'todos' && String(item.ano) !== ano) continue;
      if (situacao !== 'todos' && item.situacao !== situacao) continue;
      if (bairro !== 'todos' && item.bairro !== bairro) continue;
      if (autorNum && !item.autores_parl_ids.includes(autorNum)) continue;
      if (q) {
        const hay = normalizeText(`${item.titulo} ${item.ementa} ${item.autores_nomes.join(' ')} ${item.bairro ?? ''}`);
        if (!hay.includes(q)) continue;
      }
      counts.set(item.tema, (counts.get(item.tema) ?? 0) + 1);
    }
    return counts;
  }, [items, ano, situacao, bairro, autor, qParam]);

  const filteredItems = useMemo(() => {
    const q = normalizeText(qParam);
    const autorNum = autor !== 'todos' ? Number(autor) : null;
    return items.filter((item) => {
      if (tema !== 'todos' && item.tema !== tema) return false;
      if (ano !== 'todos' && String(item.ano) !== ano) return false;
      if (situacao !== 'todos' && item.situacao !== situacao) return false;
      if (bairro !== 'todos' && item.bairro !== bairro) return false;
      if (autorNum && !item.autores_parl_ids.includes(autorNum)) return false;
      if (q) {
        const hay = normalizeText(`${item.titulo} ${item.ementa} ${item.autores_nomes.join(' ')} ${item.bairro ?? ''}`);
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, tema, ano, situacao, bairro, autor, qParam]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filteredItems.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const totalBaseCount = [...temaCounts.values()].reduce((acc, n) => acc + n, 0);
  const totalSituacaoBaseCount = [...situacaoCounts.values()].reduce((acc, n) => acc + n, 0);

  const gruposCatalogo = resumo?.grupos ?? [];
  const activeGrupoMeta = gruposCatalogo.find((g) => g.slug === grupo);
  const activeVis = GRUPOS_VISUAL[grupo];

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 lg:px-6 py-12">
        <div className="animate-pulse grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-3 h-96 bg-slate-100 rounded-3xl" />
          <div className="lg:col-span-9 h-96 bg-slate-100 rounded-3xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-6 py-6 lg:py-10">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* RAIL DE FILTROS */}
        <aside className="lg:col-span-3 lg:sticky lg:top-24 flex flex-col gap-5">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 font-label text-label-md font-semibold text-blue-700 hover:underline w-fit"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Voltar ao início</span>
          </Link>

          {/* Os 5 grupos */}
          <div className="flex flex-col gap-2">
            <h2 className="font-label text-[11px] uppercase tracking-wider text-slate-500">
              Grupo de proposta
            </h2>
            <div className="flex gap-1.5 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
              {gruposCatalogo.map((g) => {
                const vis = GRUPOS_VISUAL[g.slug];
                const isActive = grupo === g.slug;
                return (
                  <button
                    key={g.slug}
                    type="button"
                    onClick={() => updateParam('grupo', g.slug)}
                    style={{
                      backgroundColor: isActive ? vis.bgSoft : '#FFFFFF',
                      borderColor: isActive ? vis.barColor : 'transparent',
                    }}
                    className={`shrink-0 text-left px-3.5 py-2.5 rounded-2xl border font-label text-label-sm flex items-center justify-between gap-2 min-h-[42px] transition-all ${
                      isActive ? 'text-slate-950 font-semibold shadow-xs' : 'text-slate-600 hover:bg-slate-100/80'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: vis.dotColor }}
                        aria-hidden="true"
                      />
                      <span className="truncate">{g.titulo}</span>
                    </span>
                    <span
                      className="font-mono text-label-sm tabular-nums font-semibold"
                      style={{ color: isActive ? vis.textColor : '#64748B' }}
                    >
                      {formatNumber(g.total)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Assunto */}
          <div className="flex flex-col gap-2">
            <h2 className="font-label text-[11px] uppercase tracking-wider text-slate-500">Assunto</h2>
            <div className="flex gap-1.5 overflow-x-auto pb-1 lg:flex-col lg:overflow-y-auto lg:max-h-72">
              <button
                type="button"
                onClick={() => updateParam('tema', 'todos')}
                className={`shrink-0 text-left px-3.5 py-2 rounded-full border font-label text-label-sm flex items-center justify-between gap-2 transition-colors ${
                  tema === 'todos'
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 lg:border-transparent bg-white hover:bg-slate-100 text-slate-600'
                }`}
              >
                <span>Todos os assuntos</span>
                <span className="font-mono text-[11px] opacity-80 tabular-nums">{formatNumber(totalBaseCount)}</span>
              </button>
              {Object.entries(TEMAS_LABELS).map(([slug, label]) => {
                const cnt = temaCounts.get(slug) ?? 0;
                if (cnt === 0 && tema !== slug) return null;
                return (
                  <button
                    key={slug}
                    type="button"
                    onClick={() => updateParam('tema', slug)}
                    className={`shrink-0 text-left px-3.5 py-2 rounded-full border font-label text-label-sm flex items-center justify-between gap-2 transition-colors ${
                      tema === slug
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 lg:border-transparent bg-white hover:bg-slate-100 text-slate-600'
                    }`}
                  >
                    <span className="truncate">{label}</span>
                    <span className="font-mono text-[11px] opacity-80 tabular-nums">{formatNumber(cnt)}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Status / Situação (disponível para todos os grupos) */}
          <div className="flex flex-col gap-2">
            <h2 className="font-label text-[11px] uppercase tracking-wider text-slate-500">Status</h2>
            <div className="flex gap-1.5 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
              {(
                [
                  ['todos', 'Todos os status'],
                  ['aprovado', 'Aprovado'],
                  ['tramitacao', 'Em análise'],
                  ['rejeitado_vetado', 'Não aprovado / Vetado'],
                  ['concluido', 'Encerrado'],
                ] as const
              ).map(([key, label]) => {
                const cnt = key === 'todos' ? totalSituacaoBaseCount : (situacaoCounts.get(key) ?? 0);
                if (key !== 'todos' && cnt === 0 && situacao !== key) return null;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => updateParam('situacao', key)}
                    className={`shrink-0 text-left px-3.5 py-2 rounded-full border font-label text-label-sm flex items-center justify-between gap-2 transition-colors ${
                      situacao === key
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-slate-400'
                    }`}
                  >
                    <span>{label}</span>
                    <span className="font-mono text-[11px] opacity-80 tabular-nums">{formatNumber(cnt)}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Ano, Vereador, Bairro */}
          <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-3">
            <div>
              <label className="font-label text-[11px] uppercase tracking-wider text-slate-500 block mb-1.5">
                Ano
              </label>
              <div className="grid grid-cols-3 gap-1.5 bg-slate-100 p-1 rounded-full">
                {['todos', '2026', '2025'].map((y) => (
                  <button
                    key={y}
                    type="button"
                    onClick={() => updateParam('ano', y)}
                    className={`py-1.5 rounded-full font-mono text-[12px] transition-colors ${
                      ano === y ? 'bg-slate-900 text-white font-bold shadow-xs' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {y === 'todos' ? 'Todos' : y}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label
                htmlFor="filter-autor"
                className="font-label text-[11px] uppercase tracking-wider text-slate-500 block mb-1.5"
              >
                Vereador
              </label>
              <select
                id="filter-autor"
                value={autor}
                onChange={(e) => updateParam('autor', e.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 font-body text-body-sm text-slate-800"
              >
                <option value="todos">Todos os vereadores</option>
                {vereadoresAtivos.map((v) => (
                  <option key={v.id} value={String(v.id)}>
                    {v.nome} ({v.partido})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="filter-bairro"
                className="font-label text-[11px] uppercase tracking-wider text-slate-500 block mb-1.5"
              >
                Bairro de Campinas
              </label>
              <select
                id="filter-bairro"
                value={bairro}
                onChange={(e) => updateParam('bairro', e.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 font-body text-body-sm text-slate-800"
              >
                <option value="todos">Todos os bairros</option>
                {(resumo?.bairros ?? []).map((b) => (
                  <option key={b.bairro} value={b.bairro}>
                    {b.bairro} ({b.total_pedidos})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button
            type="button"
            onClick={resetFilters}
            className="w-fit inline-flex items-center gap-1.5 font-label text-label-sm font-semibold text-blue-700 hover:underline"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Limpar filtros</span>
          </button>
        </aside>

        {/* LISTA PRINCIPAL */}
        <div className="lg:col-span-9 flex flex-col gap-5 min-w-0">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-4 border-b border-slate-200/80">
            <div className="flex flex-col gap-1">
              <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg font-bold tracking-tight text-slate-950 flex items-center gap-2.5">
                <span
                  className="w-3.5 h-3.5 rounded-full shrink-0"
                  style={{ backgroundColor: activeVis.dotColor }}
                  aria-hidden="true"
                />
                <span>{activeGrupoMeta?.titulo ?? 'Propostas'}</span>
              </h1>
              <p className="font-body text-body-md text-slate-600 max-w-2xl">{activeGrupoMeta?.resumo}</p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <span className="font-mono text-mono-sm text-slate-500 tabular-nums">
                {formatNumber(filteredItems.length)} propostas
              </span>
              <a
                href={activeGrupoMeta?.url_sapl ?? saplLinks.materiasTodas}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-slate-200 bg-white hover:border-slate-400 font-label text-label-sm text-slate-600 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Fonte oficial (SAPL)</span>
              </a>
            </div>
          </div>

          {gruposCatalogo.length > 0 && <RegraClassificacaoBox grupos={gruposCatalogo} />}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateParam('q', searchInput.trim());
            }}
            className="flex items-center bg-slate-100/90 border border-transparent rounded-full p-1.5 pl-4 focus-within:bg-white focus-within:border-slate-300 focus-within:shadow-xs transition-all"
          >
            <Search className="w-4 h-4 text-slate-400 shrink-0" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => {
                setSearchInput(e.target.value);
                if (!e.target.value.trim()) updateParam('q', '');
              }}
              placeholder="Buscar por assunto, rua, bairro, número ou vereador..."
              className="w-full bg-transparent border-0 py-1.5 px-2.5 font-body text-body-md text-slate-900 placeholder:text-slate-500 focus:outline-none"
            />
            <button
              type="submit"
              className="px-5 py-2 rounded-full bg-slate-900 hover:bg-slate-800 text-white font-label text-label-sm shrink-0 transition-colors"
            >
              Buscar
            </button>
          </form>

          {loadingGrupo ? (
            <div className="bg-slate-50 border border-slate-200/80 rounded-3xl p-12 text-center font-body text-body-md text-slate-500">
              Carregando propostas oficiais deste grupo...
            </div>
          ) : (
            <div className="bg-white border border-slate-200/90 rounded-3xl divide-y divide-slate-100 overflow-hidden shadow-[0_2px_12px_rgba(15,23,42,0.03)]">
              {pageItems.length === 0 ? (
                <div className="p-10 text-center flex flex-col items-center gap-3">
                  <p className="font-headline text-title-md text-slate-900">
                    Nenhuma proposta encontrada para esse filtro.
                  </p>
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="px-5 py-2.5 rounded-full bg-slate-900 text-white font-label text-label-sm hover:bg-slate-800 transition-colors"
                  >
                    Limpar filtros
                  </button>
                </div>
              ) : (
                pageItems.map((item) => {
                  const sit = situacaoMeta(item.situacao);
                  const tSimp = tipoSimples(item.sigla);
                  return (
                    <article
                      key={item.id}
                      className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                    >
                      <div className="flex flex-col gap-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-mono-sm font-mono text-slate-500">
                          <span className="font-label font-semibold" style={{ color: activeVis.textColor }}>
                            {tSimp.label}
                          </span>
                          <span className="text-slate-300">·</span>
                          <span>{formatDate(item.data)}</span>
                          <span className="text-slate-300">·</span>
                          <span className="font-label text-slate-600">{temaLabel(item.tema)}</span>
                          {item.bairro && (
                            <>
                              <span className="text-slate-300">·</span>
                              <button
                                type="button"
                                onClick={() => updateParam('bairro', item.bairro!)}
                                className="inline-flex items-center gap-0.5 font-label text-blue-700 hover:underline"
                              >
                                <MapPin className="w-3 h-3" />
                                {item.bairro}
                              </button>
                            </>
                          )}
                        </div>

                        <h2 className="font-headline text-title-lg font-bold text-slate-900">
                          <Link
                            to={`/propostas/${item.id}?grupo=${grupo}`}
                            className="hover:text-blue-700 hover:underline"
                          >
                            {item.titulo}
                          </Link>
                        </h2>

                        <p className="font-body text-body-md text-slate-600 max-w-prose leading-relaxed">
                          {item.ementa}
                        </p>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 font-body text-body-sm text-slate-500">
                          {item.autores_nomes.length > 0 && (
                            <span>
                              Quem apresentou:{' '}
                              {item.autores_parl_ids.length > 0 ? (
                                item.autores_parl_ids.map((pid, idx) => {
                                  const v = vereadoresMap.get(pid);
                                  return (
                                    <span key={pid}>
                                      {idx > 0 && ', '}
                                      {v ? (
                                        <Link
                                          to={`/vereadores/${pid}?grupo=${grupo}#propostas`}
                                          className="text-blue-700 hover:underline font-semibold"
                                        >
                                          {v.nome} ({v.partido})
                                        </Link>
                                      ) : (
                                        item.autores_nomes[idx] ?? ''
                                      )}
                                    </span>
                                  );
                                })
                              ) : (
                                <strong className="font-medium text-slate-900">
                                  {item.autores_nomes.join(', ')}
                                </strong>
                              )}
                            </span>
                          )}

                          {item.ultima_votacao && (
                            <SourceNumber
                              to={`/propostas/${item.id}?grupo=${grupo}#votacoes`}
                              title="Ver detalhes da votação"
                              className="font-mono text-label-sm text-emerald-700 font-semibold"
                              iconClassName="w-3 h-3"
                            >
                              Placar: {item.ultima_votacao.sim} Sim / {item.ultima_votacao.nao} Não
                              {item.ultima_votacao.abstencoes > 0 ? ` / ${item.ultima_votacao.abstencoes} Abst.` : ''}
                            </SourceNumber>
                          )}

                          <Link
                            to={`/propostas/${item.id}?grupo=${grupo}`}
                            className="inline-flex items-center gap-1 font-label text-label-sm font-semibold text-blue-700 hover:underline"
                          >
                            <span>Ver detalhes</span>
                            <ArrowRight className="w-3 h-3" />
                          </Link>
                          {item.pdf && (
                            <a
                              href={item.pdf}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 font-label text-label-sm text-slate-500 hover:text-blue-700 hover:underline"
                            >
                              <FileText className="w-3 h-3" />
                              PDF original
                            </a>
                          )}
                        </div>
                      </div>

                      {sit && (
                        <div className="shrink-0">
                          <Badge variant={sit.variant}>{sit.label}</Badge>
                        </div>
                      )}
                    </article>
                  );
                })
              )}
            </div>
          )}

          {filteredItems.length > PAGE_SIZE && (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <span className="font-mono text-mono-sm text-slate-500 tabular-nums">
                Página {safePage} de {totalPages} · {formatNumber(filteredItems.length)} propostas
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => {
                    setPage((p) => Math.max(1, p - 1));
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="inline-flex items-center gap-1 px-4 py-2 rounded-full border border-slate-200 bg-white hover:border-slate-400 disabled:opacity-40 font-label text-label-sm text-slate-800 transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Anterior
                </button>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => {
                    setPage((p) => Math.min(totalPages, p + 1));
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="inline-flex items-center gap-1 px-4 py-2 rounded-full border border-slate-200 bg-white hover:border-slate-400 disabled:opacity-40 font-label text-label-sm text-slate-800 transition-colors"
                >
                  Próxima
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
