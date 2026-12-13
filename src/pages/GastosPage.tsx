import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpDown,
  ExternalLink,
  Fuel,
  Info,
  Package,
  Printer,
  Search,
  Users,
  Wallet,
} from 'lucide-react';
import { loadGastos } from '../lib/dataLoader';
import { formatCurrency, formatDate, formatNumber, normalizeText } from '../lib/format';
import type { GastoRankingItem, GastosData, GastoTotais } from '../types/dados';
import { Avatar } from '../components/Avatar';
import { Badge } from '../components/Badge';

type PeriodoKey = 'todos' | '2026' | '2025';
type SortKey =
  | 'total_desc'
  | 'total_asc'
  | 'gabinete_desc'
  | 'funcionarios_desc'
  | 'combustivel_desc'
  | 'material_desc'
  | 'reprografia_desc';

const MESES_NOMES = [
  '',
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

function getTotaisPeriodo(item: GastoRankingItem, periodo: PeriodoKey): GastoTotais {
  if (periodo === '2025' || periodo === '2026') {
    return item.por_ano[periodo] ?? item.totais;
  }
  return item.totais;
}

export function GastosPage() {
  const [gastos, setGastos] = useState<GastosData | null>(null);
  const [loading, setLoading] = useState(true);

  const [aba, setAba] = useState<'ranking' | 'comissionados'>('ranking');
  const [periodo, setPeriodo] = useState<PeriodoKey>('todos');
  const [sortBy, setSortBy] = useState<SortKey>('total_desc');
  const [partido, setPartido] = useState('todos');
  const [mostrarInativos, setMostrarInativos] = useState(false);
  const [busca, setBusca] = useState('');

  const [buscaCom, setBuscaCom] = useState('');
  const [cargoCom, setCargoCom] = useState('todos');
  const [comLimit, setComLimit] = useState(40);

  useEffect(() => {
    loadGastos()
      .then(setGastos)
      .finally(() => setLoading(false));
  }, []);

  const totaisPeriodo = useMemo(() => {
    if (!gastos) return null;
    if (periodo === '2025' || periodo === '2026') {
      return gastos.totais_por_ano[periodo] ?? gastos.totais_gerais;
    }
    return gastos.totais_gerais;
  }, [gastos, periodo]);

  const partidos = useMemo(() => {
    if (!gastos) return [];
    const map = new Map<string, number>();
    for (const r of gastos.ranking) {
      if (!mostrarInativos && !r.ativo) continue;
      map.set(r.partido, (map.get(r.partido) ?? 0) + 1);
    }
    return [...map.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [gastos, mostrarInativos]);

  const rankingFiltrado = useMemo(() => {
    if (!gastos) return [];
    const q = normalizeText(busca);
    const base = gastos.ranking.filter((r) => {
      if (!mostrarInativos && !r.ativo) return false;
      if (partido !== 'todos' && r.partido !== partido) return false;
      if (q && !normalizeText(r.nome).includes(q) && !normalizeText(r.partido).includes(q)) return false;
      return true;
    });

    return [...base].sort((a, b) => {
      const ta = getTotaisPeriodo(a, periodo);
      const tb = getTotaisPeriodo(b, periodo);
      switch (sortBy) {
        case 'total_asc':
          return ta.total_geral - tb.total_geral || a.nome.localeCompare(b.nome);
        case 'gabinete_desc':
          return tb.total_gabinete - ta.total_gabinete || a.nome.localeCompare(b.nome);
        case 'funcionarios_desc':
          return tb.funcionarios - ta.funcionarios || a.nome.localeCompare(b.nome);
        case 'combustivel_desc':
          return tb.combustivel - ta.combustivel || a.nome.localeCompare(b.nome);
        case 'material_desc':
          return tb.material - ta.material || a.nome.localeCompare(b.nome);
        case 'reprografia_desc':
          return tb.reprografia_qtd - ta.reprografia_qtd || a.nome.localeCompare(b.nome);
        default:
          return tb.total_geral - ta.total_geral || a.nome.localeCompare(b.nome);
      }
    });
  }, [gastos, periodo, sortBy, partido, mostrarInativos, busca]);

  const maxValorBarra = useMemo(() => {
    let m = 1;
    for (const r of rankingFiltrado) {
      const t = getTotaisPeriodo(r, periodo);
      if (t.total_geral > m) m = t.total_geral;
    }
    return m;
  }, [rankingFiltrado, periodo]);

  const cargosComissionados = useMemo(() => {
    const regs = gastos?.comissionados_ultimo_mes?.registros ?? [];
    const map = new Map<string, number>();
    for (const c of regs) {
      map.set(c.cargo, (map.get(c.cargo) ?? 0) + 1);
    }
    return [...map.entries()].sort((a, b) => b[1] - a[1]);
  }, [gastos]);

  const comissionadosFiltrados = useMemo(() => {
    const regs = gastos?.comissionados_ultimo_mes?.registros ?? [];
    const q = normalizeText(buscaCom);
    return regs.filter((c) => {
      if (cargoCom !== 'todos' && c.cargo !== cargoCom) return false;
      if (q && !normalizeText(c.nome).includes(q) && !normalizeText(c.cargo).includes(q)) return false;
      return true;
    });
  }, [gastos, buscaCom, cargoCom]);

  if (loading || !gastos || !totaisPeriodo) {
    return (
      <div className="max-w-7xl mx-auto px-4 lg:px-6 py-12">
        <div className="animate-pulse flex flex-col gap-4">
          <div className="h-10 w-72 bg-slate-100 rounded-2xl" />
          <div className="h-28 w-full bg-slate-100 rounded-3xl" />
          <div className="h-72 w-full bg-slate-100 rounded-3xl" />
        </div>
      </div>
    );
  }

  const comMes = gastos.comissionados_ultimo_mes;

  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-6 py-8 lg:py-12 flex flex-col gap-8">
      {/* Cabeçalho */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-slate-200/80">
        <div className="flex flex-col gap-1.5">
          <span className="font-label text-[11px] uppercase tracking-[0.12em] font-semibold text-slate-500">
            Portal da Transparência · Câmara Municipal de Campinas
          </span>
          <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg font-bold tracking-tight text-slate-950">
            Gastos dos Gabinetes e Salários
          </h1>
          <p className="font-body text-body-lg text-slate-600 max-w-2xl">
            Ranking oficial de quanto cada gabinete parlamentar custou em 2025 e 2026: folha de assessores, subsídio do
            vereador, combustível, material de escritório, viagens e honrarias. Toque em qualquer vereador para abrir a
            ficha completa mês a mês.
          </p>
        </div>

        <a
          href={gastos.fonte_oficial}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-slate-200 bg-white hover:border-slate-400 font-label text-label-sm text-slate-700 shrink-0 w-fit transition-colors"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          <span>Fonte oficial (Transparência)</span>
        </a>
      </div>

      {/* Seletor de período + KPIs */}
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1 bg-slate-100 p-1 rounded-full">
            {(
              [
                ['todos', '2025 + 2026'],
                ['2026', 'Apenas 2026'],
                ['2025', 'Apenas 2025'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setPeriodo(k)}
                className={`px-4 py-1.5 rounded-full font-label text-label-sm transition-colors ${
                  periodo === k ? 'bg-slate-900 text-white font-semibold shadow-xs' : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-2" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={aba === 'ranking'}
              onClick={() => setAba('ranking')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-full border font-label text-label-sm transition-colors ${
                aba === 'ranking'
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-slate-400'
              }`}
            >
              <Wallet className="w-4 h-4" />
              <span>Ranking de vereadores</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={aba === 'comissionados'}
              onClick={() => setAba('comissionados')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-full border font-label text-label-sm transition-colors ${
                aba === 'comissionados'
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-slate-400'
              }`}
            >
              <Users className="w-4 h-4" />
              <span>Folha de assessores ({comMes?.total_servidores ?? 0})</span>
            </button>
          </div>
        </div>

        {/* 4 KPI cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="bg-slate-950 text-white rounded-3xl p-5 flex flex-col gap-1">
            <span className="font-label text-[11px] uppercase tracking-wider text-emerald-300">
              Total geral ({periodo === 'todos' ? '2025–2026' : periodo})
            </span>
            <span className="font-headline text-[26px] font-bold tabular-nums">
              {formatCurrency(totaisPeriodo.total_geral)}
            </span>
            <span className="font-body text-[12px] text-slate-300">
              Gabinetes + subsídio bruto dos vereadores
            </span>
          </div>

          <div className="bg-blue-50/70 border border-blue-200/80 rounded-3xl p-5 flex flex-col gap-1">
            <span className="font-label text-[11px] uppercase tracking-wider text-blue-800">
              Assessores de gabinete
            </span>
            <span className="font-headline text-[24px] font-bold text-blue-950 tabular-nums">
              {formatCurrency(totaisPeriodo.funcionarios)}
            </span>
            <span className="font-body text-[12px] text-blue-900/75">
              Folha mensal de pessoal nos gabinetes
            </span>
          </div>

          <div className="bg-emerald-50/70 border border-emerald-200/80 rounded-3xl p-5 flex flex-col gap-1">
            <span className="font-label text-[11px] uppercase tracking-wider text-emerald-800">
              Subsídio dos vereadores
            </span>
            <span className="font-headline text-[24px] font-bold text-emerald-950 tabular-nums">
              {formatCurrency(totaisPeriodo.subsidio_bruto)}
            </span>
            <span className="font-body text-[12px] text-emerald-900/75">
              Bruto total · líquido {formatCurrency(totaisPeriodo.subsidio_liquido)}
            </span>
          </div>

          <div className="bg-amber-50/70 border border-amber-200/80 rounded-3xl p-5 flex flex-col gap-1">
            <span className="font-label text-[11px] uppercase tracking-wider text-amber-900">
              Combustível e operacional
            </span>
            <span className="font-headline text-[24px] font-bold text-amber-950 tabular-nums">
              {formatCurrency(
                totaisPeriodo.combustivel + totaisPeriodo.material + totaisPeriodo.viagens + totaisPeriodo.honrarias,
              )}
            </span>
            <span className="font-body text-[12px] text-amber-900/80">
              {formatNumber(Math.round(totaisPeriodo.combustivel_litros))} L comb. ·{' '}
              {formatNumber(totaisPeriodo.reprografia_qtd)} cópias
            </span>
          </div>
        </div>
      </div>

      {aba === 'ranking' ? (
        <section className="flex flex-col gap-5">
          {/* Nota de contexto factual */}
          <div className="bg-slate-50/90 border border-slate-200/80 rounded-2xl p-4 flex items-start gap-3">
            <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
            <p className="font-body text-body-sm text-slate-600 leading-relaxed">
              <strong className="text-slate-900">Como ler o ranking:</strong> a soma considera todas as despesas
              oficiais publicadas por vereador no Portal da Transparência (assessores de gabinete, subsídio bruto,
              combustível, material de escritório, viagens e honrarias). Vereadores que assumiram no meio do mandato ou
              ficaram licenciados têm menos meses computados — o número de meses aparece em cada linha.
            </p>
          </div>

          {/* Controles */}
          <div className="flex flex-col gap-3">
            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
              <div className="flex items-center bg-slate-100/90 border border-transparent rounded-full px-4 py-2 focus-within:bg-white focus-within:border-slate-300 flex-1 max-w-md transition-all">
                <Search className="w-4 h-4 text-slate-400 shrink-0" />
                <input
                  type="search"
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  placeholder="Encontrar vereador ou partido..."
                  className="w-full bg-transparent border-0 pl-2.5 font-body text-body-sm text-slate-900 placeholder:text-slate-500 focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-slate-50 border border-slate-200/80 font-body text-body-sm text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={mostrarInativos}
                    onChange={(e) => setMostrarInativos(e.target.checked)}
                    className="rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                  />
                  Incluir afastados/licenciados
                </label>

                <div className="inline-flex items-center gap-2 bg-white border border-slate-200 rounded-full px-4 py-2 shadow-xs">
                  <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as SortKey)}
                    aria-label="Ordenar ranking de gastos"
                    className="bg-transparent border-0 font-label text-label-sm text-slate-800 focus:outline-none pr-1"
                  >
                    <option value="total_desc">Maior gasto total</option>
                    <option value="total_asc">Menor gasto total</option>
                    <option value="gabinete_desc">Maior gasto de gabinete (sem salário)</option>
                    <option value="funcionarios_desc">Maior folha de assessores</option>
                    <option value="combustivel_desc">Maior gasto com combustível</option>
                    <option value="material_desc">Maior gasto com material de escritório</option>
                    <option value="reprografia_desc">Mais cópias / impressões</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Chips de partido */}
            <div className="flex gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible">
              <button
                type="button"
                onClick={() => setPartido('todos')}
                className={`shrink-0 px-3.5 py-1.5 rounded-full border font-label text-label-sm transition-colors ${
                  partido === 'todos'
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-400'
                }`}
              >
                Todos ({rankingFiltrado.length})
              </button>
              {partidos.map(([sigla, cnt]) => (
                <button
                  key={sigla}
                  type="button"
                  onClick={() => setPartido(sigla)}
                  className={`shrink-0 px-3.5 py-1.5 rounded-full border font-label text-label-sm transition-colors ${
                    partido === sigla
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-slate-400'
                  }`}
                >
                  {sigla} ({cnt})
                </button>
              ))}
            </div>
          </div>

          {/* Legenda das barras */}
          <div className="flex flex-wrap items-center gap-4 text-[12px] font-label text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#1D63DC]" />
              Assessores de gabinete
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#227C4D]" />
              Subsídio bruto do vereador
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#D95D0D]" />
              Combustível, material, viagens e honrarias
            </span>
          </div>

          {/* Lista do ranking */}
          <div className="bg-white border border-slate-200/90 rounded-3xl divide-y divide-slate-100 overflow-hidden shadow-[0_2px_12px_rgba(15,23,42,0.03)]">
            {rankingFiltrado.map((r, idx) => {
              const t = getTotaisPeriodo(r, periodo);
              const opTotal = t.combustivel + t.material + t.viagens + t.honrarias;
              const pctFunc = (t.funcionarios / maxValorBarra) * 100;
              const pctSub = (t.subsidio_bruto / maxValorBarra) * 100;
              const pctOp = (opTotal / maxValorBarra) * 100;

              return (
                <Link
                  key={r.id}
                  to={`/vereadores/${r.id}#gastos`}
                  className="p-4 sm:p-5 flex flex-col gap-3 hover:bg-slate-50/80 transition-colors group"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-8 h-8 rounded-full flex items-center justify-center font-mono text-[12px] font-bold shrink-0 ${
                          idx < 3 && sortBy === 'total_desc'
                            ? 'bg-slate-900 text-white'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {idx + 1}º
                      </span>
                      <Avatar src={r.foto} name={r.nome} size="md" />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-headline text-title-md font-bold text-slate-900 group-hover:text-blue-700 transition-colors">
                            {r.nome}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-slate-900 text-white font-label text-[10px] font-bold uppercase">
                            {r.partido}
                          </span>
                          {!r.ativo && <Badge variant="neutral">Afastado</Badge>}
                        </div>
                        <p className="font-body text-[12.5px] text-slate-500 mt-0.5">
                          {r.vagas_atual} vagas no gabinete · {r.meses_com_dados} meses com registro · Último subsídio:{' '}
                          <span className="font-mono text-slate-700">{formatCurrency(r.ultimo_salario_bruto)}</span>
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                      <div className="text-left sm:text-right">
                        <span className="font-headline text-[21px] font-bold text-slate-950 tabular-nums block leading-tight">
                          {formatCurrency(t.total_geral)}
                        </span>
                        <span className="font-mono text-[11px] text-slate-500">
                          Gabinete: {formatCurrency(t.total_gabinete)}
                        </span>
                      </div>
                      <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-blue-700 group-hover:translate-x-0.5 transition-all" />
                    </div>
                  </div>

                  {/* Barra proporcional */}
                  <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden flex gap-[2px]">
                    {t.funcionarios > 0 && (
                      <div
                        className="h-full bg-[#1D63DC] first:rounded-l-full"
                        style={{ width: `${Math.max(pctFunc, 1)}%` }}
                        title={`Assessores: ${formatCurrency(t.funcionarios)}`}
                      />
                    )}
                    {t.subsidio_bruto > 0 && (
                      <div
                        className="h-full bg-[#227C4D]"
                        style={{ width: `${Math.max(pctSub, 1)}%` }}
                        title={`Subsídio bruto: ${formatCurrency(t.subsidio_bruto)}`}
                      />
                    )}
                    {opTotal > 0 && (
                      <div
                        className="h-full bg-[#D95D0D] last:rounded-r-full"
                        style={{ width: `${Math.max(pctOp, 0.8)}%` }}
                        title={`Combustível e operacional: ${formatCurrency(opTotal)}`}
                      />
                    )}
                  </div>

                  {/* Mini-quebra por categoria */}
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11.5px] text-slate-600">
                    <span>
                      Assessores: <strong className="text-slate-900">{formatCurrency(t.funcionarios)}</strong>
                    </span>
                    <span>
                      Subsídio: <strong className="text-slate-900">{formatCurrency(t.subsidio_bruto)}</strong>
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Fuel className="w-3 h-3 text-amber-600" />
                      Combustível: <strong className="text-slate-900">{formatCurrency(t.combustivel)}</strong>
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Package className="w-3 h-3 text-slate-500" />
                      Material: <strong className="text-slate-900">{formatCurrency(t.material)}</strong>
                    </span>
                    {t.reprografia_qtd > 0 && (
                      <span className="inline-flex items-center gap-1">
                        <Printer className="w-3 h-3 text-slate-400" />
                        {formatNumber(t.reprografia_qtd)} cópias
                      </span>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      ) : (
        <section className="flex flex-col gap-5">
          {/* Tabela oficial de referência dos cargos de gabinete */}
          {gastos.referencia_cargos.length > 0 && (
            <div className="bg-slate-50/90 border border-slate-200/80 rounded-3xl p-5 sm:p-6 flex flex-col gap-3">
              <h2 className="font-headline text-title-lg font-bold text-slate-950">
                Tabela oficial de cargos e salários-base nos gabinetes
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {gastos.referencia_cargos.map((c) => (
                  <div
                    key={c.cargo}
                    className="bg-white border border-slate-200/80 rounded-2xl p-4 flex flex-col gap-1"
                  >
                    <span className="font-label text-label-sm font-bold text-slate-900">{c.cargo}</span>
                    <span className="font-headline text-[20px] font-bold text-blue-700 tabular-nums">
                      {formatCurrency(c.referencia)}
                    </span>
                    <span className="font-mono text-[11px] text-slate-500">
                      {c.vagas_existentes} vagas na Câmara · ref. {formatDate(c.data_referencia)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Aviso de transparência sobre lotação genérica */}
          <div className="bg-amber-50/75 border border-amber-200/80 rounded-2xl p-4 flex items-start gap-3">
            <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <p className="font-body text-body-sm text-slate-700 leading-relaxed">
              <strong className="text-slate-900">Sobre a folha nominal de assessores:</strong> no Portal da
              Transparência da Câmara, os servidores comissionados de gabinete são publicados com lotação genérica{' '}
              <code className="font-mono text-[12px] bg-white px-1.5 py-0.5 rounded border border-amber-200">
                GABINETE VEREADOR
              </code>{' '}
              (sem indicar o nome do vereador em que cada assessor trabalha). Os valores consolidados por vereador e por
              cargo estão disponíveis no ranking acima e na ficha de cada vereador.
            </p>
          </div>

          {comMes && (
            <>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="font-headline text-headline-md font-bold text-slate-950">
                    Comissionados em gabinetes — {MESES_NOMES[comMes.mes] ?? `Mês ${comMes.mes}`}/{comMes.ano}
                  </h2>
                  <p className="font-body text-body-sm text-slate-600">
                    {comMes.total_servidores} servidores · Bruto total{' '}
                    <strong className="text-slate-900">{formatCurrency(comMes.total_bruto)}</strong> · Líquido{' '}
                    <strong className="text-slate-900">{formatCurrency(comMes.total_liquido)}</strong>
                  </p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <div className="flex items-center bg-slate-100/90 border border-transparent rounded-full px-4 py-2 focus-within:bg-white focus-within:border-slate-300 flex-1 max-w-md transition-all">
                  <Search className="w-4 h-4 text-slate-400 shrink-0" />
                  <input
                    type="search"
                    value={buscaCom}
                    onChange={(e) => {
                      setBuscaCom(e.target.value);
                      setComLimit(40);
                    }}
                    placeholder="Buscar assessor por nome ou cargo..."
                    className="w-full bg-transparent border-0 pl-2.5 font-body text-body-sm text-slate-900 placeholder:text-slate-500 focus:outline-none"
                  />
                </div>

                <select
                  value={cargoCom}
                  onChange={(e) => {
                    setCargoCom(e.target.value);
                    setComLimit(40);
                  }}
                  aria-label="Filtrar por cargo"
                  className="rounded-full border border-slate-200 bg-white px-4 py-2 font-body text-body-sm text-slate-800"
                >
                  <option value="todos">Todos os cargos ({comMes.total_servidores})</option>
                  {cargosComissionados.map(([cargo, cnt]) => (
                    <option key={cargo} value={cargo}>
                      {cargo} ({cnt})
                    </option>
                  ))}
                </select>
              </div>

              <div className="bg-white border border-slate-200/90 rounded-3xl overflow-hidden shadow-[0_2px_12px_rgba(15,23,42,0.03)]">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/80 font-label text-[11px] uppercase tracking-wider text-slate-500">
                        <th className="py-3 px-4">Nome</th>
                        <th className="py-3 px-4">Cargo</th>
                        <th className="py-3 px-4 text-right">Bruto</th>
                        <th className="py-3 px-4 text-right">Auxílios</th>
                        <th className="py-3 px-4 text-right">Descontos</th>
                        <th className="py-3 px-4 text-right">Líquido</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-body text-body-sm">
                      {comissionadosFiltrados.slice(0, comLimit).map((c, i) => (
                        <tr key={`${c.nome}-${i}`} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4 font-medium text-slate-900">{c.nome}</td>
                          <td className="py-3 px-4 text-slate-600">{c.cargo}</td>
                          <td className="py-3 px-4 text-right font-mono text-slate-900 tabular-nums">
                            {formatCurrency(c.bruto)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono text-slate-600 tabular-nums">
                            {formatCurrency(c.auxilios)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono text-rose-700 tabular-nums">
                            -{formatCurrency(c.descontos)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-bold text-emerald-800 tabular-nums">
                            {formatCurrency(c.liquido)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {comissionadosFiltrados.length > comLimit && (
                <button
                  type="button"
                  onClick={() => setComLimit((n) => n + 60)}
                  className="self-center px-6 py-2.5 rounded-full border border-slate-200 bg-white hover:border-slate-400 font-label text-label-md text-slate-800 transition-colors"
                >
                  Carregar mais ({comissionadosFiltrados.length - comLimit} restantes)
                </button>
              )}
            </>
          )}
        </section>
      )}
    </div>
  );
}
