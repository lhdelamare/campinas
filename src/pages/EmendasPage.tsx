import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileText,
  Handshake,
  Landmark,
  Search,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { loadEmendas } from '../lib/dataLoader';
import { formatCurrency, formatCurrencyCompact, formatDate, formatNumber, normalizeText } from '../lib/format';
import type { EmendasData } from '../types/dados';
import { Avatar } from '../components/Avatar';
import { Badge } from '../components/Badge';

type MainTab = 'federal' | 'pix' | 'parcerias' | 'local_estadual';
type PeriodoFederal = '2025_2026' | '2026' | '2025' | '2024' | 'todos';
type PeriodoPix = '2025_2026' | '2026' | '2025' | 'todos';
type StatusPix = 'todos' | 'ativas' | 'impedidas';

const MESES_CURTOS = ['', 'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

function matchesPeriodoFederal(ano: number, p: PeriodoFederal): boolean {
  if (p === 'todos') return true;
  if (p === '2025_2026') return ano === 2025 || ano === 2026;
  return ano === Number(p);
}

function matchesPeriodoPix(ano: number, p: PeriodoPix): boolean {
  if (p === 'todos') return true;
  if (p === '2025_2026') return ano === 2025 || ano === 2026;
  return ano === Number(p);
}

export function EmendasPage() {
  const [data, setData] = useState<EmendasData | null>(null);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  const [tab, setTab] = useState<MainTab>('federal');

  // Filtros da aba Federal (CGU)
  const [periodoFed, setPeriodoFed] = useState<PeriodoFederal>('2025_2026');
  const [buscaFed, setBuscaFed] = useState('');
  const [areaFed, setAreaFed] = useState('todas');
  const [autorFed, setAutorFed] = useState('todos');
  const [favFed, setFavFed] = useState('todos');
  const [verTodosAutores, setVerTodosAutores] = useState(false);
  const [verTodosFavs, setVerTodosFavs] = useState(false);
  const [repLimit, setRepLimit] = useState(25);
  const [scrollToListaTick, setScrollToListaTick] = useState(0);
  const repassesRef = useRef<HTMLDivElement | null>(null);
  const rankingsRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (scrollToListaTick === 0) return;
    const timer = window.setTimeout(() => {
      const el = repassesRef.current;
      if (!el) return;
      const top = el.getBoundingClientRect().top + window.scrollY - 92;
      window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    }, 60);
    return () => window.clearTimeout(timer);
  }, [scrollToListaTick]);

  // Filtros da aba Emendas Pix (Transferegov + CGU)
  const [periodoPix, setPeriodoPix] = useState<PeriodoPix>('2025_2026');
  const [statusPix, setStatusPix] = useState<StatusPix>('todos');
  const [buscaPix, setBuscaPix] = useState('');

  // Filtros da aba Parcerias & Convênios
  const [subParc, setSubParc] = useState<'parcerias' | 'convenios'>('parcerias');
  const [buscaParc, setBuscaParc] = useState('');
  const [parcLimit, setParcLimit] = useState(25);

  // Filtros da aba Municipal & Estadual
  const [buscaMun, setBuscaMun] = useState('');
  const [vereadorMun, setVereadorMun] = useState<number | 'todos'>('todos');
  const [verTodosVerMun, setVerTodosVerMun] = useState(false);
  const [munLimit, setMunLimit] = useState(20);

  useEffect(() => {
    window.scrollTo(0, 0);
    setLoading(true);
    loadEmendas()
      .then((d) => {
        setData(d);
        setErro(null);
      })
      .catch((e) => setErro(e instanceof Error ? e.message : 'Erro ao carregar emendas'))
      .finally(() => setLoading(false));
  }, []);

  // Base federal filtrada por período (para rankings de autores, favorecidos e áreas)
  const repassesPeriodo = useMemo(() => {
    if (!data) return [];
    return data.federal.repasses.filter((r) => matchesPeriodoFederal(r.ano, periodoFed));
  }, [data, periodoFed]);

  const emendasComPlano = useMemo(() => {
    const s = new Set<string>();
    if (!data) return s;
    for (const p of data.federal.pix_planos) {
      const c = (p.codigo_emenda || '').split('-')[0].trim();
      if (c && ((p.metas?.length ?? 0) > 0 || (p.relatorios_gestao?.length ?? 0) > 0 || p.objeto)) s.add(c);
    }
    for (const pc of data.federal.parcerias) {
      if (pc.codigo_emenda) s.add(pc.codigo_emenda.trim());
    }
    for (const cv of data.federal.convenios) {
      if (cv.codigo_emenda) s.add(cv.codigo_emenda.trim());
    }
    return s;
  }, [data]);

  const rankingAutoresFed = useMemo(() => {
    const map = new Map<string, { autor: string; total: number; qtd: number }>();
    for (const r of repassesPeriodo) {
      if (!r.autor || r.autor === 'Sem informação') continue;
      const cur = map.get(r.autor) ?? { autor: r.autor, total: 0, qtd: 0 };
      cur.total += r.valor_recebido;
      cur.qtd += 1;
      map.set(r.autor, cur);
    }
    return [...map.values()].sort((a, b) => b.total - a.total);
  }, [repassesPeriodo]);

  const rankingFavFed = useMemo(() => {
    const map = new Map<string, { favorecido: string; total: number; qtd: number }>();
    for (const r of repassesPeriodo) {
      if (!r.favorecido) continue;
      const cur = map.get(r.favorecido) ?? { favorecido: r.favorecido, total: 0, qtd: 0 };
      cur.total += r.valor_recebido;
      cur.qtd += 1;
      map.set(r.favorecido, cur);
    }
    return [...map.values()].sort((a, b) => b.total - a.total);
  }, [repassesPeriodo]);

  const areasFedList = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of repassesPeriodo) {
      const f = r.funcao || 'Não informada';
      map.set(f, (map.get(f) ?? 0) + r.valor_recebido);
    }
    return [...map.entries()].sort((a, b) => b[1] - a[1]);
  }, [repassesPeriodo]);

  const repassesFiltrados = useMemo(() => {
    const q = normalizeText(buscaFed);
    return repassesPeriodo.filter((r) => {
      if (areaFed !== 'todas' && (r.funcao || 'Não informada') !== areaFed) return false;
      if (autorFed !== 'todos' && r.autor !== autorFed) return false;
      if (favFed !== 'todos' && r.favorecido !== favFed) return false;
      if (q) {
        const hay = normalizeText(`${r.autor} ${r.favorecido} ${r.funcao} ${r.subfuncao} ${r.acao} ${r.codigo_emenda} ${r.tipo}`);
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [repassesPeriodo, areaFed, autorFed, favFed, buscaFed]);

  const totalPeriodoFed = useMemo(
    () => repassesPeriodo.reduce((acc, r) => acc + r.valor_recebido, 0),
    [repassesPeriodo],
  );
  const totalFiltradoFed = useMemo(
    () => repassesFiltrados.reduce((acc, r) => acc + r.valor_recebido, 0),
    [repassesFiltrados],
  );

  // Emendas Pix filtradas
  const pixFiltrados = useMemo(() => {
    if (!data) return [];
    const q = normalizeText(buscaPix);
    return data.federal.pix_planos.filter((p) => {
      if (!matchesPeriodoPix(p.ano, periodoPix)) return false;
      const isImp = p.situacao.toUpperCase().includes('IMPED');
      if (statusPix === 'impedidas' && !isImp) return false;
      if (statusPix === 'ativas' && isImp) return false;
      if (q) {
        const hay = normalizeText(`${p.autor} ${p.objeto} ${p.areas} ${p.codigo_emenda} ${p.codigo_plano_acao} ${p.motivo_impedimento}`);
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data, periodoPix, statusPix, buscaPix]);

  // Parcerias e Convênios filtrados
  const parceriasFiltradas = useMemo(() => {
    if (!data) return [];
    const q = normalizeText(buscaParc);
    return data.federal.parcerias.filter((p) => {
      if (!q) return true;
      const hay = normalizeText(`${p.autor} ${p.beneficiario} ${p.objeto} ${p.ente_repassador} ${p.codigo_emenda} ${p.funcao}`);
      return hay.includes(q);
    });
  }, [data, buscaParc]);

  const conveniosFiltrados = useMemo(() => {
    if (!data) return [];
    const q = normalizeText(buscaParc);
    return data.federal.convenios.filter((c) => {
      if (!q) return true;
      const hay = normalizeText(`${c.autor} ${c.convenente} ${c.objeto} ${c.funcao} ${c.codigo_emenda} ${c.numero_convenio}`);
      return hay.includes(q);
    });
  }, [data, buscaParc]);

  // Emendas Impositivas Municipais filtradas
  const munItensFiltrados = useMemo(() => {
    if (!data) return [];
    const q = normalizeText(buscaMun);
    return data.municipal.itens.filter((item) => {
      if (vereadorMun !== 'todos' && item.parl_id !== vereadorMun) return false;
      if (q) {
        const hay = normalizeText(`${item.titulo} ${item.ementa} ${item.autor_nome}`);
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data, vereadorMun, buscaMun]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 lg:px-6 py-12">
        <div className="animate-pulse flex flex-col gap-5">
          <div className="h-10 w-80 bg-slate-100 rounded-2xl" />
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-28 bg-slate-100 rounded-3xl" />
            ))}
          </div>
          <div className="h-96 bg-slate-100 rounded-3xl" />
        </div>
      </div>
    );
  }

  if (erro || !data) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center flex flex-col items-center gap-3">
        <h1 className="font-headline text-headline-md font-bold text-slate-900">Dados de emendas indisponíveis</h1>
        <p className="font-body text-body-md text-slate-600">{erro ?? 'Execute a coleta de emendas para gerar os dados.'}</p>
      </div>
    );
  }

  const fedTot = data.federal.totais;
  const anosGrafico = [...data.federal.por_ano].filter((a) => a.ano >= 2016).reverse();
  const maxAnoVal = Math.max(...anosGrafico.map((a) => a.total_recebido), 1);

  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-6 py-8 lg:py-12 flex flex-col gap-8">
      {/* Cabeçalho */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-slate-200/80">
        <div className="flex flex-col gap-1.5">
          <span className="font-label text-[11px] uppercase tracking-[0.12em] font-semibold text-blue-700">
            Recursos públicos destinados à cidade
          </span>
          <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg font-bold tracking-tight text-slate-950">
            Emendas Parlamentares em Campinas
          </h1>
          <p className="font-body text-body-lg text-slate-600 max-w-3xl">
            Veja quem enviou recursos federais para Campinas (Prefeitura, Fundo de Saúde, UNICAMP, hospitais e entidades),
            onde cada <strong className="text-slate-900">Emenda Pix</strong> está sendo aplicada, além das emendas
            impositivas municipais dos vereadores e convênios estaduais.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <a
            href={data.fontes.cgu_portal_transparencia}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-slate-200 bg-white hover:border-slate-400 font-label text-label-sm text-slate-700 transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Transparência Federal</span>
          </a>
          <a
            href={data.fontes.prefeitura_emendas_impositivas}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-slate-200 bg-white hover:border-slate-400 font-label text-label-sm text-slate-700 transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Portal Emendas Campinas</span>
          </a>
        </div>
      </div>

      {/* 4 KPI cards principais */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-950 text-white rounded-3xl p-5 flex flex-col justify-between gap-1.5">
          <span className="font-label text-[11px] uppercase tracking-wider text-emerald-300 font-semibold">
            Federais recebidas (2025–2026)
          </span>
          <span className="font-headline text-[26px] font-bold tabular-nums leading-tight">
            {formatCurrencyCompact(fedTot.total_recebido_2025_2026)}
          </span>
          <span className="font-body text-[12px] text-slate-300">
            {formatNumber(fedTot.qtd_repasses_2025_2026)} repasses · {fedTot.qtd_autores_2025_2026} autores ·{' '}
            {fedTot.qtd_favorecidos_2025_2026} beneficiários
          </span>
        </div>

        <div className="bg-blue-50/75 border border-blue-200/80 rounded-3xl p-5 flex flex-col justify-between gap-1.5">
          <span className="font-label text-[11px] uppercase tracking-wider text-blue-800 font-semibold">
            Histórico federal (2014–2026)
          </span>
          <span className="font-headline text-[26px] font-bold text-blue-950 tabular-nums leading-tight">
            {formatCurrencyCompact(fedTot.total_recebido_geral)}
          </span>
          <span className="font-body text-[12px] text-blue-900/75">
            {formatNumber(fedTot.qtd_repasses_geral)} repasses pagos em Campinas/SP (CGU)
          </span>
        </div>

        <div className="bg-emerald-50/75 border border-emerald-200/80 rounded-3xl p-5 flex flex-col justify-between gap-1.5">
          <span className="font-label text-[11px] uppercase tracking-wider text-emerald-800 font-semibold">
            Emendas Pix (2025–2026)
          </span>
          <span className="font-headline text-[26px] font-bold text-emerald-950 tabular-nums leading-tight">
            {formatCurrencyCompact(fedTot.pix_total_indicado_2025_2026)}
          </span>
          <span className="font-body text-[12px] text-emerald-900/75">
            {fedTot.pix_qtd_2025_2026} planos · Empenhado: {formatCurrencyCompact(fedTot.pix_total_empenhado_2025_2026)}
            {fedTot.pix_impedidas_2025_2026 > 0 ? ` · ${fedTot.pix_impedidas_2025_2026} impedidas` : ''}
          </span>
        </div>

        <div className="bg-amber-50/75 border border-amber-200/80 rounded-3xl p-5 flex flex-col justify-between gap-1.5">
          <span className="font-label text-[11px] uppercase tracking-wider text-amber-900 font-semibold">
            Impositivas municipais (SAPL)
          </span>
          <span className="font-headline text-[26px] font-bold text-amber-950 tabular-nums leading-tight">
            {formatNumber(data.municipal.total_emendas)} emendas
          </span>
          <span className="font-body text-[12px] text-amber-900/80">
            {data.municipal.por_vereador.length} vereadores · + {fedTot.parcerias_qtd} parcerias federais (
            {formatCurrencyCompact(fedTot.parcerias_total)})
          </span>
        </div>
      </div>

      {/* Abas principais */}
      <div className="flex gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible" role="tablist">
        {(
          [
            ['federal', `Emendas federais recebidas (${formatNumber(fedTot.qtd_repasses_geral)})`],
            ['pix', `Emendas Pix e planos de trabalho (${data.federal.pix_planos.length})`],
            ['parcerias', `Parcerias e convênios (${fedTot.parcerias_qtd + data.federal.convenios.length})`],
            ['local_estadual', `Municipais (${data.municipal.total_emendas}) & Estaduais SP`],
          ] as [MainTab, string][]
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={tab === k}
            onClick={() => setTab(k)}
            className={`shrink-0 px-4 py-2.5 rounded-full border font-label text-label-sm font-semibold transition-colors ${
              tab === k
                ? 'border-slate-900 bg-slate-900 text-white shadow-xs'
                : 'border-slate-200 bg-white text-slate-700 hover:border-slate-400 hover:text-slate-950'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* ===================================================================== */}
      {/* ABA 1: EMENDAS FEDERAIS RECEBIDAS (CGU POR FAVORECIDO)                */}
      {/* ===================================================================== */}
      {tab === 'federal' && (
        <div className="flex flex-col gap-6">
          {/* Seletor de período + gráfico anual */}
          <div className="bg-white border border-slate-200/90 rounded-3xl p-5 flex flex-col gap-5 shadow-[0_2px_12px_rgba(15,23,42,0.03)]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-headline text-title-lg font-bold text-slate-950">
                  Evolução anual dos repasses federais para Campinas
                </h2>
                <p className="font-body text-body-sm text-slate-600">
                  Valores efetivamente recebidos por órgãos públicos, universidades, hospitais e entidades sediadas em
                  Campinas/SP.
                </p>
              </div>
              <div className="inline-flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-full w-fit">
                {(
                  [
                    ['2025_2026', '2025–2026'],
                    ['2026', '2026'],
                    ['2025', '2025'],
                    ['2024', '2024'],
                    ['todos', '2014–2026'],
                  ] as [PeriodoFederal, string][]
                ).map(([k, label]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => {
                      setPeriodoFed(k);
                      setAutorFed('todos');
                      setFavFed('todos');
                      setAreaFed('todas');
                      setRepLimit(25);
                    }}
                    className={`px-3 py-1.5 rounded-full font-mono text-[12px] transition-colors ${
                      periodoFed === k
                        ? 'bg-slate-900 text-white font-bold shadow-xs'
                        : 'text-slate-600 hover:text-slate-950'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto pb-1">
              <div className="min-w-[540px] flex items-end gap-2 h-36 pt-4">
                {anosGrafico.map((a) => {
                  const pct = (a.total_recebido / maxAnoVal) * 100;
                  const active = matchesPeriodoFederal(a.ano, periodoFed) && periodoFed !== 'todos';
                  return (
                    <div
                      key={a.ano}
                      className="flex-1 flex flex-col items-center gap-1"
                      title={`${a.ano}: ${formatCurrency(a.total_recebido)} (${a.qtd_repasses} repasses, ${a.qtd_autores} autores)`}
                    >
                      <span className="font-mono text-[10px] text-slate-500 tabular-nums">
                        {(a.total_recebido / 1e6).toFixed(1).replace('.', ',')}M
                      </span>
                      <div className="w-full h-24 bg-slate-100 rounded-xl flex items-end overflow-hidden p-0.5">
                        <div
                          className={`w-full rounded-lg transition-colors ${
                            active ? 'bg-[#1D63DC]' : 'bg-slate-400/70'
                          }`}
                          style={{ height: `${Math.max(pct, 8)}%` }}
                        />
                      </div>
                      <span
                        className={`font-mono text-[11px] ${
                          active ? 'font-bold text-blue-700' : 'text-slate-500'
                        }`}
                      >
                        {a.ano}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 2 Rankings lado a lado: Quem mais enviou × Quem mais recebeu */}
          <div ref={rankingsRef} id="emendas-rankings" className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start scroll-mt-24">
            {/* Ranking de Autores */}
            <article className="bg-white border border-slate-200/90 rounded-3xl p-5 flex flex-col gap-4 shadow-[0_2px_12px_rgba(15,23,42,0.03)]">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-headline text-title-lg font-bold text-slate-950 flex items-center gap-2">
                    <Landmark className="w-4 h-4 text-blue-600" />
                    <span>Quem mais enviou para Campinas</span>
                  </h3>
                  <p className="font-body text-[12.5px] text-slate-500">
                    Deputados federais, senadores, bancadas e comissões · clique para filtrar os repasses abaixo.
                  </p>
                </div>
                <span className="font-mono text-[11.5px] font-bold text-slate-500 shrink-0">
                  {rankingAutoresFed.length} autores
                </span>
              </div>

              <div className="flex flex-col gap-2">
                {(verTodosAutores ? rankingAutoresFed : rankingAutoresFed.slice(0, 8)).map((item, idx) => {
                  const pct = rankingAutoresFed[0]?.total ? (item.total / rankingAutoresFed[0].total) * 100 : 0;
                  const active = autorFed === item.autor;
                  return (
                    <button
                      key={item.autor}
                      type="button"
                      onClick={() => {
                        if (active) {
                          setAutorFed('todos');
                        } else {
                          setAutorFed(item.autor);
                          setFavFed('todos');
                          setRepLimit(25);
                          setScrollToListaTick((t) => t + 1);
                        }
                      }}
                      className={`w-full text-left p-2.5 rounded-2xl border transition-colors ${
                        active
                          ? 'bg-blue-50 border-blue-400'
                          : 'bg-slate-50/70 border-slate-100 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[13px]">
                        <span className="font-semibold text-slate-900 truncate">
                          <span className="font-mono text-[11px] text-slate-400 mr-1.5">#{idx + 1}</span>
                          {item.autor}
                        </span>
                        <span className="font-mono font-bold text-blue-800 whitespace-nowrap tabular-nums">
                          {formatCurrency(item.total)}
                        </span>
                      </div>
                      <div className="mt-1.5 flex items-center gap-2">
                        <div className="flex-1 h-1.5 rounded-full bg-slate-200/80 overflow-hidden">
                          <div className="h-full rounded-full bg-[#1D63DC]" style={{ width: `${Math.max(pct, 3)}%` }} />
                        </div>
                        <span className="font-mono text-[10.5px] text-slate-500 whitespace-nowrap">
                          {item.qtd} {item.qtd === 1 ? 'repasse' : 'repasses'}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {rankingAutoresFed.length > 8 && (
                <button
                  type="button"
                  onClick={() => setVerTodosAutores((v) => !v)}
                  className="self-start inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-blue-50 hover:bg-blue-100/80 font-label text-[12.5px] font-semibold text-blue-700 transition-colors"
                >
                  <span>
                    {verTodosAutores ? 'Mostrar top 8' : `Ver todos (${rankingAutoresFed.length} autores)`}
                  </span>
                  {verTodosAutores ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </button>
              )}
            </article>

            {/* Ranking de Favorecidos em Campinas */}
            <article className="bg-white border border-slate-200/90 rounded-3xl p-5 flex flex-col gap-4 shadow-[0_2px_12px_rgba(15,23,42,0.03)]">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-headline text-title-lg font-bold text-slate-950 flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-emerald-600" />
                    <span>Quem mais recebeu em Campinas</span>
                  </h3>
                  <p className="font-body text-[12.5px] text-slate-500">
                    Prefeitura, fundos municipais, universidades, centros de pesquisa, hospitais e entidades.
                  </p>
                </div>
                <span className="font-mono text-[11.5px] font-bold text-slate-500 shrink-0">
                  {rankingFavFed.length} beneficiários
                </span>
              </div>

              <div className="flex flex-col gap-2">
                {(verTodosFavs ? rankingFavFed : rankingFavFed.slice(0, 8)).map((item, idx) => {
                  const pct = rankingFavFed[0]?.total ? (item.total / rankingFavFed[0].total) * 100 : 0;
                  const active = favFed === item.favorecido;
                  return (
                    <button
                      key={item.favorecido}
                      type="button"
                      onClick={() => {
                        if (active) {
                          setFavFed('todos');
                        } else {
                          setFavFed(item.favorecido);
                          setAutorFed('todos');
                          setRepLimit(25);
                          setScrollToListaTick((t) => t + 1);
                        }
                      }}
                      className={`w-full text-left p-2.5 rounded-2xl border transition-colors ${
                        active
                          ? 'bg-emerald-50 border-emerald-400'
                          : 'bg-slate-50/70 border-slate-100 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[13px]">
                        <span className="font-semibold text-slate-900 truncate">
                          <span className="font-mono text-[11px] text-slate-400 mr-1.5">#{idx + 1}</span>
                          {item.favorecido}
                        </span>
                        <span className="font-mono font-bold text-emerald-800 whitespace-nowrap tabular-nums">
                          {formatCurrency(item.total)}
                        </span>
                      </div>
                      <div className="mt-1.5 flex items-center gap-2">
                        <div className="flex-1 h-1.5 rounded-full bg-slate-200/80 overflow-hidden">
                          <div className="h-full rounded-full bg-emerald-600" style={{ width: `${Math.max(pct, 3)}%` }} />
                        </div>
                        <span className="font-mono text-[10.5px] text-slate-500 whitespace-nowrap">
                          {item.qtd} {item.qtd === 1 ? 'repasse' : 'repasses'}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {rankingFavFed.length > 8 && (
                <button
                  type="button"
                  onClick={() => setVerTodosFavs((v) => !v)}
                  className="self-start inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-emerald-50 hover:bg-emerald-100/80 font-label text-[12.5px] font-semibold text-emerald-800 transition-colors"
                >
                  <span>
                    {verTodosFavs ? 'Mostrar top 8' : `Ver todos (${rankingFavFed.length} beneficiários)`}
                  </span>
                  {verTodosFavs ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </button>
              )}
            </article>
          </div>

          {/* Áreas / Funções (pílulas clicáveis) */}
          {areasFedList.length > 0 && (
            <div className="flex flex-col gap-2">
              <span className="font-label text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Filtrar por área de aplicação ({formatCurrency(totalPeriodoFed)} no período)
              </span>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setAreaFed('todas');
                    setRepLimit(25);
                  }}
                  className={`px-3.5 py-1.5 rounded-full border font-label text-[12px] transition-colors ${
                    areaFed === 'todas'
                      ? 'bg-slate-900 text-white border-slate-900 font-semibold'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'
                  }`}
                >
                  Todas as áreas
                </button>
                {areasFedList.slice(0, 12).map(([area, val]) => (
                  <button
                    key={area}
                    type="button"
                    onClick={() => {
                      setAreaFed(areaFed === area ? 'todas' : area);
                      setRepLimit(25);
                    }}
                    className={`px-3.5 py-1.5 rounded-full border font-label text-[12px] transition-colors ${
                      areaFed === area
                        ? 'bg-blue-700 text-white border-blue-700 font-semibold'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-blue-400'
                    }`}
                  >
                    {area} · <span className="font-mono text-[11px] opacity-85">{formatCurrencyCompact(val)}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Barra de busca + filtros ativos + tabela detalhada de repasses */}
          <div
            ref={repassesRef}
            id="emendas-repasses-lista"
            className={`bg-white rounded-3xl p-5 flex flex-col gap-4 shadow-[0_2px_12px_rgba(15,23,42,0.03)] scroll-mt-24 border transition-colors ${
              autorFed !== 'todos' || favFed !== 'todos'
                ? 'border-blue-300 ring-2 ring-blue-100/70'
                : 'border-slate-200/90'
            }`}
          >
            {(autorFed !== 'todos' || favFed !== 'todos') && (
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <div className="flex flex-col">
                  <span className="font-label text-[10.5px] font-bold uppercase tracking-wider text-blue-700">
                    {autorFed !== 'todos' ? 'Repasses enviados por' : 'Repasses recebidos por'}
                  </span>
                  <h3 className="font-headline text-[19px] font-bold text-slate-950">
                    {autorFed !== 'todos' ? autorFed : favFed}
                  </h3>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const el = rankingsRef.current;
                      if (!el) return;
                      const top = el.getBoundingClientRect().top + window.scrollY - 92;
                      window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200 font-label text-[12px] font-semibold text-slate-700 transition-colors"
                  >
                    <ChevronUp className="w-3.5 h-3.5" />
                    <span>Voltar aos rankings</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAutorFed('todos');
                      setFavFed('todos');
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-blue-50 hover:bg-blue-100 font-label text-[12px] font-semibold text-blue-700 transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Limpar seleção</span>
                  </button>
                </div>
              </div>
            )}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center bg-slate-100/90 border border-transparent rounded-full px-4 py-2 focus-within:bg-white focus-within:border-slate-300 flex-1 max-w-lg transition-all">
                <Search className="w-4 h-4 text-slate-400 shrink-0" />
                <input
                  type="search"
                  value={buscaFed}
                  onChange={(e) => {
                    setBuscaFed(e.target.value);
                    setRepLimit(25);
                  }}
                  placeholder="Buscar por deputado, senador, instituição, ação ou código da emenda..."
                  className="w-full bg-transparent border-0 pl-2.5 font-body text-body-sm text-slate-900 placeholder:text-slate-500 focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2 font-mono text-[12px] text-slate-600">
                <span>
                  <strong className="text-slate-950">{formatNumber(repassesFiltrados.length)}</strong> repasses ·{' '}
                  <strong className="text-emerald-800">{formatCurrency(totalFiltradoFed)}</strong>
                </span>
                {(autorFed !== 'todos' || favFed !== 'todos' || areaFed !== 'todas' || buscaFed) && (
                  <button
                    type="button"
                    onClick={() => {
                      setAutorFed('todos');
                      setFavFed('todos');
                      setAreaFed('todas');
                      setBuscaFed('');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 hover:bg-slate-200 font-label text-[11.5px] font-semibold text-slate-700"
                  >
                    <X className="w-3 h-3" />
                    Limpar filtros
                  </button>
                )}
              </div>
            </div>

            {(autorFed !== 'todos' || favFed !== 'todos' || areaFed !== 'todas') && (
              <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
                {autorFed !== 'todos' && (
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-800 font-semibold">
                    Autor: {autorFed}
                    <button type="button" onClick={() => setAutorFed('todos')}>
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                )}
                {favFed !== 'todos' && (
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold">
                    Recebedor: {favFed}
                    <button type="button" onClick={() => setFavFed('todos')}>
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                )}
                {areaFed !== 'todas' && (
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-slate-100 border border-slate-300 text-slate-800 font-semibold">
                    Área: {areaFed}
                    <button type="button" onClick={() => setAreaFed('todas')}>
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                )}
              </div>
            )}

            <div className="overflow-x-auto border border-slate-200/80 rounded-2xl">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 font-label text-[10.5px] uppercase tracking-wider text-slate-500">
                    <th className="py-2.5 px-3">Mês/Ano</th>
                    <th className="py-2.5 px-3">Autor da emenda</th>
                    <th className="py-2.5 px-3">Quem recebeu em Campinas</th>
                    <th className="py-2.5 px-3">Área / Ação</th>
                    <th className="py-2.5 px-3 text-right">Valor recebido</th>
                    <th className="py-2.5 px-3 text-right"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-[12.5px]">
                  {repassesFiltrados.slice(0, repLimit).map((r, i) => {
                    const hasCode = Boolean(r.codigo_emenda && r.codigo_emenda !== 'Sem informação');
                    const detalheUrl = hasCode ? `/emendas/${encodeURIComponent(r.codigo_emenda)}` : null;
                    return (
                      <tr key={`${r.codigo_emenda}-${r.ano}-${r.mes}-${i}`} className="hover:bg-slate-50/70 align-top">
                        <td className="py-2.5 px-3 font-mono text-[11.5px] text-slate-600 whitespace-nowrap">
                          {MESES_CURTOS[r.mes] ?? r.mes}/{r.ano}
                          {detalheUrl && (
                            <Link
                              to={detalheUrl}
                              className="block text-[10.5px] text-blue-700 hover:underline font-semibold"
                            >
                              #{r.codigo_emenda}
                            </Link>
                          )}
                        </td>
                        <td className="py-2.5 px-3">
                          {detalheUrl ? (
                            <Link
                              to={detalheUrl}
                              className="font-semibold text-slate-900 hover:text-blue-700 hover:underline block"
                            >
                              {r.autor}
                            </Link>
                          ) : (
                            <span className="font-semibold text-slate-900 block">{r.autor}</span>
                          )}
                          <span className="text-[11px] text-slate-500">
                            {r.tipo.replace('Emenda Individual - ', '')}
                          </span>
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="font-medium text-slate-800 block">{r.favorecido}</span>
                          {r.natureza_juridica && (
                            <span className="text-[11px] text-slate-400">{r.natureza_juridica}</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 max-w-xs">
                          <span className="font-semibold text-blue-800 text-[11.5px] block">{r.funcao}</span>
                          {r.acao && <span className="text-[11px] text-slate-500 line-clamp-2">{r.acao}</span>}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-800 whitespace-nowrap tabular-nums">
                          {formatCurrency(r.valor_recebido)}
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          {detalheUrl ? (
                            <Link
                              to={detalheUrl}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-label text-[11px] font-semibold transition-colors ${
                                emendasComPlano.has(r.codigo_emenda)
                                  ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200/80'
                                  : 'bg-blue-50 hover:bg-blue-100 text-blue-700'
                              }`}
                            >
                              <span>{emendasComPlano.has(r.codigo_emenda) ? 'Ver plano e gasto' : 'Ver detalhes'}</span>
                            </Link>
                          ) : (
                            <span className="font-mono text-[10.5px] text-slate-400">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {repassesFiltrados.length > repLimit && (
              <button
                type="button"
                onClick={() => setRepLimit((n) => n + 30)}
                className="self-center px-6 py-2.5 rounded-full border border-slate-200 bg-white hover:border-slate-400 font-label text-label-sm font-semibold text-slate-800 transition-colors"
              >
                Carregar mais repasses ({formatNumber(repassesFiltrados.length - repLimit)} restantes)
              </button>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* ABA 2: EMENDAS PIX & PLANOS DE TRABALHO (TRANSFEREGOV + CGU)          */}
      {/* ===================================================================== */}
      {tab === 'pix' && (
        <div className="flex flex-col gap-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50 border border-slate-200/80 rounded-2xl p-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1 bg-white border border-slate-200 p-1 rounded-full">
                {(
                  [
                    ['2025_2026', '2025–2026'],
                    ['2026', '2026'],
                    ['2025', '2025'],
                    ['todos', '2021–2026'],
                  ] as [PeriodoPix, string][]
                ).map(([k, label]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setPeriodoPix(k)}
                    className={`px-3 py-1 rounded-full font-mono text-[12px] transition-colors ${
                      periodoPix === k ? 'bg-slate-900 text-white font-bold' : 'text-slate-600 hover:text-slate-950'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="inline-flex items-center gap-1 bg-white border border-slate-200 p-1 rounded-full">
                {(
                  [
                    ['todos', 'Todas'],
                    ['ativas', 'Ativas / Ciente'],
                    ['impedidas', 'Impedidas'],
                  ] as [StatusPix, string][]
                ).map(([k, label]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setStatusPix(k)}
                    className={`px-3 py-1 rounded-full font-label text-[12px] transition-colors ${
                      statusPix === k ? 'bg-blue-700 text-white font-semibold' : 'text-slate-600 hover:text-slate-950'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center bg-white border border-slate-200 rounded-full px-3.5 py-1.5 sm:w-72">
              <Search className="w-4 h-4 text-slate-400 shrink-0" />
              <input
                type="search"
                value={buscaPix}
                onChange={(e) => setBuscaPix(e.target.value)}
                placeholder="Buscar parlamentar ou objeto..."
                className="w-full bg-transparent border-0 pl-2 font-body text-[13px] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-col gap-3">
            {pixFiltrados.length === 0 ? (
              <div className="bg-slate-50 border border-slate-200/80 rounded-3xl p-8 text-center font-body text-slate-500">
                Nenhuma Emenda Pix encontrada para esse filtro.
              </div>
            ) : (
              pixFiltrados.map((p, idx) => {
                const isImp = p.situacao.toUpperCase().includes('IMPED');
                const pixUrl = `/emendas/${encodeURIComponent(p.codigo_emenda || `plano:${p.codigo_plano_acao}`)}`;
                const qtdMetas = p.metas?.length ?? 0;
                const temExecucao = p.valor_executado != null || p.valor_pendente != null;
                return (
                  <article
                    key={`${p.codigo_plano_acao}-${idx}`}
                    className="bg-white border border-slate-200/90 hover:border-slate-300 rounded-3xl p-5 flex flex-col gap-3 shadow-[0_2px_10px_rgba(15,23,42,0.03)] transition-colors"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex flex-col gap-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-[11.5px] font-bold px-2.5 py-0.5 rounded-full bg-slate-900 text-white">
                            {p.ano}
                          </span>
                          <Badge variant={isImp ? 'error' : 'success'}>
                            {isImp ? 'Impedida' : p.situacao || 'Ativa'}
                          </Badge>
                          {p.situacao_plano_trabalho && (
                            <Badge variant="neutral" dot={false}>
                              Plano: {p.situacao_plano_trabalho}
                            </Badge>
                          )}
                          {qtdMetas > 0 && (
                            <span className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700">
                              {qtdMetas} {qtdMetas === 1 ? 'meta' : 'metas'}
                            </span>
                          )}
                          {p.codigo_emenda && (
                            <span className="font-mono text-[11px] text-slate-400">Emenda {p.codigo_emenda}</span>
                          )}
                        </div>
                        <Link
                          to={pixUrl}
                          className="font-headline text-[19px] font-bold text-slate-950 hover:text-blue-700 hover:underline w-fit"
                        >
                          {p.autor}
                        </Link>
                        {p.areas && (
                          <p className="font-label text-[12px] text-blue-700 font-semibold">{p.areas}</p>
                        )}
                      </div>

                      <div className="flex flex-col items-end shrink-0">
                        <span className="font-headline text-[21px] font-bold text-emerald-800 tabular-nums">
                          {formatCurrency(p.valor_total)}
                        </span>
                        <span className="font-mono text-[11px] text-slate-500">
                          {p.valor_empenhado > 0
                            ? `Empenhado: ${formatCurrency(p.valor_empenhado)}`
                            : 'Ainda não empenhado'}
                        </span>
                        {temExecucao && (
                          <span className="font-mono text-[11px] font-semibold text-emerald-800">
                            Executado: {formatCurrency(p.valor_executado ?? 0)}
                            {p.valor_pendente ? ` · Pend.: ${formatCurrencyCompact(p.valor_pendente)}` : ''}
                          </span>
                        )}
                      </div>
                    </div>

                    {p.objeto && (
                      <div className="bg-slate-50 border border-slate-200/70 rounded-2xl p-3.5">
                        <span className="font-label text-[10.5px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1 mb-1">
                          <Sparkles className="w-3 h-3 text-blue-600" />
                          Onde a Prefeitura declarou aplicar o recurso
                        </span>
                        <p className="font-body text-[13px] text-slate-800 leading-relaxed line-clamp-3">{p.objeto}</p>
                      </div>
                    )}

                    {p.motivo_impedimento && (
                      <div className="bg-rose-50/80 border border-rose-200/80 rounded-2xl p-3 flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                        <p className="font-body text-[12.5px] text-rose-900 leading-snug">
                          <strong>Motivo oficial do impedimento:</strong> {p.motivo_impedimento}
                        </p>
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-1">
                      <span className="font-mono text-[11px] text-slate-400">
                        Plano {p.codigo_plano_acao}
                      </span>
                      <Link
                        to={pixUrl}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-blue-50 hover:bg-blue-100 text-blue-700 font-label text-[12.5px] font-semibold transition-colors"
                      >
                        <span>Ver metas, relatório de gestão e gastos</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* ABA 3: PARCERIAS & CONVÊNIOS FEDERAIS                                 */}
      {/* ===================================================================== */}
      {tab === 'parcerias' && (
        <div className="flex flex-col gap-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="inline-flex items-center gap-1 bg-slate-100 p-1 rounded-full w-fit">
              <button
                type="button"
                onClick={() => {
                  setSubParc('parcerias');
                  setParcLimit(25);
                }}
                className={`px-4 py-1.5 rounded-full font-label text-[12.5px] font-semibold transition-colors ${
                  subParc === 'parcerias' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                Parcerias federais ({parceriasFiltradas.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setSubParc('convenios');
                  setParcLimit(25);
                }}
                className={`px-4 py-1.5 rounded-full font-label text-[12.5px] font-semibold transition-colors ${
                  subParc === 'convenios' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                Convênios ({conveniosFiltrados.length})
              </button>
            </div>

            <div className="flex items-center bg-slate-100/90 rounded-full px-4 py-2 sm:w-80">
              <Search className="w-4 h-4 text-slate-400 shrink-0" />
              <input
                type="search"
                value={buscaParc}
                onChange={(e) => {
                  setBuscaParc(e.target.value);
                  setParcLimit(25);
                }}
                placeholder="Buscar autor, ministério, beneficiário ou objeto..."
                className="w-full bg-transparent border-0 pl-2 font-body text-[13px] focus:outline-none"
              />
            </div>
          </div>

          {subParc === 'parcerias' ? (
            <div className="flex flex-col gap-3">
              {parceriasFiltradas.slice(0, parcLimit).map((p, idx) => (
                <article
                  key={`${p.codigo_parceria}-${idx}`}
                  className="bg-white border border-slate-200/90 rounded-3xl p-5 flex flex-col gap-2.5 shadow-[0_2px_10px_rgba(15,23,42,0.03)]"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex flex-col gap-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        {p.ano > 0 && (
                          <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-900 text-white">
                            {p.ano}
                          </span>
                        )}
                        <Badge variant="success">{p.situacao || 'Aprovada'}</Badge>
                        <span className="font-label text-[12px] font-semibold text-blue-700">{p.ente_repassador}</span>
                      </div>
                      <h3 className="font-headline text-[17px] font-bold text-slate-950 flex items-center gap-1.5">
                        <Handshake className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>{p.autor || 'Autor não informado'}</span>
                        <span className="text-slate-300 font-normal">→</span>
                        <span className="text-slate-700 font-semibold">{p.beneficiario}</span>
                      </h3>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="font-headline text-[19px] font-bold text-emerald-800 tabular-nums block">
                        {formatCurrency(p.valor)}
                      </span>
                      {(p.inicio_execucao || p.fim_execucao) && (
                        <span className="font-mono text-[11px] text-slate-400">
                          {p.inicio_execucao} a {p.fim_execucao}
                        </span>
                      )}
                    </div>
                  </div>

                  <p className="font-body text-[13.5px] text-slate-700">{p.objeto}</p>

                  {p.itens_plano.length > 0 && (
                    <div className="bg-slate-50 border border-slate-100 rounded-2xl p-3 flex flex-col gap-1.5">
                      <span className="font-label text-[10.5px] font-bold uppercase tracking-wider text-slate-500">
                        Metas do plano de trabalho
                      </span>
                      {p.itens_plano.slice(0, 4).map((it, j) => (
                        <div key={j} className="flex items-start justify-between gap-2 text-[12px]">
                          <span className="text-slate-700">
                            <CheckCircle2 className="w-3 h-3 inline mr-1 text-emerald-600" />
                            {it.item || it.etapa || it.meta}
                          </span>
                          {it.valor > 0 && (
                            <span className="font-mono font-semibold text-slate-900 whitespace-nowrap">
                              {formatCurrency(it.valor)}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {p.codigo_emenda && p.codigo_emenda !== 'Sem informação' && (
                    <div className="flex justify-end pt-1">
                      <Link
                        to={`/emendas/${encodeURIComponent(p.codigo_emenda)}`}
                        className="inline-flex items-center gap-1.5 font-label text-[12.5px] font-semibold text-blue-700 hover:underline"
                      >
                        <span>Ver todos os detalhes e repasses desta emenda</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  )}
                </article>
              ))}
              {parceriasFiltradas.length > parcLimit && (
                <button
                  type="button"
                  onClick={() => setParcLimit((n) => n + 25)}
                  className="self-center px-6 py-2 rounded-full border border-slate-200 bg-white hover:border-slate-400 font-label text-label-sm font-semibold text-slate-800"
                >
                  Ver mais parcerias ({parceriasFiltradas.length - parcLimit} restantes)
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto bg-white border border-slate-200/90 rounded-3xl">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 font-label text-[10.5px] uppercase tracking-wider text-slate-500">
                    <th className="py-2.5 px-3.5">Publicação</th>
                    <th className="py-2.5 px-3">Autor / Área</th>
                    <th className="py-2.5 px-3">Convenente e Objeto</th>
                    <th className="py-2.5 px-3.5 text-right">Valor</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-[12.5px]">
                  {conveniosFiltrados.slice(0, parcLimit).map((c, idx) => (
                    <tr key={`${c.numero_convenio}-${idx}`} className="hover:bg-slate-50/70 align-top">
                      <td className="py-2.5 px-3.5 font-mono text-[11.5px] text-slate-600 whitespace-nowrap">
                        {c.data_publicacao || '—'}
                        {c.numero_convenio && (
                          <span className="block text-[10px] text-slate-400">Conv. {c.numero_convenio}</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="font-semibold text-slate-900 block">{c.autor}</span>
                        <span className="text-[11px] text-blue-700 font-semibold">{c.funcao}</span>
                      </td>
                      <td className="py-2.5 px-3 max-w-md">
                        <span className="font-medium text-slate-800 block">{c.convenente}</span>
                        <span className="text-[12px] text-slate-600">{c.objeto}</span>
                      </td>
                      <td className="py-2.5 px-3.5 text-right font-mono font-bold text-emerald-800 whitespace-nowrap">
                        {formatCurrency(c.valor)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* ABA 4: EMENDAS IMPOSITIVAS MUNICIPAIS (VEREADORES) & ESTADUAIS SP     */}
      {/* ===================================================================== */}
      {tab === 'local_estadual' && (
        <div className="flex flex-col gap-8">
          {/* BLOCO A: EMENDAS IMPOSITIVAS MUNICIPAIS DOS VEREADORES (SAPL) */}
          <section className="flex flex-col gap-5">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
              <div>
                <span className="font-label text-[11px] font-bold uppercase tracking-wider text-blue-700">
                  Esfera Municipal · Câmara Municipal de Campinas (SAPL 2025–2026)
                </span>
                <h2 className="font-headline text-headline-md font-bold text-slate-950 mt-0.5">
                  Emendas Individuais Impositivas dos Vereadores ({formatNumber(data.municipal.total_emendas)})
                </h2>
                <p className="font-body text-body-sm text-slate-600 max-w-3xl mt-1">
                  Emendas apresentadas pelos vereadores ao orçamento municipal (LOA) registradas no SAPL. Para consultar
                  o valor financeiro empenhado e pago pela Prefeitura em cada emenda, acesse o portal oficial de execução
                  da Secretaria de Finanças.
                </p>
              </div>
              <a
                href={data.municipal.portal_execucao_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-blue-700 hover:bg-blue-800 text-white font-label text-label-sm font-semibold shrink-0 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Execução financeira (Prefeitura)</span>
              </a>
            </div>

            {/* Ranking de vereadores por emendas impositivas */}
            <div className="bg-white border border-slate-200/90 rounded-3xl p-5 flex flex-col gap-4 shadow-[0_2px_12px_rgba(15,23,42,0.03)]">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-headline text-title-md font-bold text-slate-950 flex items-center gap-2">
                  <Users className="w-4 h-4 text-blue-600" />
                  <span>Emendas impositivas por vereador (clique para filtrar)</span>
                </h3>
                {vereadorMun !== 'todos' && (
                  <button
                    type="button"
                    onClick={() => setVereadorMun('todos')}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-slate-100 hover:bg-slate-200 font-label text-[11.5px] font-semibold text-slate-700"
                  >
                    <X className="w-3 h-3" />
                    Mostrar todos
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {(verTodosVerMun ? data.municipal.por_vereador : data.municipal.por_vereador.slice(0, 9)).map((v) => {
                  const active = vereadorMun === v.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => {
                        setVereadorMun(active ? 'todos' : v.id);
                        setMunLimit(20);
                      }}
                      className={`p-3 rounded-2xl border flex items-center justify-between gap-3 text-left transition-colors ${
                        active
                          ? 'bg-blue-50 border-blue-500'
                          : 'bg-slate-50/70 border-slate-200/70 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Avatar src={v.foto} name={v.nome} size="sm" />
                        <div className="min-w-0">
                          <span className="font-semibold text-[13.5px] text-slate-900 block truncate">{v.nome}</span>
                          <span className="font-mono text-[11px] text-slate-500">
                            {v.partido} · 2025: {v.qtd_2025}
                            {v.qtd_2026 > 0 ? ` · 2026: ${v.qtd_2026}` : ''}
                          </span>
                        </div>
                      </div>
                      <span className="font-headline text-[18px] font-bold text-blue-800 tabular-nums shrink-0">
                        {v.total}
                      </span>
                    </button>
                  );
                })}
              </div>

              {data.municipal.por_vereador.length > 9 && (
                <button
                  type="button"
                  onClick={() => setVerTodosVerMun((v) => !v)}
                  className="self-start inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-blue-50 hover:bg-blue-100/80 font-label text-[12.5px] font-semibold text-blue-700"
                >
                  <span>
                    {verTodosVerMun
                      ? 'Mostrar top 9'
                      : `Ver todos os ${data.municipal.por_vereador.length} vereadores`}
                  </span>
                  {verTodosVerMun ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </button>
              )}
            </div>

            {/* Lista de emendas impositivas no SAPL */}
            <div className="bg-white border border-slate-200/90 rounded-3xl p-5 flex flex-col gap-4 shadow-[0_2px_12px_rgba(15,23,42,0.03)]">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center bg-slate-100/90 rounded-full px-4 py-2 flex-1 max-w-md">
                  <Search className="w-4 h-4 text-slate-400 shrink-0" />
                  <input
                    type="search"
                    value={buscaMun}
                    onChange={(e) => {
                      setBuscaMun(e.target.value);
                      setMunLimit(20);
                    }}
                    placeholder="Buscar número da emenda ou vereador..."
                    className="w-full bg-transparent border-0 pl-2 font-body text-[13px] focus:outline-none"
                  />
                </div>
                <span className="font-mono text-[12px] text-slate-500">
                  {formatNumber(munItensFiltrados.length)} emendas exibidas
                </span>
              </div>

              <div className="divide-y divide-slate-100 border border-slate-200/70 rounded-2xl overflow-hidden">
                {munItensFiltrados.slice(0, munLimit).map((item) => (
                  <div
                    key={item.id}
                    className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-slate-50/70"
                  >
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-[11.5px] font-mono text-slate-500">
                        <span>{formatDate(item.data)}</span>
                        <span>·</span>
                        {item.parl_id ? (
                          <Link
                            to={`/vereadores/${item.parl_id}`}
                            className="font-label font-semibold text-blue-700 hover:underline"
                          >
                            {item.autor_nome}
                          </Link>
                        ) : (
                          <span className="font-label font-semibold text-slate-700">{item.autor_nome}</span>
                        )}
                      </div>
                      <Link
                        to={`/propostas/${item.id}?grupo=outros`}
                        className="font-headline text-[14.5px] font-semibold text-slate-900 hover:text-blue-700 hover:underline"
                      >
                        {item.titulo}
                      </Link>
                      <p className="font-body text-[12.5px] text-slate-600 line-clamp-2">{item.ementa}</p>
                    </div>
                    <Link
                      to={`/propostas/${item.id}?grupo=outros`}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-slate-100 hover:bg-blue-50 hover:text-blue-700 font-label text-[12px] font-semibold text-slate-700 shrink-0 w-fit"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>Ver detalhes</span>
                    </Link>
                  </div>
                ))}
              </div>

              {munItensFiltrados.length > munLimit && (
                <button
                  type="button"
                  onClick={() => setMunLimit((n) => n + 25)}
                  className="self-center px-6 py-2 rounded-full border border-slate-200 bg-white hover:border-slate-400 font-label text-label-sm font-semibold text-slate-800"
                >
                  Carregar mais ({formatNumber(munItensFiltrados.length - munLimit)} restantes)
                </button>
              )}
            </div>
          </section>

          {/* BLOCO B: EMENDAS ESTADUAIS (GOVERNO DE SP / ALESP) */}
          <section className="pt-6 border-t border-slate-200/80 flex flex-col gap-4">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
              <div>
                <span className="font-label text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                  Esfera Estadual · Governo de São Paulo / ALESP
                </span>
                <h2 className="font-headline text-headline-md font-bold text-slate-950 mt-0.5">
                  Emendas Estaduais e Convênios com Campinas
                </h2>
                <p className="font-body text-body-sm text-slate-600 max-w-3xl mt-1">
                  Abaixo constam os convênios publicados em formato CSV aberto pelo Portal Dados Abertos SP (SGRI) para
                  a Prefeitura de Campinas. As emendas estaduais impositivas de 2023–2026 são publicadas pelo Governo de
                  SP em painéis interativos no Portal da Transparência Estadual.
                </p>
              </div>
              <a
                href={data.estadual.portal_oficial_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-slate-200 bg-white hover:border-slate-400 font-label text-label-sm font-semibold text-slate-800 shrink-0 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Painel Emendas Estaduais (SP)</span>
              </a>
            </div>

            {data.estadual.convenios.length > 0 && (
              <div className="overflow-x-auto bg-white border border-slate-200/90 rounded-3xl">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 font-label text-[10.5px] uppercase tracking-wider text-slate-500">
                      <th className="py-2.5 px-3.5">Ano</th>
                      <th className="py-2.5 px-3">Parlamentar / Origem</th>
                      <th className="py-2.5 px-3">Modalidade</th>
                      <th className="py-2.5 px-3">Portfólio / Obra</th>
                      <th className="py-2.5 px-3.5 text-right">Valor Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-[12.5px]">
                    {data.estadual.convenios.map((c, idx) => (
                      <tr key={`${c.demanda}-${idx}`} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-3.5 font-mono font-bold text-slate-700">{c.ano}</td>
                        <td className="py-2.5 px-3 font-semibold text-slate-900">{c.origem}</td>
                        <td className="py-2.5 px-3 text-slate-600">{c.origem_tipo}</td>
                        <td className="py-2.5 px-3 text-slate-700">
                          <span className="font-medium block">{c.portfolio}</span>
                          {c.obra && c.obra !== '-' && <span className="text-[11.5px] text-slate-500">{c.obra}</span>}
                        </td>
                        <td className="py-2.5 px-3.5 text-right font-mono font-bold text-emerald-800 whitespace-nowrap">
                          {formatCurrency(c.valor_estado)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="font-body text-[13px] text-slate-600">
                Quer explorar também o ranking de gastos de gabinete e salários da Câmara Municipal de Campinas?
              </p>
              <Link
                to="/gastos"
                className="inline-flex items-center gap-1.5 font-label text-[13px] font-bold text-blue-700 hover:underline shrink-0"
              >
                <span>Ver Gastos da Câmara</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
