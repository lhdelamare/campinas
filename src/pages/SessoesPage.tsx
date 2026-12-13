import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  FileText,
  RotateCcw,
  Scale,
  Search,
  Users,
  Video,
} from 'lucide-react';
import { loadResumo, loadSessoes, loadVereadores, loadVotacoes } from '../lib/dataLoader';
import {
  formatDate,
  formatMonth,
  formatNumber,
  formatPercent,
  normalizeText,
  resolveSessaoStatus,
} from '../lib/format';
import { saplLinks } from '../lib/saplLinks';
import type { ResumoData, Sessao, Vereador, Votacao } from '../types/dados';
import { Avatar } from '../components/Avatar';
import { Badge } from '../components/Badge';

const PAGE_SIZE = 20;

export function SessoesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [sessoes, setSessoes] = useState<Sessao[]>([]);
  const [vereadores, setVereadores] = useState<Vereador[]>([]);
  const [votacoes, setVotacoes] = useState<Votacao[]>([]);
  const [resumo, setResumo] = useState<ResumoData | null>(null);
  const [loading, setLoading] = useState(true);

  const aba = searchParams.get('aba') === 'presenca' ? 'presenca' : 'reunioes';
  const tipoFiltro = searchParams.get('tipo') || 'todos';
  const anoFiltro = searchParams.get('ano') || 'todos';
  const mesFiltro = searchParams.get('mes') || 'todos';
  const [busca, setBusca] = useState(searchParams.get('q') || '');
  const [page, setPage] = useState(1);

  const [presSort, setPresSort] = useState<'od_desc' | 'od_asc' | 'ab_desc' | 'nome'>('od_desc');
  const [mostrarInativos, setMostrarInativos] = useState(false);

  useEffect(() => {
    Promise.all([loadSessoes(), loadVereadores(), loadVotacoes(), loadResumo()])
      .then(([s, v, vot, r]) => {
        setSessoes(s);
        setVereadores(v);
        setVotacoes(vot);
        setResumo(r);
      })
      .finally(() => setLoading(false));
  }, []);

  const updateParam = (key: string, val: string) => {
    const next = new URLSearchParams(searchParams);
    if (!val || val === 'todos' || (key === 'aba' && val === 'reunioes')) next.delete(key);
    else next.set(key, val);
    setSearchParams(next, { replace: true });
    setPage(1);
  };

  const votacoesPorSessao = useMemo(() => {
    const map = new Map<number, { total: number; divergentes: number }>();
    for (const v of votacoes) {
      const cur = map.get(v.sessao_id) ?? { total: 0, divergentes: 0 };
      cur.total += 1;
      if (v.divergente) cur.divergentes += 1;
      map.set(v.sessao_id, cur);
    }
    return map;
  }, [votacoes]);

  const tiposDisponiveis = useMemo(() => {
    const counts = new Map<string, number>();
    for (const s of sessoes) {
      counts.set(s.tipo, (counts.get(s.tipo) ?? 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [sessoes]);

  const mesesDisponiveis = useMemo(() => {
    const set = new Set<string>();
    for (const s of sessoes) {
      if (s.data && s.data.length >= 7) set.add(s.data.slice(0, 7));
    }
    return [...set].sort().reverse();
  }, [sessoes]);

  const sessoesFiltradas = useMemo(() => {
    const q = normalizeText(busca);
    return sessoes.filter((s) => {
      if (tipoFiltro !== 'todos' && s.tipo !== tipoFiltro) return false;
      if (anoFiltro !== 'todos' && !(s.data ?? '').startsWith(anoFiltro)) return false;
      if (mesFiltro !== 'todos' && !(s.data ?? '').startsWith(mesFiltro)) return false;
      if (q) {
        const pautaText = [
          s.tema_solene ?? '',
          ...(s.pauta_ordem_dia ?? []).map((p) => `${p.titulo} ${p.ementa}`),
        ].join(' ');
        const hay = normalizeText(`${s.titulo} ${s.tipo} ${s.numero} ${s.data ?? ''} ${pautaText}`);
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [sessoes, tipoFiltro, anoFiltro, mesFiltro, busca]);

  const totalPages = Math.max(1, Math.ceil(sessoesFiltradas.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = sessoesFiltradas.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const rankingPresenca = useMemo(() => {
    const base = vereadores.filter((v) => mostrarInativos || v.ativo);
    return [...base].sort((a, b) => {
      switch (presSort) {
        case 'od_asc':
          return a.presenca.taxa_ordem_dia_pct - b.presenca.taxa_ordem_dia_pct || a.nome.localeCompare(b.nome);
        case 'ab_desc':
          return (b.presenca.taxa_abertura_pct ?? 0) - (a.presenca.taxa_abertura_pct ?? 0) || a.nome.localeCompare(b.nome);
        case 'nome':
          return a.nome.localeCompare(b.nome);
        default:
          return b.presenca.taxa_ordem_dia_pct - a.presenca.taxa_ordem_dia_pct || a.nome.localeCompare(b.nome);
      }
    });
  }, [vereadores, mostrarInativos, presSort]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 lg:px-6 py-12">
        <div className="animate-pulse flex flex-col gap-4">
          <div className="h-10 w-72 bg-slate-100 rounded-2xl" />
          <div className="h-24 w-full bg-slate-100 rounded-3xl" />
          <div className="h-64 w-full bg-slate-100 rounded-3xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-6 py-8 lg:py-12 flex flex-col gap-7">
      {/* Cabeçalho */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-slate-200/80">
        <div className="flex flex-col gap-1.5">
          <span className="font-label text-[11px] uppercase tracking-[0.12em] font-semibold text-slate-500">
            19ª Legislatura · 2025–2026
          </span>
          <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg font-bold tracking-tight text-slate-950">
            Reuniões e Presença na Câmara
          </h1>
          <p className="font-body text-body-lg text-slate-600 max-w-2xl">
            Consulte todas as reuniões plenárias realizadas em Campinas, quem esteve presente, as atas em PDF e o
            relatório completo de assiduidade dos vereadores.
          </p>
        </div>

        <a
          href={aba === 'presenca' ? saplLinks.presencaRelatorio : saplLinks.sessoesGestao}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-slate-200 bg-white hover:border-slate-400 font-label text-label-sm text-slate-700 shrink-0 w-fit transition-colors"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          <span>Fonte oficial (SAPL)</span>
        </a>
      </div>

      {/* KPIs */}
      {resumo && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4 flex flex-col gap-1">
            <span className="font-label text-[11px] uppercase tracking-wider text-slate-500">Total de reuniões</span>
            <span className="font-headline text-[26px] font-bold text-slate-950 tabular-nums">
              {formatNumber(resumo.kpis.sessoes_total)}
            </span>
            <span className="font-body text-[12px] text-slate-500">Ordinárias, extraordinárias e solenes</span>
          </div>
          <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4 flex flex-col gap-1">
            <span className="font-label text-[11px] uppercase tracking-wider text-slate-500">Ordinárias c/ chamada</span>
            <span className="font-headline text-[26px] font-bold text-slate-950 tabular-nums">
              {formatNumber(resumo.kpis.sessoes_ordinarias_com_presenca)}
            </span>
            <span className="font-body text-[12px] text-slate-500">Base do cálculo de presença</span>
          </div>
          <div className="bg-emerald-50/70 border border-emerald-200/80 rounded-2xl p-4 flex flex-col gap-1">
            <span className="font-label text-[11px] uppercase tracking-wider text-emerald-800">Presença média</span>
            <span className="font-headline text-[26px] font-bold text-emerald-900 tabular-nums">
              {formatPercent(resumo.kpis.media_presenca_pct)}
            </span>
            <span className="font-body text-[12px] text-emerald-800/80">Na Ordem do Dia (hora da votação)</span>
          </div>
          <Link
            to="/votacoes"
            className="bg-blue-50/60 border border-blue-200/80 hover:border-blue-400 rounded-2xl p-4 flex flex-col gap-1 transition-colors"
          >
            <span className="font-label text-[11px] uppercase tracking-wider text-blue-800">Votações registradas</span>
            <span className="font-headline text-[26px] font-bold text-blue-900 tabular-nums">
              {formatNumber(resumo.kpis.total_votacoes)}
            </span>
            <span className="font-label text-[12px] text-blue-700 font-semibold inline-flex items-center gap-1">
              <span>Ver todas as votações</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </Link>
        </div>
      )}

      {/* Abas: Reuniões vs Relatório de Presença */}
      <div className="flex flex-wrap items-center gap-2" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={aba === 'reunioes'}
          onClick={() => updateParam('aba', 'reunioes')}
          className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full border font-label text-label-md transition-colors ${
            aba === 'reunioes'
              ? 'border-slate-900 bg-slate-900 text-white'
              : 'border-slate-200 bg-white text-slate-700 hover:border-slate-400'
          }`}
        >
          <Calendar className="w-4 h-4" />
          <span>Reuniões realizadas ({formatNumber(sessoes.length)})</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={aba === 'presenca'}
          onClick={() => updateParam('aba', 'presenca')}
          className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full border font-label text-label-md transition-colors ${
            aba === 'presenca'
              ? 'border-slate-900 bg-slate-900 text-white'
              : 'border-slate-200 bg-white text-slate-700 hover:border-slate-400'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Relatório de Presença ({vereadores.filter((v) => v.ativo).length} vereadores)</span>
        </button>
      </div>

      {aba === 'reunioes' ? (
        <section className="flex flex-col gap-5">
          {/* Filtros de reuniões */}
          <div className="bg-white border border-slate-200/90 rounded-3xl p-4 sm:p-5 flex flex-col gap-3.5 shadow-[0_2px_12px_rgba(15,23,42,0.03)]">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
              <div className="md:col-span-5 flex items-center bg-slate-100/90 border border-transparent rounded-full px-4 py-2 focus-within:bg-white focus-within:border-slate-300 transition-all">
                <Search className="w-4 h-4 text-slate-400 shrink-0" />
                <input
                  type="search"
                  value={busca}
                  onChange={(e) => {
                    setBusca(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Buscar por número, tipo ou data (ex: 72, Ordinária, 2026-12)..."
                  className="w-full bg-transparent border-0 pl-2.5 font-body text-body-sm text-slate-900 placeholder:text-slate-500 focus:outline-none"
                />
              </div>

              <div className="md:col-span-3">
                <select
                  value={tipoFiltro}
                  onChange={(e) => updateParam('tipo', e.target.value)}
                  aria-label="Filtrar por tipo de reunião"
                  className="w-full rounded-full border border-slate-200 bg-white px-4 py-2.5 font-body text-body-sm text-slate-800"
                >
                  <option value="todos">Todos os tipos ({sessoes.length})</option>
                  {tiposDisponiveis.map(([tipo, cnt]) => (
                    <option key={tipo} value={tipo}>
                      {tipo} ({cnt})
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-2">
                <select
                  value={mesFiltro}
                  onChange={(e) => updateParam('mes', e.target.value)}
                  aria-label="Filtrar por mês"
                  className="w-full rounded-full border border-slate-200 bg-white px-4 py-2.5 font-mono text-[12px] text-slate-800"
                >
                  <option value="todos">Todos os meses</option>
                  {mesesDisponiveis.map((m) => (
                    <option key={m} value={m}>
                      {formatMonth(m)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-2">
                <select
                  value={anoFiltro}
                  onChange={(e) => updateParam('ano', e.target.value)}
                  aria-label="Filtrar por ano"
                  className="w-full rounded-full border border-slate-200 bg-white px-4 py-2.5 font-mono text-[12px] text-slate-800"
                >
                  <option value="todos">2025 e 2026</option>
                  <option value="2026">2026</option>
                  <option value="2025">2025</option>
                </select>
              </div>
            </div>

            {(tipoFiltro !== 'todos' || anoFiltro !== 'todos' || mesFiltro !== 'todos' || busca) && (
              <div className="flex items-center justify-between pt-1">
                <span className="font-mono text-mono-sm text-slate-500">
                  {formatNumber(sessoesFiltradas.length)} reuniões encontradas
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setBusca('');
                    setSearchParams({}, { replace: true });
                    setPage(1);
                  }}
                  className="inline-flex items-center gap-1.5 font-label text-label-sm font-semibold text-blue-700 hover:underline"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Limpar filtros
                </button>
              </div>
            )}
          </div>

          {/* Lista de reuniões */}
          <div className="bg-white border border-slate-200/90 rounded-3xl divide-y divide-slate-100 overflow-hidden shadow-[0_2px_12px_rgba(15,23,42,0.03)]">
            {pageItems.length === 0 ? (
              <div className="p-10 text-center font-body text-body-md text-slate-500">
                Nenhuma reunião encontrada para esses filtros.
              </div>
            ) : (
              pageItems.map((s) => {
                const vStats = votacoesPorSessao.get(s.id);
                const status = resolveSessaoStatus(s);
                const isAgendada = status === 'agendada';
                const isNaoIniciada = status === 'nao_iniciada';
                const isEmAndamento = status === 'em_andamento';
                const totalPauta = (s.pauta_ordem_dia?.length ?? 0) + (s.pauta_expediente?.length ?? 0);

                const rowClass = isAgendada
                  ? 'bg-sky-50/75 hover:bg-sky-50 border-l-4 border-l-sky-500'
                  : isNaoIniciada
                    ? 'bg-amber-50/55 hover:bg-amber-50/80 border-l-4 border-l-amber-400'
                    : isEmAndamento
                      ? 'bg-emerald-50/55 hover:bg-emerald-50 border-l-4 border-l-emerald-500'
                      : 'hover:bg-slate-50/70';

                return (
                  <article
                    key={s.id}
                    className={`p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${rowClass}`}
                  >
                    <div className="flex flex-col gap-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 font-mono text-mono-sm text-slate-500">
                        <span>{formatDate(s.data)}</span>
                        {s.hora_inicio && (
                          <>
                            <span className="text-slate-300">·</span>
                            <span>
                              {s.hora_inicio}
                              {s.hora_fim ? ` – ${s.hora_fim}` : ''}
                            </span>
                          </>
                        )}
                        <span className="text-slate-300">·</span>
                        <Badge variant={s.tipo === 'Ordinária' ? 'success' : 'neutral'} dot={false}>
                          {s.tipo}
                        </Badge>
                        {isAgendada && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-sky-600 text-white font-label text-[11px] font-semibold">
                            <Clock className="w-3 h-3" />
                            Agendada · ainda vai acontecer
                          </span>
                        )}
                        {isEmAndamento && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-600 text-white font-label text-[11px] font-semibold">
                            Em andamento
                          </span>
                        )}
                        {isNaoIniciada && (
                          <Badge variant="warning">Não iniciada</Badge>
                        )}
                      </div>

                      <h2 className="font-headline text-title-md font-bold text-slate-900">
                        <Link to={`/sessoes/${s.id}`} className="hover:text-blue-700 hover:underline">
                          {s.titulo}
                        </Link>
                      </h2>

                      {s.tema_solene && (
                        <p className="font-body text-body-sm text-slate-600 line-clamp-1">{s.tema_solene}</p>
                      )}

                      {isAgendada ? (
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-body-sm text-sky-900/90 pt-0.5">
                          <span>
                            Reunião ainda não iniciada · prevista para{' '}
                            <strong className="font-semibold">
                              {formatDate(s.data)}
                              {s.hora_inicio ? ` às ${s.hora_inicio}` : ''}
                            </strong>
                          </span>
                          <span>
                            {totalPauta > 0
                              ? `Pauta com ${totalPauta} ${totalPauta === 1 ? 'item' : 'itens'}`
                              : s.publicar_pauta
                                ? 'Pauta publicada'
                                : 'Pauta ainda não publicada'}
                          </span>
                        </div>
                      ) : isNaoIniciada ? (
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-body-sm text-amber-900/90 pt-0.5">
                          <span>Reunião sem início registrado no SAPL</span>
                          {totalPauta > 0 && (
                            <span>
                              Pauta: <strong className="font-mono">{totalPauta}</strong> itens
                            </span>
                          )}
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-body-sm text-slate-600 pt-0.5">
                          {totalPauta > 0 && (
                            <span>
                              Pauta: <strong className="font-mono text-slate-900">{totalPauta}</strong> itens
                            </span>
                          )}
                          <span>
                            Abertura: <strong className="font-mono text-slate-900">{s.presentes_sessao.length}</strong>{' '}
                            presentes
                          </span>
                          <span>
                            Ordem do Dia:{' '}
                            <strong className="font-mono text-slate-900">{s.presentes_ordem_dia.length}</strong> presentes
                          </span>
                          {vStats && vStats.total > 0 && (
                            <span className="inline-flex items-center gap-1 text-blue-700 font-medium">
                              <Scale className="w-3.5 h-3.5" />
                              {vStats.total} {vStats.total === 1 ? 'votação' : 'votações'}
                              {vStats.divergentes > 0 ? ` (${vStats.divergentes} sem unanimidade)` : ''}
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {s.url_video && (
                        <a
                          href={s.url_video}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-slate-200 bg-white hover:border-blue-300 hover:text-blue-700 font-label text-label-sm text-slate-600 transition-colors"
                        >
                          <Video className="w-3.5 h-3.5" />
                          <span>Vídeo</span>
                        </a>
                      )}
                      {s.ata_pdf && (
                        <a
                          href={s.ata_pdf}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-slate-200 bg-white hover:border-blue-300 hover:text-blue-700 font-label text-label-sm text-slate-600 transition-colors"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>Ata PDF</span>
                        </a>
                      )}
                      <Link
                        to={`/sessoes/${s.id}`}
                        className={`inline-flex items-center gap-1 px-4 py-1.5 rounded-full font-label text-label-sm transition-colors ${
                          isAgendada
                            ? 'bg-sky-700 hover:bg-sky-800 text-white'
                            : 'bg-slate-900 hover:bg-slate-800 text-white'
                        }`}
                      >
                        <span>{isAgendada ? 'Ver detalhes' : 'Ver reunião'}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </article>
                );
              })
            )}
          </div>

          {sessoesFiltradas.length > PAGE_SIZE && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="font-mono text-mono-sm text-slate-500 tabular-nums">
                Página {safePage} de {totalPages} · {formatNumber(sessoesFiltradas.length)} reuniões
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
        </section>
      ) : (
        <section className="flex flex-col gap-4">
          {/* Controles do relatório de presença */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-slate-50 border border-slate-200/80 font-body text-body-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={mostrarInativos}
                onChange={(e) => setMostrarInativos(e.target.checked)}
                className="rounded border-slate-300 text-slate-900 focus:ring-slate-900"
              />
              Incluir licenciados / afastados
            </label>

            <select
              value={presSort}
              onChange={(e) => setPresSort(e.target.value as typeof presSort)}
              aria-label="Ordenar relatório de presença"
              className="rounded-full border border-slate-200 bg-white px-4 py-2 font-label text-label-sm text-slate-800"
            >
              <option value="od_desc">Presença na votação: maior para menor</option>
              <option value="od_asc">Presença na votação: menor para maior</option>
              <option value="ab_desc">Presença na abertura: maior para menor</option>
              <option value="nome">Ordem alfabética (A–Z)</option>
            </select>
          </div>

          <div className="bg-white border border-slate-200/90 rounded-3xl divide-y divide-slate-100 overflow-hidden shadow-[0_2px_12px_rgba(15,23,42,0.03)]">
            {rankingPresenca.map((v) => {
              const totalOd = v.presenca.sessoes_ordem_dia_total ?? v.presenca.sessoes_total;
              return (
                <Link
                  key={v.id}
                  to={`/vereadores/${v.id}#presenca`}
                  className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-slate-50/80 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar src={v.foto} name={v.nome} size="md" />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-headline text-title-md font-bold text-slate-900">{v.nome}</span>
                        <span className="px-2 py-0.5 rounded-md bg-slate-900 text-white font-label text-[10px] font-bold uppercase">
                          {v.partido}
                        </span>
                        {!v.ativo && <Badge variant="neutral">Afastado</Badge>}
                      </div>
                      <p className="font-body text-body-sm text-slate-500 mt-0.5">
                        Abertura: {v.presenca.presente_abertura}/{v.presenca.sessoes_total} (
                        {formatPercent(v.presenca.taxa_abertura_pct ?? 0)}) · Ordem do Dia:{' '}
                        {v.presenca.presente_ordem_dia}/{totalOd}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 md:w-72 shrink-0">
                    <div className="flex-1 flex flex-col gap-1">
                      <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-slate-900 rounded-full"
                          style={{ width: `${Math.min(100, Math.max(2, v.presenca.taxa_ordem_dia_pct))}%` }}
                        />
                      </div>
                      <span className="font-mono text-[11px] text-slate-500">
                        {v.presenca.ausencias} sem registro de presença
                      </span>
                    </div>
                    <span className="font-headline text-[20px] font-bold text-slate-950 tabular-nums w-16 text-right">
                      {formatPercent(v.presenca.taxa_ordem_dia_pct)}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
