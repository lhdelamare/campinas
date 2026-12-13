import { useEffect, useMemo, useState } from 'react';
import { ArrowUpDown, ExternalLink, Search } from 'lucide-react';
import { loadVereadores } from '../lib/dataLoader';
import { normalizeText } from '../lib/format';
import { saplLinks } from '../lib/saplLinks';
import type { Vereador } from '../types/dados';
import { VereadorCard } from '../components/VereadorCard';

type SortKey =
  | 'nome_asc'
  | 'gastos_desc'
  | 'gastos_asc'
  | 'presenca_desc'
  | 'presenca_asc'
  | 'projetos_desc'
  | 'materias_desc'
  | 'votos_desc';

type StatusFiltro = 'ativos' | 'inativos' | 'todos';

export function VereadoresPage() {
  const [vereadores, setVereadores] = useState<Vereador[]>([]);
  const [loading, setLoading] = useState(true);
  const [busca, setBusca] = useState('');
  const [partido, setPartido] = useState('todos');
  const [sortBy, setSortBy] = useState<SortKey>('nome_asc');
  const [statusFiltro, setStatusFiltro] = useState<StatusFiltro>('ativos');

  useEffect(() => {
    loadVereadores()
      .then(setVereadores)
      .finally(() => setLoading(false));
  }, []);

  const contagensStatus = useMemo(() => {
    let ativos = 0;
    let inativos = 0;
    for (const v of vereadores) {
      if (v.ativo) ativos += 1;
      else inativos += 1;
    }
    return { ativos, inativos, todos: vereadores.length };
  }, [vereadores]);

  const partidos = useMemo(() => {
    const map = new Map<string, number>();
    for (const v of vereadores) {
      if (statusFiltro === 'ativos' && !v.ativo) continue;
      if (statusFiltro === 'inativos' && v.ativo) continue;
      map.set(v.partido, (map.get(v.partido) ?? 0) + 1);
    }
    return [...map.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [vereadores, statusFiltro]);

  const lista = useMemo(() => {
    const q = normalizeText(busca);
    const filtered = vereadores.filter((v) => {
      if (statusFiltro === 'ativos' && !v.ativo) return false;
      if (statusFiltro === 'inativos' && v.ativo) return false;
      if (partido !== 'todos' && v.partido !== partido) return false;
      if (
        q &&
        !normalizeText(v.nome).includes(q) &&
        !normalizeText(v.nome_completo).includes(q) &&
        !normalizeText(v.partido).includes(q)
      ) {
        return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      switch (sortBy) {
        case 'gastos_desc':
          return (b.gastos?.total_geral ?? 0) - (a.gastos?.total_geral ?? 0);
        case 'gastos_asc':
          return (a.gastos?.total_geral ?? 0) - (b.gastos?.total_geral ?? 0);
        case 'presenca_desc':
          return (
            b.presenca.taxa_ordem_dia_pct - a.presenca.taxa_ordem_dia_pct ||
            b.presenca.presente_ordem_dia - a.presenca.presente_ordem_dia
          );
        case 'presenca_asc':
          return a.presenca.taxa_ordem_dia_pct - b.presenca.taxa_ordem_dia_pct;
        case 'projetos_desc':
          return b.producao.projetos_lei - a.producao.projetos_lei;
        case 'materias_desc':
          return b.producao.total_materias - a.producao.total_materias;
        case 'votos_desc':
          return (
            b.votacoes.votos_contrarios_declarados +
            b.votacoes.abstencoes_declaradas -
            (a.votacoes.votos_contrarios_declarados + a.votacoes.abstencoes_declaradas)
          );
        default:
          return a.nome.localeCompare(b.nome);
      }
    });
  }, [vereadores, busca, partido, sortBy, statusFiltro]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 lg:px-6 py-10">
        <div className="animate-pulse grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-[420px] bg-slate-100 rounded-[26px]" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-6 py-8 lg:py-12 flex flex-col gap-7">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 pb-5 border-b border-slate-200/80">
        <div className="flex flex-col gap-1.5">
          <span className="font-label text-[11px] uppercase tracking-[0.12em] font-semibold text-slate-500">
            Mandato atual · 2025–2028
          </span>
          <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg font-bold tracking-tight text-slate-950">
            Vereadores de Campinas
          </h1>
          <p className="font-body text-body-lg text-slate-600 max-w-2xl">
            Veja os números oficiais de cada parlamentar. Toque em qualquer vereador ou indicador para explorar todos os
            detalhes aqui no site.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <span className="font-mono text-mono-sm text-slate-500">{lista.length} vereadores exibidos</span>
          <a
            href={saplLinks.parlamentares}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-slate-200 bg-white hover:border-slate-400 font-label text-label-sm text-slate-600 transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Fonte oficial (SAPL)</span>
          </a>
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div className="flex items-center bg-slate-100/90 border border-transparent rounded-full px-4 py-2 focus-within:bg-white focus-within:border-slate-300 focus-within:shadow-xs flex-1 max-w-md transition-all">
            <Search className="w-4 h-4 text-slate-400 shrink-0" />
            <input
              type="search"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar vereador por nome ou partido..."
              className="w-full bg-transparent border-0 pl-2.5 font-body text-body-md text-slate-900 placeholder:text-slate-500 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div
              role="group"
              aria-label="Filtrar por situação do mandato"
              className="inline-flex items-center p-1 rounded-full bg-slate-100 border border-slate-200/80"
            >
              {(
                [
                  ['ativos', `Em exercício (${contagensStatus.ativos})`],
                  ['inativos', `Afastados / licenciados (${contagensStatus.inativos})`],
                  ['todos', `Todos (${contagensStatus.todos})`],
                ] as [StatusFiltro, string][]
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setStatusFiltro(key);
                    setPartido('todos');
                  }}
                  aria-pressed={statusFiltro === key}
                  className={`px-3.5 py-1.5 rounded-full font-label text-label-sm transition-colors ${
                    statusFiltro === key
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-950'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="inline-flex items-center gap-2 bg-white border border-slate-200 rounded-full px-4 py-2 min-h-[40px] shadow-xs">
              <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortKey)}
                aria-label="Ordenar lista"
                className="bg-transparent border-0 font-label text-label-sm text-slate-800 focus:outline-none pr-1"
              >
                <option value="nome_asc">Ordem alfabética (A–Z)</option>
                <option value="gastos_desc">Gastos: maior para menor</option>
                <option value="gastos_asc">Gastos: menor para maior</option>
                <option value="presenca_desc">Presença: maior para menor</option>
                <option value="presenca_asc">Presença: menor para maior</option>
                <option value="projetos_desc">Mais propostas de lei</option>
                <option value="materias_desc">Mais propostas no total</option>
                <option value="votos_desc">Mais votos contra ou abstenções</option>
              </select>
            </div>
          </div>
        </div>

        {/* Party chips */}
        <div className="flex gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible">
          <button
            type="button"
            onClick={() => setPartido('todos')}
            className={`shrink-0 px-4 py-2 rounded-full border font-label text-label-sm transition-colors ${
              partido === 'todos'
                ? 'border-slate-900 bg-slate-900 text-white'
                : 'border-slate-200 bg-white text-slate-600 hover:border-slate-400 hover:text-slate-900'
            }`}
          >
            Todos
          </button>
          {partidos.map(([sigla, cnt]) => (
            <button
              key={sigla}
              type="button"
              onClick={() => setPartido(sigla)}
              className={`shrink-0 px-4 py-2 rounded-full border font-label text-label-sm transition-colors ${
                partido === sigla
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-slate-400 hover:text-slate-900'
              }`}
            >
              {sigla} ({cnt})
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch">
        {lista.map((v) => (
          <VereadorCard key={v.id} vereador={v} />
        ))}
      </div>

      {lista.length === 0 && (
        <div className="bg-slate-50 border border-slate-200/80 rounded-3xl p-10 text-center flex flex-col items-center gap-3">
          <p className="font-headline text-title-md text-slate-900">Nenhum vereador encontrado para esse filtro.</p>
          <button
            type="button"
            onClick={() => {
              setBusca('');
              setPartido('todos');
              setStatusFiltro('todos');
            }}
            className="px-5 py-2.5 rounded-full bg-slate-900 text-white font-label text-label-sm hover:bg-slate-800 transition-colors"
          >
            Limpar filtros
          </button>
        </div>
      )}
    </div>
  );
}
