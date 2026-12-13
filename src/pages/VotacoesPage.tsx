import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, ExternalLink, Info, RotateCcw, Search } from 'lucide-react';
import { loadVereadores, loadVotacoes } from '../lib/dataLoader';
import { formatNumber, normalizeText } from '../lib/format';
import { saplLinks } from '../lib/saplLinks';
import type { Vereador, Votacao } from '../types/dados';
import { SourceNumber } from '../components/SourceNumber';
import { VotacaoCard } from '../components/VotacaoCard';

const PAGE_SIZE = 15;

export function VotacoesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [votacoes, setVotacoes] = useState<Votacao[]>([]);
  const [vereadores, setVereadores] = useState<Vereador[]>([]);
  const [loading, setLoading] = useState(true);

  const apenasDivergentes = searchParams.get('divergentes') === '1';
  const resultado = searchParams.get('resultado') || 'todos';
  const ano = searchParams.get('ano') || 'todos';
  const parlFiltro = searchParams.get('vereador') || 'todos';
  const qParam = searchParams.get('q') || '';

  const [busca, setBusca] = useState(qParam);
  const [page, setPage] = useState(1);

  useEffect(() => {
    Promise.all([loadVotacoes(), loadVereadores()])
      .then(([vot, ver]) => {
        setVotacoes(vot);
        setVereadores(ver);
      })
      .finally(() => setLoading(false));
  }, []);

  const vereadoresMap = useMemo(() => new Map(vereadores.map((v) => [v.id, v])), [vereadores]);
  const vereadoresAtivos = useMemo(
    () => vereadores.filter((v) => v.ativo).sort((a, b) => a.nome.localeCompare(b.nome)),
    [vereadores],
  );

  const updateParam = (key: string, val: string) => {
    const next = new URLSearchParams(searchParams);
    if (!val || val === 'todos' || val === '0') next.delete(key);
    else next.set(key, val);
    setSearchParams(next, { replace: true });
    setPage(1);
  };

  const resultadosDisponiveis = useMemo(() => {
    const counts = new Map<string, number>();
    for (const v of votacoes) {
      counts.set(v.resultado, (counts.get(v.resultado) ?? 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [votacoes]);

  const filtradas = useMemo(() => {
    const q = normalizeText(busca);
    const pid = parlFiltro !== 'todos' ? Number(parlFiltro) : null;
    return votacoes.filter((v) => {
      if (apenasDivergentes && !v.divergente) return false;
      if (resultado !== 'todos' && v.resultado !== resultado) return false;
      if (ano !== 'todos' && !v.data.startsWith(ano)) return false;
      if (pid) {
        const declarou = v.votos_contrarios_ids.includes(pid) || v.abstencoes_ids.includes(pid);
        if (apenasDivergentes) {
          if (!declarou) return false;
        } else {
          if (!declarou && !(v.votos_sim_ids ?? []).includes(pid) && !v.presentes_ordem_dia_ids.includes(pid)) {
            return false;
          }
        }
      }
      if (q) {
        const hay = normalizeText(
          `${v.materia_titulo} ${v.materia_ementa} ${v.observacao} ${v.resultado} ${v.materia_autores.join(' ')}`,
        );
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [votacoes, apenasDivergentes, resultado, ano, parlFiltro, busca]);

  const totalPages = Math.max(1, Math.ceil(filtradas.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtradas.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const totalDivergentes = useMemo(() => votacoes.filter((v) => v.divergente).length, [votacoes]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 lg:px-6 py-12">
        <div className="animate-pulse flex flex-col gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-44 bg-slate-100 rounded-3xl" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-6 py-8 lg:py-12 flex flex-col gap-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 pb-5 border-b border-slate-200/80">
        <div className="flex flex-col gap-1.5">
          <span className="font-label text-[11px] uppercase tracking-[0.12em] font-semibold text-slate-500">
            Mandato atual · 2025–2026
          </span>
          <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg font-bold tracking-tight text-slate-950">
            Votações na Câmara
          </h1>
          <p className="font-body text-body-lg text-slate-600 max-w-2xl">
            Placar oficial de cada votação, quem declarou voto contrário ou abstenção e lista oficial de vereadores
            presentes na hora da votação.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <SourceNumber
            to="/sessoes"
            title="Ver todas as reuniões plenárias"
            className="font-mono text-mono-sm text-slate-600"
            iconClassName="w-3.5 h-3.5"
          >
            {formatNumber(filtradas.length)} votações
          </SourceNumber>
          <a
            href={saplLinks.sessoesGestao}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-slate-200 bg-white hover:border-slate-400 font-label text-label-sm text-slate-600 transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Fonte oficial (SAPL)</span>
          </a>
        </div>
      </div>

      {/* Explicação simples e neutra */}
      <div className="bg-slate-50/90 border border-slate-200/80 rounded-2xl p-4 sm:p-5 flex items-start gap-3">
        <div className="w-8 h-8 rounded-xl bg-white border border-slate-200 flex items-center justify-center shrink-0 text-blue-600">
          <Info className="w-4 h-4" />
        </div>
        <p className="font-body text-body-sm text-slate-600 leading-relaxed">
          <strong className="text-slate-900">Como a Câmara de Campinas registra os votos:</strong> nas votações
          nominais, o SAPL registra o voto individual de cada vereador no painel eletrônico (Sim, Não ou Abstenção). Nas
          votações simbólicas, exibimos o placar oficial ({totalDivergentes} votações com voto contrário ou abstenção) e
          a lista oficial de presentes na Ordem do Dia.
        </p>
      </div>

      {/* Filtros */}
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
              placeholder="Buscar assunto, número do projeto ou vereador..."
              className="w-full bg-transparent border-0 pl-2.5 font-body text-body-sm text-slate-900 placeholder:text-slate-500 focus:outline-none"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={resultado}
              onChange={(e) => updateParam('resultado', e.target.value)}
              aria-label="Filtrar por resultado"
              className="w-full rounded-full border border-slate-200 bg-white px-4 py-2.5 font-body text-body-sm text-slate-800"
            >
              <option value="todos">Todos os resultados</option>
              {resultadosDisponiveis.map(([res, cnt]) => (
                <option key={res} value={res}>
                  {res} ({cnt})
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={parlFiltro}
              onChange={(e) => updateParam('vereador', e.target.value)}
              aria-label="Filtrar por vereador"
              className="w-full rounded-full border border-slate-200 bg-white px-4 py-2.5 font-body text-body-sm text-slate-800"
            >
              <option value="todos">Todos os vereadores</option>
              {vereadoresAtivos.map((v) => (
                <option key={v.id} value={String(v.id)}>
                  {v.nome}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={ano}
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

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <button
            type="button"
            onClick={() => updateParam('divergentes', apenasDivergentes ? '0' : '1')}
            className={`px-4 py-2 rounded-full border font-label text-label-sm transition-colors ${
              apenasDivergentes
                ? 'border-rose-300 bg-rose-50 text-rose-800 font-semibold'
                : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-rose-300'
            }`}
          >
            {apenasDivergentes ? '✓ ' : ''}Mostrar só votações com voto Não ou abstenção ({totalDivergentes})
          </button>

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
      </div>

      {/* Lista */}
      <div className="flex flex-col gap-4">
        {pageItems.length === 0 ? (
          <div className="bg-slate-50 border border-slate-200/80 rounded-3xl p-10 text-center">
            <p className="font-headline text-title-md text-slate-900">
              Nenhuma votação encontrada para esses filtros.
            </p>
          </div>
        ) : (
          pageItems.map((v) => (
            <VotacaoCard
              key={v.id}
              votacao={v}
              vereadoresMap={vereadoresMap}
              highlightParlamentarId={parlFiltro !== 'todos' ? Number(parlFiltro) : undefined}
            />
          ))
        )}
      </div>

      {filtradas.length > PAGE_SIZE && (
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <span className="font-mono text-mono-sm text-slate-500 tabular-nums">
            Página {safePage} de {totalPages} · {formatNumber(filtradas.length)} votações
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
  );
}
