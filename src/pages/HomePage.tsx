import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpDown,
  Calendar,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Landmark,
  MapPin,
  Repeat2,
  Scale,
  Search,
  Users,
  Wallet,
} from 'lucide-react';
import { loadIndex, loadResumo, loadVereadores } from '../lib/dataLoader';
import {
  formatCurrency,
  formatCurrencyCompact,
  formatDate,
  formatDateTime,
  formatNumber,
  formatPercent,
  normalizeText,
  temaLabel,
} from '../lib/format';
import { saplLinks } from '../lib/saplLinks';
import type { IndexData, ResumoData, Vereador } from '../types/dados';
import { AvisoPedidoRepetido } from '../components/AvisoPedidoRepetido';
import { HomenagemOuTrabalho } from '../components/HomenagemOuTrabalho';
import { PedidoRepetidoCard } from '../components/PedidoRepetidoCard';
import { SourceNumber } from '../components/SourceNumber';
import { VereadorCard } from '../components/VereadorCard';
import { VotacaoCard } from '../components/VotacaoCard';

export function HomePage() {
  const navigate = useNavigate();
  const [resumo, setResumo] = useState<ResumoData | null>(null);
  const [vereadores, setVereadores] = useState<Vereador[]>([]);
  const [indexData, setIndexData] = useState<IndexData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [buscaVereador, setBuscaVereador] = useState('');
  const [partidoFiltro, setPartidoFiltro] = useState<string>('todos');
  const [bairroSelecionado, setBairroSelecionado] = useState<string>('todos');
  const [bairroBusca, setBairroBusca] = useState('');
  const [verTodosVereadoresBairro, setVerTodosVereadoresBairro] = useState(false);
  const [ordemVereadoresBairro, setOrdemVereadoresBairro] = useState<'desc' | 'asc'>('desc');
  const [verTodosTemasBairro, setVerTodosTemasBairro] = useState(false);
  const [ordemTemasBairro, setOrdemTemasBairro] = useState<'desc' | 'asc'>('desc');

  useEffect(() => {
    Promise.all([loadResumo(), loadVereadores(), loadIndex()])
      .then(([r, v, idx]) => {
        setResumo(r);
        setVereadores(v);
        setIndexData(idx);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const vereadoresAtivos = useMemo(() => vereadores.filter((v) => v.ativo), [vereadores]);
  const vereadoresMap = useMemo(() => new Map(vereadores.map((v) => [v.id, v])), [vereadores]);

  const bairrosFiltrados = useMemo(() => {
    if (!resumo) return [];
    const q = normalizeText(bairroBusca);
    if (!q) return resumo.bairros.slice(0, 10);
    return resumo.bairros.filter((b) => normalizeText(b.bairro).includes(q)).slice(0, 10);
  }, [resumo, bairroBusca]);

  const painelBairro = useMemo(() => {
    if (!resumo) return null;
    if (bairroSelecionado === 'todos') {
      const todosVereadores = [...vereadoresAtivos]
        .map((v) => ({
          id: v.id,
          autor_id: v.autor_id ?? null,
          nome: v.nome,
          partido: v.partido,
          count: v.producao.grupos?.melhorias_bairros ?? v.producao.requerimentos ?? 0,
        }))
        .sort((a, b) => b.count - a.count || a.nome.localeCompare(b.nome));

      const todosTemas = [...resumo.temas]
        .filter((t) => t.total_materias > 0)
        .sort((a, b) => b.total_materias - a.total_materias)
        .map((t) => ({ slug: t.slug, count: t.total_materias }));

      return {
        titulo: 'Campinas inteira',
        totalPedidos: resumo.kpis.total_requerimentos,
        sourceUrl: '/bairros',
        topVereadores: todosVereadores,
        topTemas: todosTemas,
      };
    }
    const found = resumo.bairros.find((b) => b.bairro === bairroSelecionado);
    if (!found) return null;
    return {
      titulo: found.bairro,
      totalPedidos: found.total_pedidos,
      sourceUrl: `/bairros?q=${encodeURIComponent(found.bairro)}`,
      topVereadores: [...found.top_vereadores]
        .map((tv) => ({
          ...tv,
          autor_id: vereadoresMap.get(tv.id)?.autor_id ?? null,
        }))
        .sort((a, b) => b.count - a.count || a.nome.localeCompare(b.nome)),
      topTemas: [...found.top_temas].sort((a, b) => b.count - a.count),
    };
  }, [resumo, bairroSelecionado, vereadoresAtivos, vereadoresMap]);

  const vereadoresFiltrados = useMemo(() => {
    const q = normalizeText(buscaVereador);
    const base = vereadoresAtivos.filter((v) => {
      if (partidoFiltro !== 'todos' && v.partido !== partidoFiltro) return false;
      if (q && !normalizeText(v.nome).includes(q) && !normalizeText(v.partido).includes(q)) return false;
      return true;
    });
    return [...base].sort((a, b) => a.nome.localeCompare(b.nome));
  }, [vereadoresAtivos, partidoFiltro, buscaVereador]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 lg:px-gutter-lg py-10">
        <div className="animate-pulse flex flex-col gap-6">
          <div className="h-10 w-72 bg-slate-100 rounded-2xl" />
          <div className="h-44 w-full bg-slate-100 rounded-3xl" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-44 bg-slate-100 rounded-3xl" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error || !resumo) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center flex flex-col items-center gap-4">
        <h1 className="font-headline text-headline-md">Não foi possível carregar os dados</h1>
        <p className="font-body text-body-md text-slate-600">{error}</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="px-5 py-2.5 rounded-full bg-slate-900 text-white font-label text-label-lg hover:bg-slate-800 transition-colors"
        >
          Tentar novamente
        </button>
      </div>
    );
  }

  const { kpis } = resumo;
  const maxVereadorBairro = Math.max(...(painelBairro?.topVereadores.map((v) => v.count) ?? [1]), 1);
  const maxTemaBairro = Math.max(...(painelBairro?.topTemas.map((t) => t.count) ?? [1]), 1);

  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-gutter-lg py-7 lg:py-12 flex flex-col gap-12 lg:gap-16">
      {/* 1. HERO MODERNO */}
      <section aria-labelledby="hero-title" className="flex flex-col gap-6">
        {/* Banner principal com o logo */}
        <div className="w-full rounded-[28px] bg-gradient-to-r from-white via-slate-50/70 to-emerald-50/40 border border-slate-200/80 px-5 py-5 sm:px-10 sm:py-7 shadow-[0_2px_16px_rgba(15,23,42,0.04)] flex items-center justify-center">
          <img
            src="/logo.png"
            alt="Radar Político Campinas"
            className="h-24 sm:h-32 md:h-36 w-auto max-w-full object-contain select-none"
          />
        </div>

        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href={saplLinks.home}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-50 border border-emerald-200/80 hover:border-emerald-400 transition-colors w-fit"
            >
              <span className="inline-block w-2 h-2 rounded-full bg-emerald-600" />
              <span className="font-label text-[12.5px] font-semibold text-emerald-950">
                Somente dados oficiais · SAPL Campinas ↗
              </span>
            </a>
            {indexData?.atualizado_em && (
              <span className="font-mono text-[12px] text-slate-500 tabular-nums">
                Atualizado em {formatDateTime(indexData.atualizado_em)}
              </span>
            )}
          </div>

          <h1
            id="hero-title"
            className="font-headline text-[34px] sm:text-[44px] lg:text-[48px] leading-[1.08] font-bold tracking-tight text-slate-950 text-balance max-w-4xl"
          >
            O que os vereadores de Campinas fazem na Câmara
          </h1>
          <p className="font-body text-[16px] sm:text-[17px] leading-relaxed text-slate-600 text-pretty max-w-3xl">
            Presença nas reuniões, propostas organizadas em linguagem simples, pedidos nos bairros e votos registrados no mandato atual (2025–2028).{' '}
            <strong className="font-semibold text-slate-900">
              Toque em qualquer número para explorar os detalhes completos aqui no site.
            </strong>
          </p>
        </div>

        {/* Cartão resumo escuro moderno e super arredondado */}
        <div className="civic-grid-bg bg-slate-950 text-white rounded-[28px] p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center shadow-[0_12px_36px_rgba(15,23,42,0.12)]">
          <div className="lg:col-span-7 flex flex-col gap-2">
            <span className="font-label text-[11.5px] font-bold uppercase tracking-[0.12em] text-emerald-300">
              Mandato atual · {formatDate(resumo.gestao.periodo_dados.split(' a ')[0])} a{' '}
              {formatDate(resumo.gestao.ultima_sessao)}
            </span>
            <SourceNumber
              to="/projetos"
              title="Ver todas as propostas apresentadas"
              className="font-headline text-[34px] sm:text-[42px] leading-none font-bold text-white w-fit"
              iconClassName="w-5 h-5 text-emerald-300"
            >
              {formatNumber(kpis.total_materias)} propostas
            </SourceNumber>
            <p className="font-body text-[14.5px] text-slate-300 max-w-xl leading-relaxed mt-1">
              Registradas pelos{' '}
              <SourceNumber
                to="/vereadores"
                className="text-emerald-300 font-semibold"
                iconClassName="w-3.5 h-3.5"
              >
                {kpis.vereadores_ativos} vereadores
              </SourceNumber>{' '}
              durante{' '}
              <SourceNumber
                to="/sessoes"
                className="text-emerald-300 font-semibold"
                iconClassName="w-3.5 h-3.5"
              >
                {formatNumber(kpis.sessoes_total)} reuniões oficiais
              </SourceNumber>{' '}
              da Câmara Municipal de Campinas.
            </p>
          </div>

          <div className="lg:col-span-5 grid grid-cols-2 gap-3">
            <div className="bg-white/10 backdrop-blur-sm border border-white/15 rounded-2xl p-4 flex flex-col gap-1">
              <span className="font-label text-[11px] uppercase tracking-wider text-slate-300">
                Presença média
              </span>
              <SourceNumber
                to="/sessoes?aba=presenca"
                title="Ver relatório completo de presença dos vereadores"
                className="font-headline text-[26px] font-bold text-emerald-300"
                iconClassName="w-4 h-4"
              >
                {formatPercent(kpis.media_presenca_pct)}
              </SourceNumber>
              <SourceNumber
                to="/sessoes?tipo=Ordin%C3%A1ria"
                className="font-mono text-[11.5px] text-slate-300"
                iconClassName="w-3 h-3"
              >
                {kpis.sessoes_ordinarias_com_presenca} ordinárias
              </SourceNumber>
            </div>

            <div className="bg-white/10 backdrop-blur-sm border border-white/15 rounded-2xl p-4 flex flex-col gap-1">
              <span className="font-label text-[11px] uppercase tracking-wider text-slate-300">
                Votações
              </span>
              <SourceNumber
                to="/votacoes"
                title="Ver todas as votações em plenário"
                className="font-headline text-[26px] font-bold text-white"
                iconClassName="w-4 h-4"
              >
                {formatNumber(kpis.total_votacoes)}
              </SourceNumber>
              <SourceNumber
                to="/votacoes?divergentes=1"
                className="font-mono text-[11.5px] text-emerald-300"
                iconClassName="w-3 h-3"
              >
                {kpis.total_votacoes_divergentes} sem unanimidade
              </SourceNumber>
            </div>
          </div>
        </div>
      </section>

      {/* 2. SEÇÃO "HOMENAGEM OU TRABALHO?" (ESTILO IMAGEM 2) */}
      <HomenagemOuTrabalho grupos={resumo.grupos} totalMaterias={kpis.total_materias} />

      {/* 2.5 RESUMO DE GASTOS DOS GABINETES (TRANSPARÊNCIA OFICIAL) */}
      {resumo.gastos_resumo && (
        <section
          id="gastos"
          aria-labelledby="gastos-resumo-heading"
          className="flex flex-col gap-5 pt-8 border-t border-slate-200/80"
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div className="flex flex-col gap-1">
              <span className="font-label text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500">
                Portal da Transparência · 2025–2026
              </span>
              <h2
                id="gastos-resumo-heading"
                className="font-headline text-[26px] sm:text-[32px] leading-tight font-bold text-slate-950 flex items-center gap-2.5"
              >
                <Wallet className="w-6 h-6 text-[#1D63DC] shrink-0" />
                <span>Quanto custam os gabinetes dos vereadores</span>
              </h2>
              <p className="font-body text-[15px] text-slate-600 max-w-2xl">
                Resumo oficial de gastos com assessores, subsídios, combustível, material de escritório, viagens e
                honrarias.
              </p>
            </div>
            <Link
              to="/gastos"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-slate-900 hover:bg-slate-800 text-white font-label text-[13.5px] font-semibold transition-colors shrink-0 w-fit"
            >
              <span>Ver ranking completo de gastos</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            <div className="lg:col-span-7 grid grid-cols-2 gap-3">
              <Link
                to="/gastos"
                className="col-span-2 bg-slate-950 text-white rounded-3xl p-5 sm:p-6 flex flex-col justify-between gap-1 hover:bg-slate-900 transition-colors"
              >
                <span className="font-label text-[11px] uppercase tracking-wider text-emerald-300">
                  Total acumulado (2025–2026)
                </span>
                <span className="font-headline text-[30px] sm:text-[36px] font-bold tabular-nums leading-tight">
                  {formatCurrency(resumo.gastos_resumo.totais_gerais.total_geral)}
                </span>
                <span className="font-body text-[13px] text-slate-300">
                  Assessores + subsídios + combustível + material de escritório + viagens e honrarias
                </span>
              </Link>

              <div className="bg-blue-50/70 border border-blue-200/80 rounded-2xl p-4 flex flex-col gap-0.5">
                <span className="font-label text-[11px] uppercase tracking-wider text-blue-800">Assessores</span>
                <span className="font-headline text-[21px] font-bold text-blue-950 tabular-nums">
                  {formatCurrencyCompact(resumo.gastos_resumo.totais_gerais.funcionarios)}
                </span>
                <span className="font-body text-[11.5px] text-blue-900/75">Folha nos gabinetes</span>
              </div>

              <div className="bg-emerald-50/70 border border-emerald-200/80 rounded-2xl p-4 flex flex-col gap-0.5">
                <span className="font-label text-[11px] uppercase tracking-wider text-emerald-800">Subsídios</span>
                <span className="font-headline text-[21px] font-bold text-emerald-950 tabular-nums">
                  {formatCurrencyCompact(resumo.gastos_resumo.totais_gerais.subsidio_bruto)}
                </span>
                <span className="font-body text-[11.5px] text-emerald-900/75">Salário bruto vereadores</span>
              </div>

              <div className="bg-amber-50/70 border border-amber-200/80 rounded-2xl p-4 flex flex-col gap-0.5">
                <span className="font-label text-[11px] uppercase tracking-wider text-amber-900">Combustível</span>
                <span className="font-headline text-[21px] font-bold text-amber-950 tabular-nums">
                  {formatCurrencyCompact(resumo.gastos_resumo.totais_gerais.combustivel)}
                </span>
                <span className="font-body text-[11.5px] text-amber-900/75">
                  {formatNumber(Math.round(resumo.gastos_resumo.totais_gerais.combustivel_litros))} litros
                </span>
              </div>

              <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4 flex flex-col gap-0.5">
                <span className="font-label text-[11px] uppercase tracking-wider text-slate-600">
                  Material e outros
                </span>
                <span className="font-headline text-[21px] font-bold text-slate-900 tabular-nums">
                  {formatCurrencyCompact(
                    resumo.gastos_resumo.totais_gerais.material +
                      resumo.gastos_resumo.totais_gerais.viagens +
                      resumo.gastos_resumo.totais_gerais.honrarias,
                  )}
                </span>
                <span className="font-body text-[11.5px] text-slate-500">
                  {formatNumber(resumo.gastos_resumo.totais_gerais.reprografia_qtd)} cópias
                </span>
              </div>
            </div>

            <article className="lg:col-span-5 bg-white border border-slate-200/90 rounded-3xl p-5 sm:p-6 shadow-sm flex flex-col justify-between gap-4">
              <div className="flex flex-col gap-3">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="font-headline text-[17px] font-bold text-slate-900">
                    Maiores gastos acumulados
                  </h3>
                  <span className="font-mono text-[11.5px] text-slate-500">Top 5 (2025–2026)</span>
                </div>

                <div className="flex flex-col divide-y divide-slate-100">
                  {resumo.gastos_resumo.top_gastadores.map((item, idx) => (
                    <Link
                      key={item.id}
                      to={`/vereadores/${item.id}#gastos`}
                      className="py-2.5 flex items-center justify-between gap-2 hover:bg-slate-50 -mx-2 px-2 rounded-xl transition-colors"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <span className="font-mono text-[11.5px] font-bold text-slate-400 w-5">{idx + 1}º</span>
                        <span className="font-body text-[14px] font-semibold text-slate-900 truncate">
                          {item.nome}
                        </span>
                        <span className="font-mono text-[11px] text-slate-500">({item.partido})</span>
                      </span>
                      <span className="font-mono text-[13px] font-bold text-slate-900 tabular-nums shrink-0">
                        {formatCurrency(item.total_geral)}
                      </span>
                    </Link>
                  ))}
                </div>
              </div>

              <Link
                to="/gastos"
                className="inline-flex items-center justify-between gap-2 px-4 py-2.5 rounded-full bg-blue-50 hover:bg-blue-100/80 font-label text-[13.5px] font-semibold text-[#1D63DC] transition-colors"
              >
                <span>Ver ranking dos 33 vereadores e assessores</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </article>
          </div>
        </section>
      )}

      {/* 2B. RESUMO DE EMENDAS PARLAMENTARES RECEBIDAS POR CAMPINAS */}
      {resumo.emendas_resumo && (
        <section
          id="emendas"
          aria-labelledby="emendas-home-heading"
          className="flex flex-col gap-5 pt-8 border-t border-slate-200/80"
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div className="flex flex-col gap-1">
              <span className="font-label text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500">
                Portal da Transparência Federal · Transferegov · SAPL Campinas
              </span>
              <h2
                id="emendas-home-heading"
                className="font-headline text-[26px] sm:text-[32px] leading-tight font-bold text-slate-950 flex items-center gap-2.5"
              >
                <Landmark className="w-6 h-6 text-emerald-700 shrink-0" />
                <span>Emendas parlamentares recebidas por Campinas</span>
              </h2>
              <p className="font-body text-[15px] text-slate-600 max-w-2xl">
                Recursos federais enviados por deputados e senadores para Campinas (incluindo Emendas Pix e parcerias da
                saúde) e emendas impositivas municipais dos vereadores.
              </p>
            </div>
            <Link
              to="/emendas"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-emerald-700 hover:bg-emerald-800 text-white font-label text-[13.5px] font-semibold transition-colors shrink-0 w-fit"
            >
              <span>Explorar todas as emendas</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            <div className="lg:col-span-7 grid grid-cols-2 gap-3">
              <Link
                to="/emendas"
                className="col-span-2 bg-emerald-950 text-white rounded-3xl p-5 sm:p-6 flex flex-col justify-between gap-1 hover:bg-emerald-900 transition-colors"
              >
                <span className="font-label text-[11px] uppercase tracking-wider text-emerald-300">
                  Emendas federais recebidas em Campinas (2025–2026)
                </span>
                <span className="font-headline text-[30px] sm:text-[36px] font-bold tabular-nums leading-tight">
                  {formatCurrency(resumo.emendas_resumo.total_federal_2025_2026)}
                </span>
                <span className="font-body text-[13px] text-emerald-100/80">
                  {formatNumber(resumo.emendas_resumo.qtd_repasses_2025_2026)} repasses pagos · Histórico 2014–2026:{' '}
                  {formatCurrencyCompact(resumo.emendas_resumo.total_federal_historico)}
                </span>
              </Link>

              <div className="bg-blue-50/70 border border-blue-200/80 rounded-2xl p-4 flex flex-col gap-0.5">
                <span className="font-label text-[11px] uppercase tracking-wider text-blue-800">Emendas Pix</span>
                <span className="font-headline text-[21px] font-bold text-blue-950 tabular-nums">
                  {formatCurrencyCompact(resumo.emendas_resumo.total_pix_2025_2026)}
                </span>
                <span className="font-body text-[11.5px] text-blue-900/75">
                  {resumo.emendas_resumo.qtd_pix_2025_2026} planos (2025–2026)
                </span>
              </div>

              <div className="bg-amber-50/70 border border-amber-200/80 rounded-2xl p-4 flex flex-col gap-0.5">
                <span className="font-label text-[11px] uppercase tracking-wider text-amber-900">
                  Impositivas municipais
                </span>
                <span className="font-headline text-[21px] font-bold text-amber-950 tabular-nums">
                  {formatNumber(resumo.emendas_resumo.qtd_municipais_impositivas)}
                </span>
                <span className="font-body text-[11.5px] text-amber-900/75">Emendas dos vereadores no SAPL</span>
              </div>
            </div>

            <article className="lg:col-span-5 bg-white border border-slate-200/90 rounded-3xl p-5 sm:p-6 shadow-sm flex flex-col justify-between gap-4">
              <div className="flex flex-col gap-3">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="font-headline text-[17px] font-bold text-slate-900">
                    Quem mais enviou verbas federais
                  </h3>
                  <span className="font-mono text-[11.5px] text-slate-500">Top 5 (2025–2026)</span>
                </div>

                <div className="flex flex-col divide-y divide-slate-100">
                  {resumo.emendas_resumo.top_autores_federais_2025_2026.map((item, idx) => (
                    <Link
                      key={item.autor}
                      to="/emendas"
                      className="py-2.5 flex items-center justify-between gap-2 hover:bg-slate-50 -mx-2 px-2 rounded-xl transition-colors"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <span className="font-mono text-[11.5px] font-bold text-slate-400 w-5">{idx + 1}º</span>
                        <span className="font-body text-[14px] font-semibold text-slate-900 truncate">
                          {item.autor}
                        </span>
                      </span>
                      <span className="font-mono text-[13px] font-bold text-emerald-800 tabular-nums shrink-0">
                        {formatCurrency(item.total)}
                      </span>
                    </Link>
                  ))}
                </div>
              </div>

              <Link
                to="/emendas"
                className="inline-flex items-center justify-between gap-2 px-4 py-2.5 rounded-full bg-emerald-50 hover:bg-emerald-100/80 font-label text-[13.5px] font-semibold text-emerald-800 transition-colors"
              >
                <span>Ver Emendas Pix, parcerias e impositivas</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </article>
          </div>
        </section>
      )}

      {/* 3. OS 29 VEREADORES EM ESTILO CRACHÁ (ESTILO IMAGEM 1) */}
      <section
        id="vereadores"
        aria-labelledby="vereadores-heading"
        className="flex flex-col gap-6 pt-8 border-t border-slate-200/80"
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="flex flex-col gap-1">
            <span className="font-label text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500">
              Câmara Municipal de Campinas
            </span>
            <h2 id="vereadores-heading" className="font-headline text-[28px] sm:text-[34px] leading-tight font-bold text-slate-950 flex items-center gap-2.5">
              <Users className="w-6 h-6 text-[#1D63DC] shrink-0" />
              <span>Os {kpis.vereadores_ativos} vereadores, um por um</span>
            </h2>
            <p className="font-body text-[15px] text-slate-600 max-w-2xl">
              Em ordem alfabética. Toque em qualquer linha do crachá ou número para ver os detalhes completos no perfil do vereador.
            </p>
          </div>
          <Link
            to="/vereadores"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-slate-100 hover:bg-slate-200/80 font-label text-[13.5px] font-semibold text-slate-800 transition-colors shrink-0 w-fit"
          >
            <span>Ordenar e filtrar</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {/* Busca + filtros por partido em pílulas arredondadas */}
        <div className="flex flex-col gap-3">
          <div className="flex items-center bg-slate-50 border border-slate-200 rounded-full focus-within:bg-white focus-within:border-[#1D63DC] focus-within:ring-2 focus-within:ring-blue-100 max-w-md transition-all px-1">
            <Search className="w-4 h-4 text-slate-400 ml-3 shrink-0" />
            <input
              type="search"
              value={buscaVereador}
              onChange={(e) => setBuscaVereador(e.target.value)}
              placeholder="Encontrar vereador pelo nome ou partido..."
              className="w-full bg-transparent border-0 py-2.5 px-2.5 font-body text-[14.5px] text-slate-900 placeholder:text-slate-400 focus:outline-none"
            />
          </div>

          <div className="flex gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={partidoFiltro === 'todos'}
              onClick={() => setPartidoFiltro('todos')}
              className={`shrink-0 px-3.5 py-1.5 rounded-full border font-label text-[13px] font-semibold min-h-[38px] transition-all ${
                partidoFiltro === 'todos'
                  ? 'border-slate-900 bg-slate-900 text-white shadow-sm'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-slate-400'
              }`}
            >
              Todos ({vereadoresAtivos.length})
            </button>
            {resumo.partidos_ativos.map(([sigla, count]) => (
              <button
                key={sigla}
                type="button"
                role="tab"
                aria-selected={partidoFiltro === sigla}
                onClick={() => setPartidoFiltro(sigla)}
                className={`shrink-0 px-3.5 py-1.5 rounded-full border font-label text-[13px] font-semibold min-h-[38px] transition-all ${
                  partidoFiltro === sigla
                    ? 'border-slate-900 bg-slate-900 text-white shadow-sm'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-400'
                }`}
              >
                {sigla} ({count})
              </button>
            ))}
          </div>
        </div>

        {/* Grade de Crachás */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 items-stretch">
          {vereadoresFiltrados.map((v) => (
            <VereadorCard key={v.id} vereador={v} />
          ))}
        </div>

        {vereadoresFiltrados.length === 0 && (
          <div className="border border-slate-200 rounded-3xl p-8 text-center">
            <p className="font-body text-body-md text-slate-600">
              Nenhum vereador encontrado com esse nome ou partido.
            </p>
          </div>
        )}
      </section>

      {/* 4. O QUE PEDIRAM PELO SEU BAIRRO */}
      <section
        id="bairros"
        aria-labelledby="bairros-heading"
        className="flex flex-col gap-5 pt-8 border-t border-slate-200/80"
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div className="flex flex-col gap-1">
            <span className="font-label text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500">
              Por localização
            </span>
            <h2 id="bairros-heading" className="font-headline text-[26px] sm:text-[32px] leading-tight font-bold text-slate-950">
              O que pediram pelo seu bairro ou rua?
            </h2>
            <p className="font-body text-[15px] text-slate-600 max-w-2xl">
              Pedidos oficiais de obra e manutenção enviados à Prefeitura em 2025 e 2026 citando bairros e ruas de Campinas.
            </p>
          </div>
          {bairroSelecionado !== 'todos' ? (
            <Link
              to={`/bairros?q=${encodeURIComponent(bairroSelecionado)}`}
              className="inline-flex items-center gap-1.5 font-label text-[14px] font-bold text-[#1D63DC] hover:underline shrink-0"
            >
              <span>Ver tudo de {bairroSelecionado}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          ) : (
            <Link
              to="/bairros"
              className="inline-flex items-center gap-1.5 font-label text-[14px] font-bold text-[#1D63DC] hover:underline shrink-0"
            >
              <span>Abrir busca completa por rua</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          )}
        </div>

        <div className="flex flex-col gap-3">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (bairroBusca.trim()) {
                navigate(`/bairros?q=${encodeURIComponent(bairroBusca.trim())}`);
              } else {
                navigate('/bairros');
              }
            }}
            className="flex items-center bg-slate-50 border border-slate-200 rounded-full focus-within:bg-white focus-within:border-[#1D63DC] focus-within:ring-2 focus-within:ring-blue-100 max-w-xl p-1 transition-all"
          >
            <MapPin className="w-4 h-4 text-[#1D63DC] ml-3 shrink-0" />
            <input
              type="search"
              value={bairroBusca}
              onChange={(e) => setBairroBusca(e.target.value)}
              placeholder="Digite seu bairro ou rua (ex: Cambuí, Ouro Verde, Barão Geraldo, Av. John Boyd Dunlop)..."
              className="w-full bg-transparent border-0 py-2 px-2.5 font-body text-[14.5px] focus:outline-none"
            />
            <button
              type="submit"
              className="px-5 py-2 rounded-full bg-[#1D63DC] text-white font-label text-[13.5px] font-semibold hover:bg-blue-700 shrink-0 transition-colors"
            >
              Buscar
            </button>
          </form>

          <div className="flex gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={bairroSelecionado === 'todos'}
              onClick={() => {
                setBairroSelecionado('todos');
                setVerTodosVereadoresBairro(false);
                setVerTodosTemasBairro(false);
              }}
              className={`shrink-0 px-3.5 py-1.5 rounded-full border font-label text-[13px] font-semibold min-h-[38px] transition-all ${
                bairroSelecionado === 'todos'
                  ? 'border-[#1D63DC] bg-[#EEF4FF] text-[#1D63DC]'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-[#1D63DC]'
              }`}
            >
              Campinas inteira
            </button>
            {bairrosFiltrados.map((b) => (
              <button
                key={b.bairro}
                type="button"
                role="tab"
                aria-selected={bairroSelecionado === b.bairro}
                onClick={() => {
                  setBairroSelecionado(b.bairro);
                  setVerTodosVereadoresBairro(false);
                  setVerTodosTemasBairro(false);
                }}
                className={`shrink-0 px-3.5 py-1.5 rounded-full border font-label text-[13px] font-semibold min-h-[38px] transition-all ${
                  bairroSelecionado === b.bairro
                    ? 'border-[#1D63DC] bg-[#EEF4FF] text-[#1D63DC]'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-[#1D63DC]'
                }`}
              >
                {b.bairro}{' '}
                <span className="font-mono text-[11.5px] opacity-75 tabular-nums">({b.total_pedidos})</span>
              </button>
            ))}
          </div>
        </div>

        {painelBairro && (() => {
          const vereadoresOrdenados =
            ordemVereadoresBairro === 'asc'
              ? [...painelBairro.topVereadores].reverse()
              : painelBairro.topVereadores;
          const vereadoresExibidos = verTodosVereadoresBairro
            ? vereadoresOrdenados
            : vereadoresOrdenados.slice(0, 5);

          const temasOrdenados =
            ordemTemasBairro === 'asc'
              ? [...painelBairro.topTemas].reverse()
              : painelBairro.topTemas;
          const temasExibidos = verTodosTemasBairro
            ? temasOrdenados
            : temasOrdenados.slice(0, 5);

          return (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
            <article className="bg-white border border-slate-200/90 rounded-3xl p-5 sm:p-6 shadow-sm flex flex-col gap-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-headline text-[17px] font-bold text-slate-900">
                  Quem mais apresentou pedidos · <span className="text-[#1D63DC]">{painelBairro.titulo}</span>
                </h3>
                <SourceNumber
                  to={painelBairro.sourceUrl}
                  title="Ver todos os pedidos deste local"
                  className="font-mono text-[13px] text-slate-500 shrink-0"
                  iconClassName="w-3 h-3"
                >
                  {formatNumber(painelBairro.totalPedidos)}
                </SourceNumber>
              </div>
              <div className="flex flex-col gap-3">
                {vereadoresExibidos.map((item) => {
                  const pos = painelBairro.topVereadores.findIndex((x) => x.id === item.id) + 1;
                  return (
                  <div key={item.id} className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <Link
                        to={`/vereadores/${item.id}?grupo=melhorias_bairros#propostas`}
                        className="font-body text-[14px] font-medium text-slate-800 hover:text-[#1D63DC] hover:underline flex items-baseline gap-1.5 min-w-0"
                      >
                        <span className="font-mono text-[11.5px] text-slate-400 tabular-nums shrink-0">{pos}º</span>
                        <span className="truncate">{item.nome}</span>{' '}
                        <span className="font-mono text-[11.5px] text-slate-500 shrink-0">({item.partido})</span>
                      </Link>
                      <SourceNumber
                        to={
                          bairroSelecionado === 'todos'
                            ? `/vereadores/${item.id}?grupo=melhorias_bairros#propostas`
                            : `/bairros?q=${encodeURIComponent(bairroSelecionado)}&autor=${item.id}`
                        }
                        title={`Ver pedidos de ${item.nome}`}
                        className="font-mono text-[13px] text-[#1D63DC] font-bold shrink-0"
                        iconClassName="w-3 h-3"
                      >
                        {formatNumber(item.count)}
                      </SourceNumber>
                    </div>
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#1D63DC] rounded-full"
                        style={{ width: `${Math.max((item.count / maxVereadorBairro) * 100, item.count > 0 ? 4 : 0)}%` }}
                      />
                    </div>
                  </div>
                  );
                })}
              </div>

              {painelBairro.topVereadores.length > 5 && (
                <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setVerTodosVereadoresBairro((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-blue-50 hover:bg-blue-100/80 font-label text-[13px] font-semibold text-[#1D63DC] transition-colors"
                  >
                    <span>
                      {verTodosVereadoresBairro
                        ? 'Mostrar apenas top 5'
                        : `Ver todos (${painelBairro.topVereadores.length} vereadores)`}
                    </span>
                    {verTodosVereadoresBairro ? (
                      <ChevronUp className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </button>

                  {verTodosVereadoresBairro && (
                    <button
                      type="button"
                      onClick={() => setOrdemVereadoresBairro((o) => (o === 'desc' ? 'asc' : 'desc'))}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-slate-200 bg-white hover:border-slate-400 font-label text-[12px] text-slate-600 transition-colors"
                    >
                      <ArrowUpDown className="w-3.5 h-3.5" />
                      <span>{ordemVereadoresBairro === 'desc' ? 'Maior → menor' : 'Menor → maior'}</span>
                    </button>
                  )}
                </div>
              )}
            </article>

            <article className="bg-white border border-slate-200/90 rounded-3xl p-5 sm:p-6 shadow-sm flex flex-col gap-4">
              <h3 className="font-headline text-[17px] font-bold text-slate-900">
                Assuntos mais pedidos · <span className="text-[#D95D0D]">{painelBairro.titulo}</span>
              </h3>
              <div className="flex flex-col gap-3">
                {temasExibidos.map((t) => {
                  const pos = painelBairro.topTemas.findIndex((x) => x.slug === t.slug) + 1;
                  return (
                  <div key={t.slug} className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <Link
                        to={
                          bairroSelecionado === 'todos'
                            ? `/projetos?grupo=melhorias_bairros&tema=${t.slug}`
                            : `/projetos?grupo=melhorias_bairros&bairro=${encodeURIComponent(bairroSelecionado)}&tema=${t.slug}`
                        }
                        className="font-body text-[14px] text-slate-800 hover:text-[#D95D0D] hover:underline flex items-baseline gap-1.5 min-w-0"
                      >
                        <span className="font-mono text-[11.5px] text-slate-400 tabular-nums shrink-0">{pos}º</span>
                        <span className="truncate">{temaLabel(t.slug)}</span>
                      </Link>
                      <SourceNumber
                        to={
                          bairroSelecionado === 'todos'
                            ? `/projetos?grupo=melhorias_bairros&tema=${t.slug}`
                            : `/projetos?grupo=melhorias_bairros&bairro=${encodeURIComponent(bairroSelecionado)}&tema=${t.slug}`
                        }
                        title="Ver propostas deste assunto"
                        className="font-mono text-[13px] font-bold text-slate-900 shrink-0"
                        iconClassName="w-3 h-3"
                      >
                        {formatNumber(t.count)}
                      </SourceNumber>
                    </div>
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#D95D0D] rounded-full"
                        style={{ width: `${Math.max((t.count / maxTemaBairro) * 100, t.count > 0 ? 4 : 0)}%` }}
                      />
                    </div>
                  </div>
                  );
                })}
              </div>

              {painelBairro.topTemas.length > 5 && (
                <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setVerTodosTemasBairro((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-orange-50 hover:bg-orange-100/80 font-label text-[13px] font-semibold text-[#D95D0D] transition-colors"
                  >
                    <span>
                      {verTodosTemasBairro
                        ? 'Mostrar apenas top 5'
                        : `Ver todos (${painelBairro.topTemas.length} assuntos)`}
                    </span>
                    {verTodosTemasBairro ? (
                      <ChevronUp className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </button>

                  {verTodosTemasBairro && (
                    <button
                      type="button"
                      onClick={() => setOrdemTemasBairro((o) => (o === 'desc' ? 'asc' : 'desc'))}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-slate-200 bg-white hover:border-slate-400 font-label text-[12px] text-slate-600 transition-colors"
                    >
                      <ArrowUpDown className="w-3.5 h-3.5" />
                      <span>{ordemTemasBairro === 'desc' ? 'Maior → menor' : 'Menor → maior'}</span>
                    </button>
                  )}
                </div>
              )}
            </article>
          </div>
          );
        })()}
      </section>

      {/* 5. MESMO TIPO DE PEDIDO REPETIDO PARA A MESMA RUA */}
      <section
        id="ruas"
        aria-labelledby="ruas-heading"
        className="flex flex-col gap-5 pt-8 border-t border-slate-200/80"
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="flex flex-col gap-1">
            <span className="font-label text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500">
              Cruzamento por endereço e serviço
            </span>
            <h2 id="ruas-heading" className="font-headline text-[26px] sm:text-[32px] leading-tight font-bold text-slate-950 flex items-center gap-2">
              <Repeat2 className="w-6 h-6 text-[#D95D0D] shrink-0" />
              <span>Mesmo tipo de pedido voltando para a mesma rua</span>
            </h2>
            <p className="font-body text-[15px] text-slate-600 max-w-2xl">
              Cruzamento de rua + tipo de serviço nos pedidos de 2025 e 2026, com a contagem exata e todas as datas.
            </p>
          </div>
          <Link
            to="/bairros"
            className="inline-flex items-center gap-1.5 font-label text-[14px] font-bold text-[#1D63DC] hover:underline shrink-0"
          >
            <span>Ver todos os {formatNumber(kpis.total_pares_repetidos ?? 0)} casos</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <AvisoPedidoRepetido />

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
          {(resumo.pedidos_repetidos_destaque ?? []).slice(0, 6).map((grupo) => (
            <PedidoRepetidoCard key={grupo.id} grupo={grupo} />
          ))}
        </div>
      </section>

      {/* 6. VOTAÇÕES RECENTES SEM UNANIMIDADE */}
      <section
        aria-labelledby="votacoes-destaque-heading"
        className="flex flex-col gap-5 pt-8 border-t border-slate-200/80"
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="flex flex-col gap-1">
            <span className="font-label text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500">
              Plenário
            </span>
            <h2 id="votacoes-destaque-heading" className="font-headline text-[26px] sm:text-[32px] leading-tight font-bold text-slate-950 flex items-center gap-2">
              <Scale className="w-6 h-6 text-[#227C4D] shrink-0" />
              <span>Votações recentes com voto contrário ou abstenção</span>
            </h2>
            <p className="font-body text-[15px] text-slate-600 max-w-2xl">
              Placar oficial, texto registrado pela Câmara e lista de vereadores presentes na hora da votação.
            </p>
          </div>
          <Link
            to="/votacoes"
            className="inline-flex items-center gap-1.5 font-label text-[14px] font-bold text-[#1D63DC] hover:underline shrink-0"
          >
            <span>Todas as {formatNumber(kpis.total_votacoes)} votações</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {resumo.votacoes_destaque.slice(0, 4).map((v) => (
            <VotacaoCard key={v.id} votacao={v} vereadoresMap={vereadoresMap} />
          ))}
        </div>
      </section>

      {/* NOTA FINAL SOBRE FONTES OFICIAIS */}
      <section className="bg-slate-50 border border-slate-200/90 rounded-3xl p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-2xl bg-white shadow-sm flex items-center justify-center shrink-0 text-slate-700">
            <Calendar className="w-5 h-5" />
          </div>
          <div className="flex flex-col gap-1">
            <h3 className="font-title text-[16px] font-bold text-slate-900">De onde vêm estes números</h3>
            <p className="font-body text-[13.5px] text-slate-600 max-w-3xl leading-relaxed">
              Todos os dados desta página vêm da API pública do SAPL da Câmara Municipal de Campinas. Este site não dá notas, não faz ranking subjetivo e não publica opiniões: apenas organiza os registros oficiais em linguagem simples, com link discreto para a fonte oficial do SAPL em cada página.
            </p>
          </div>
        </div>
        <a
          href={saplLinks.home}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full border border-slate-200 bg-white font-label text-[13.5px] font-semibold text-slate-800 hover:border-slate-400 shadow-sm shrink-0 transition-colors"
        >
          <ExternalLink className="w-4 h-4" />
          <span>Abrir SAPL oficial</span>
        </a>
      </section>
    </div>
  );
}
