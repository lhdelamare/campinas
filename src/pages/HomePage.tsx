import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  ExternalLink,
  MapPin,
  Repeat2,
  Scale,
  Search,
  Users,
} from 'lucide-react';
import { loadIndex, loadResumo, loadVereadores } from '../lib/dataLoader';
import { formatDate, formatDateTime, formatNumber, formatPercent, normalizeText, temaLabel } from '../lib/format';
import { SAPL_TIPO, saplLinks } from '../lib/saplLinks';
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
      return {
        titulo: 'Campinas inteira',
        totalPedidos: resumo.kpis.total_requerimentos,
        sourceUrl: saplLinks.materiasPorTipo(SAPL_TIPO.IND),
        topVereadores: resumo.top_propositores.slice(0, 5).map((p) => {
          const full = vereadoresMap.get(p.id);
          return {
            id: p.id,
            autor_id: full?.autor_id ?? null,
            nome: p.nome,
            partido: p.partido,
            count: p.requerimentos,
          };
        }),
        topTemas: resumo.temas
          .filter((t) => t.slug !== 'outros')
          .sort((a, b) => b.total_materias - a.total_materias)
          .slice(0, 5)
          .map((t) => ({ slug: t.slug, count: t.total_materias })),
      };
    }
    const found = resumo.bairros.find((b) => b.bairro === bairroSelecionado);
    if (!found) return null;
    return {
      titulo: found.bairro,
      totalPedidos: found.total_pedidos,
      sourceUrl: saplLinks.materiasPorEmenta(found.bairro, SAPL_TIPO.IND),
      topVereadores: found.top_vereadores.map((tv) => ({
        ...tv,
        autor_id: vereadoresMap.get(tv.id)?.autor_id ?? null,
      })),
      topTemas: found.top_temas,
    };
  }, [resumo, bairroSelecionado, vereadoresMap]);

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
              Toque em qualquer número para abrir a fonte oficial no SAPL.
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
              href={saplLinks.materiasTodas}
              title="Conferir todas as propostas no SAPL oficial"
              className="font-headline text-[34px] sm:text-[42px] leading-none font-bold text-white w-fit"
              iconClassName="w-5 h-5 text-emerald-300"
            >
              {formatNumber(kpis.total_materias)} propostas
            </SourceNumber>
            <p className="font-body text-[14.5px] text-slate-300 max-w-xl leading-relaxed mt-1">
              Registradas pelos{' '}
              <SourceNumber
                href={saplLinks.parlamentares}
                className="text-emerald-300 font-semibold"
                iconClassName="w-3.5 h-3.5"
              >
                {kpis.vereadores_ativos} vereadores
              </SourceNumber>{' '}
              durante{' '}
              <SourceNumber
                href={saplLinks.sessoesGestao}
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
                href={saplLinks.presencaRelatorio}
                title="Abrir relatório oficial de presenças no SAPL"
                className="font-headline text-[26px] font-bold text-emerald-300"
                iconClassName="w-4 h-4"
              >
                {formatPercent(kpis.media_presenca_pct)}
              </SourceNumber>
              <SourceNumber
                href={saplLinks.sessoesGestao}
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
                href={saplLinks.sessoesGestao}
                title="Abrir sessões e votações no SAPL"
                className="font-headline text-[26px] font-bold text-white"
                iconClassName="w-4 h-4"
              >
                {formatNumber(kpis.total_votacoes)}
              </SourceNumber>
              <SourceNumber
                href={saplLinks.sessoesGestao}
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
              Em ordem alfabética. Toque em qualquer linha do crachá para ler as propostas daquele grupo, ou em qualquer número para abrir a fonte oficial no SAPL.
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
              onClick={() => setBairroSelecionado('todos')}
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
                onClick={() => setBairroSelecionado(b.bairro)}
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

        {painelBairro && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <article className="bg-white border border-slate-200/90 rounded-3xl p-5 sm:p-6 shadow-sm flex flex-col gap-4">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="font-headline text-[17px] font-bold text-slate-900">
                  Quem mais apresentou pedidos · <span className="text-[#1D63DC]">{painelBairro.titulo}</span>
                </h3>
                <SourceNumber
                  href={painelBairro.sourceUrl}
                  title="Conferir pedidos deste bairro no SAPL"
                  className="font-mono text-[13px] text-slate-500 shrink-0"
                  iconClassName="w-3 h-3"
                >
                  {formatNumber(painelBairro.totalPedidos)}
                </SourceNumber>
              </div>
              <div className="flex flex-col gap-3">
                {painelBairro.topVereadores.map((item) => (
                  <div key={item.id} className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <Link
                        to={`/vereadores/${item.id}?grupo=melhorias_bairros#propostas`}
                        className="font-body text-[14px] font-medium text-slate-800 hover:text-[#1D63DC] hover:underline"
                      >
                        {item.nome}{' '}
                        <span className="font-mono text-[11.5px] text-slate-500">({item.partido})</span>
                      </Link>
                      <SourceNumber
                        href={saplLinks.parlamentarPorTipo(item.autor_id, item.id, SAPL_TIPO.IND)}
                        title={`Ver pedidos de ${item.nome} no SAPL`}
                        className="font-mono text-[13px] text-[#1D63DC] font-bold"
                        iconClassName="w-3 h-3"
                      >
                        {formatNumber(item.count)}
                      </SourceNumber>
                    </div>
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#1D63DC] rounded-full"
                        style={{ width: `${Math.max((item.count / maxVereadorBairro) * 100, 6)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </article>

            <article className="bg-white border border-slate-200/90 rounded-3xl p-5 sm:p-6 shadow-sm flex flex-col gap-4">
              <h3 className="font-headline text-[17px] font-bold text-slate-900">
                Assuntos mais pedidos · <span className="text-[#D95D0D]">{painelBairro.titulo}</span>
              </h3>
              <div className="flex flex-col gap-3">
                {painelBairro.topTemas.map((t) => (
                  <div key={t.slug} className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <Link
                        to={
                          bairroSelecionado === 'todos'
                            ? `/projetos?grupo=melhorias_bairros&tema=${t.slug}`
                            : `/projetos?grupo=melhorias_bairros&bairro=${encodeURIComponent(bairroSelecionado)}&tema=${t.slug}`
                        }
                        className="font-body text-[14px] text-slate-800 hover:text-[#D95D0D] hover:underline"
                      >
                        {temaLabel(t.slug)}
                      </Link>
                      <SourceNumber
                        href={painelBairro.sourceUrl}
                        title="Conferir no SAPL oficial"
                        className="font-mono text-[13px] font-bold text-slate-900"
                        iconClassName="w-3 h-3"
                      >
                        {formatNumber(t.count)}
                      </SourceNumber>
                    </div>
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#D95D0D] rounded-full"
                        style={{ width: `${Math.max((t.count / maxTemaBairro) * 100, 6)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </article>
          </div>
        )}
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
              Todos os dados desta página vêm da API pública do SAPL da Câmara Municipal de Campinas. Este site não dá notas, não faz ranking subjetivo e não publica opiniões: apenas organiza os registros oficiais em linguagem simples, com link direto para a fonte em cada número.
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
