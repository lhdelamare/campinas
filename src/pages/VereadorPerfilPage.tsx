import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Calendar,
  ExternalLink,
  FileText,
  Info,
  Mail,
  MapPin,
  Phone,
  Search,
} from 'lucide-react';
import {
  loadGrupoPropostas,
  loadResumo,
  loadSessoes,
  loadVereadores,
  loadVotacoes,
} from '../lib/dataLoader';
import {
  formatCurrencyCompact,
  formatDate,
  formatMonth,
  formatNumber,
  formatPercent,
  normalizeText,
  situacaoMeta,
  temaLabel,
  tipoSimples,
} from '../lib/format';
import { GRUPOS_VISUAL, partyHeaderBg } from '../lib/grupoColors';
import { trackMetaCustom } from '../lib/metaPixel';
import type { GrupoSlug, PropostaItem, ResumoData, Sessao, Vereador, Votacao } from '../types/dados';
import { Avatar } from '../components/Avatar';
import { Badge } from '../components/Badge';
import { RegraClassificacaoBox } from '../components/RegraClassificacaoBox';
import { SourceNumber } from '../components/SourceNumber';
import { VereadorGastosSection } from '../components/VereadorGastosSection';
import { VotacaoCard } from '../components/VotacaoCard';

type VoteFilter = 'sim' | 'contrario' | 'abstencao' | 'declarados' | 'presente' | 'ausente';

const VALID_GRUPOS: GrupoSlug[] = [
  'melhorias_bairros',
  'perguntas_cobrancas',
  'homenagens',
  'propostas_lei',
  'outros',
];

export function VereadorPerfilPage() {
  const { id } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const parlId = Number(id);

  const grupoParam = searchParams.get('grupo') as GrupoSlug | null;
  const activeGrupo: GrupoSlug =
    grupoParam && VALID_GRUPOS.includes(grupoParam) ? grupoParam : 'melhorias_bairros';

  const [resumo, setResumo] = useState<ResumoData | null>(null);
  const [vereadores, setVereadores] = useState<Vereador[]>([]);
  const [sessoes, setSessoes] = useState<Sessao[]>([]);
  const [votacoes, setVotacoes] = useState<Votacao[]>([]);
  const [grupoItems, setGrupoItems] = useState<PropostaItem[]>([]);
  const [loadingGrupo, setLoadingGrupo] = useState(false);
  const [loading, setLoading] = useState(true);

  const [voteFilter, setVoteFilter] = useState<VoteFilter>('declarados');
  const [voteLimit, setVoteLimit] = useState(8);
  const [propSearch, setPropSearch] = useState('');
  const [propLimit, setPropLimit] = useState(15);
  const [showAllSessions, setShowAllSessions] = useState(false);

  useEffect(() => {
    if (!window.location.hash) window.scrollTo(0, 0);
    setLoading(true);
    Promise.all([loadResumo(), loadVereadores(), loadSessoes(), loadVotacoes()])
      .then(([r, v, s, vot]) => {
        setResumo(r);
        setVereadores(v);
        setSessoes(s);
        setVotacoes(vot);
      })
      .finally(() => setLoading(false));
  }, [parlId]);

  useEffect(() => {
    if (loading) return;
    const hash = window.location.hash.replace('#', '');
    if (!hash) return;
    const el = document.getElementById(hash);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [loading, parlId]);

  useEffect(() => {
    let cancelled = false;
    setLoadingGrupo(true);
    loadGrupoPropostas(activeGrupo)
      .then((items) => {
        if (!cancelled) setGrupoItems(items);
      })
      .finally(() => {
        if (!cancelled) setLoadingGrupo(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeGrupo]);

  const selectGrupo = (g: GrupoSlug) => {
    const next = new URLSearchParams(searchParams);
    next.set('grupo', g);
    setSearchParams(next, { replace: true });
    setPropLimit(15);
  };

  const vereadoresMap = useMemo(() => new Map(vereadores.map((v) => [v.id, v])), [vereadores]);
  const vereador = vereadoresMap.get(parlId);

  useEffect(() => {
    if (!vereador) return;
    document.title = `${vereador.nome} (${vereador.partido}) — Radar Político Campinas`;
    trackMetaCustom('VereadorView', {
      vereador_id: vereador.id,
      vereador_nome: vereador.nome,
      partido: vereador.partido,
      ativo: vereador.ativo,
    });
  }, [vereador]);

  const sessoesOrdinarias = useMemo(() => {
    return sessoes
      .filter((s) => s.tipo === 'Ordinária' && (s.presentes_sessao.length > 0 || s.presentes_ordem_dia.length > 0))
      .map((s) => {
        const naAbertura = s.presentes_sessao.includes(parlId);
        const naOd = s.presentes_ordem_dia.includes(parlId);
        const just = s.justificativas.find((j) => j.parlamentar_id === parlId);
        let status: 'presente' | 'parcial' | 'justificado' | 'ausente' = 'ausente';
        if (naAbertura && naOd) status = 'presente';
        else if (naAbertura || naOd) status = 'parcial';
        else if (just) status = 'justificado';
        return { sessao: s, naOd, just, status };
      });
  }, [sessoes, parlId]);

  const votacoesFiltradas = useMemo(() => {
    const sim = votacoes.filter((v) => (v.votos_sim_ids ?? []).includes(parlId));
    const contrarios = votacoes.filter((v) => v.votos_contrarios_ids.includes(parlId));
    const abstencoes = votacoes.filter((v) => v.abstencoes_ids.includes(parlId));
    const declarados = votacoes.filter(
      (v) => v.votos_contrarios_ids.includes(parlId) || v.abstencoes_ids.includes(parlId),
    );
    const presentes = votacoes.filter((v) => v.presentes_ordem_dia_ids.includes(parlId));
    const ausentes = votacoes.filter((v) => !v.presentes_ordem_dia_ids.includes(parlId));

    const map: Record<VoteFilter, Votacao[]> = {
      sim,
      contrario: contrarios,
      abstencao: abstencoes,
      declarados,
      presente: presentes,
      ausente: ausentes,
    };
    return {
      counts: {
        sim: sim.length,
        contrario: contrarios.length,
        abstencao: abstencoes.length,
        declarados: declarados.length,
        presente: presentes.length,
        ausente: ausentes.length,
      },
      items: map[voteFilter],
    };
  }, [votacoes, parlId, voteFilter]);

  const propostasDoGrupo = useMemo(() => {
    const q = normalizeText(propSearch);
    return grupoItems.filter((item) => {
      if (!item.autores_parl_ids.includes(parlId)) return false;
      if (q) {
        const hay = normalizeText(`${item.titulo} ${item.ementa} ${item.bairro ?? ''} ${item.tipo}`);
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [grupoItems, parlId, propSearch]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 lg:px-6 py-12">
        <div className="animate-pulse grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-3 h-80 bg-slate-100 rounded-[26px]" />
          <div className="lg:col-span-9 h-96 bg-slate-100 rounded-3xl" />
        </div>
      </div>
    );
  }

  if (!vereador) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center flex flex-col items-center gap-4">
        <h1 className="font-headline text-headline-md text-slate-900">Vereador não encontrado</h1>
        <Link
          to="/vereadores"
          className="px-5 py-2.5 rounded-full bg-slate-900 text-white font-label text-label-md hover:bg-slate-800"
        >
          Voltar para a lista de vereadores
        </Link>
      </div>
    );
  }

  const gruposInfo = resumo?.grupos ?? [];
  const activeGrupoMeta = gruposInfo.find((g) => g.slug === activeGrupo);
  const activeVis = GRUPOS_VISUAL[activeGrupo];

  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-6 py-6 lg:py-10">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* COLUNA ESQUERDA: CRACHÁ DE IDENTIDADE */}
        <aside className="lg:col-span-3 lg:sticky lg:top-24 flex flex-col gap-5">
          <Link
            to="/vereadores"
            className="inline-flex items-center gap-1.5 font-label text-label-md font-semibold text-blue-700 hover:underline w-fit"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Todos os vereadores</span>
          </Link>

          <section className="bg-white border border-slate-200/90 rounded-[26px] overflow-hidden shadow-[0_2px_14px_rgba(15,23,42,0.05)] flex flex-col">
            {/* Topo colorido estilo crachá */}
            <div
              className="px-5 pt-3.5 pb-5 flex flex-col gap-3.5"
              style={{ backgroundColor: partyHeaderBg(vereador.partido) }}
            >
              <div className="flex justify-center">
                <span
                  aria-hidden="true"
                  className="w-11 h-1.5 rounded-full bg-white/90 shadow-inner border border-slate-900/5"
                />
              </div>

              <div className="flex items-center lg:flex-col lg:items-start gap-3.5">
                <div className="rounded-full p-[3px] bg-white shadow-sm shrink-0">
                  <Avatar src={vereador.foto} name={vereador.nome} size="xl" />
                </div>
                <div className="flex flex-col gap-1 min-w-0">
                  <h1 className="font-headline text-headline-md font-bold text-slate-950 leading-tight">
                    {vereador.nome}
                  </h1>
                  <p className="font-body text-body-sm text-slate-600">{vereador.nome_completo}</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-slate-950 text-white font-label text-[11px] font-bold tracking-wide uppercase">
                  {vereador.partido}
                </span>
                <Badge variant={vereador.ativo ? 'success' : 'neutral'}>
                  {vereador.ativo ? 'Em exercício' : 'Afastado / Licenciado'}
                </Badge>
                {vereador.cargo_mesa && (
                  <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-white/95 border border-slate-200/80 text-slate-800 font-label text-[11px] font-semibold">
                    {vereador.cargo_mesa}
                  </span>
                )}
              </div>
            </div>

            <div className="p-5 flex flex-col gap-2.5 text-body-sm">
              {vereador.email && (
                <div className="flex items-start gap-2">
                  <Mail className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                  <a
                    href={`mailto:${vereador.email}`}
                    className="font-mono text-[12px] text-slate-700 break-all hover:text-blue-700 hover:underline"
                  >
                    {vereador.email}
                  </a>
                </div>
              )}
              {vereador.telefone && (
                <div className="flex items-center gap-2">
                  <Phone className="w-4 h-4 text-slate-400 shrink-0" />
                  <span className="font-mono text-[12px] text-slate-700">{vereador.telefone}</span>
                </div>
              )}
              <a
                href={vereador.url_sapl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 font-label text-label-sm font-semibold text-slate-600 hover:text-blue-700 hover:underline pt-2 border-t border-slate-100 mt-1"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Fonte oficial (SAPL)</span>
              </a>
            </div>
          </section>

          <nav aria-label="Seções do perfil" className="hidden lg:flex flex-col gap-1">
            {[
              { href: '#resumo', label: 'Resumo dos números' },
              { href: '#gastos', label: 'Gastos e salário' },
              { href: '#propostas', label: 'Propostas por grupo' },
              { href: '#presenca', label: 'Presença nas reuniões' },
              { href: '#votacoes', label: 'Como votou' },
              { href: '#comissoes', label: 'Comissões e bio oficial' },
            ].map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="px-3.5 py-2 rounded-full hover:bg-slate-100 text-slate-600 hover:text-slate-950 font-label text-label-md transition-colors"
              >
                {item.label}
              </a>
            ))}
          </nav>
        </aside>

        {/* CONTEÚDO PRINCIPAL */}
        <div className="lg:col-span-9 flex flex-col gap-10 min-w-0">
          {/* 1. RESUMO DOS NÚMEROS */}
          <section id="resumo" className="flex flex-col gap-4">
            <div className="pb-3 border-b border-slate-200/80">
              <h2 className="font-headline text-headline-lg-mobile lg:text-headline-lg font-bold tracking-tight text-slate-950">
                Dados oficiais no mandato atual
              </h2>
              <p className="font-body text-body-md text-slate-600">
                Toque em qualquer indicador para navegar diretamente para os registros detalhados abaixo.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
              <article className="bg-slate-50/90 border border-slate-200/80 rounded-3xl p-5 flex flex-col justify-between gap-2.5">
                <span className="font-label text-[11px] uppercase tracking-wider text-slate-500">
                  Presença nas reuniões
                </span>
                <SourceNumber
                  href="#presenca"
                  title="Ver detalhamento mensal e reunião por reunião"
                  className="font-headline text-headline-lg font-bold text-slate-950 w-fit"
                >
                  {formatPercent(vereador.presenca.taxa_ordem_dia_pct)}
                </SourceNumber>
                <div className="font-body text-[12px] text-slate-600 space-y-0.5">
                  <div>
                    Hora da votação (Ordem do Dia):{' '}
                    <SourceNumber
                      href="#presenca"
                      className="font-mono font-bold text-slate-900"
                      iconClassName="w-3 h-3"
                    >
                      {vereador.presenca.presente_ordem_dia}/{vereador.presenca.sessoes_ordem_dia_total ?? vereador.presenca.sessoes_total}
                    </SourceNumber>
                  </div>
                  <div>
                    Abertura da reunião:{' '}
                    <SourceNumber
                      href="#presenca"
                      className="font-mono font-bold text-slate-900"
                      iconClassName="w-3 h-3"
                    >
                      {vereador.presenca.presente_abertura}/{vereador.presenca.sessoes_total} (
                      {formatPercent(vereador.presenca.taxa_abertura_pct ?? vereador.presenca.taxa_pct)})
                    </SourceNumber>
                  </div>
                </div>
              </article>

              <article className="bg-blue-50/60 border border-blue-200/70 rounded-3xl p-5 flex flex-col justify-between gap-2.5">
                <span className="font-label text-[11px] uppercase tracking-wider text-blue-800/80">
                  Total de propostas apresentadas
                </span>
                <SourceNumber
                  href="#propostas"
                  title={`Ver propostas apresentadas por ${vereador.nome}`}
                  className="font-headline text-headline-lg font-bold text-blue-700 w-fit"
                >
                  {formatNumber(vereador.producao.total_materias)}
                </SourceNumber>
                <p className="font-body text-[12px] text-slate-600">
                  2025: <strong className="text-slate-900">{formatNumber(vereador.producao.por_ano['2025'] ?? 0)}</strong> · 2026:{' '}
                  <strong className="text-slate-900">{formatNumber(vereador.producao.por_ano['2026'] ?? 0)}</strong>
                </p>
              </article>

              <article className="bg-rose-50/50 border border-rose-200/70 rounded-3xl p-5 flex flex-col justify-between gap-2.5">
                <span className="font-label text-[11px] uppercase tracking-wider text-rose-900/70">
                  Votos contra e abstenções
                </span>
                <div className="flex flex-wrap items-baseline gap-2">
                  <SourceNumber
                    href="#votacoes"
                    title="Ver votações abaixo"
                    className="font-headline text-headline-md font-bold text-rose-700"
                    iconClassName="w-3.5 h-3.5"
                  >
                    {vereador.votacoes.votos_contrarios_declarados} contra
                  </SourceNumber>
                  <span className="text-slate-300">·</span>
                  <SourceNumber
                    href="#votacoes"
                    title="Ver abstenções abaixo"
                    className="font-headline text-headline-md font-bold text-amber-700"
                    iconClassName="w-3.5 h-3.5"
                  >
                    {vereador.votacoes.abstencoes_declaradas} abst.
                  </SourceNumber>
                </div>
                <p className="font-body text-[12px] text-slate-600">
                  Presente na hora da votação em{' '}
                  <SourceNumber
                    href="#votacoes"
                    className="font-mono font-bold text-slate-900"
                    iconClassName="w-3 h-3"
                  >
                    {formatNumber(vereador.votacoes.presente_ordem_dia_votacoes)}
                  </SourceNumber>{' '}
                  votações
                </p>
              </article>

              {vereador.gastos && (
                <article className="bg-emerald-50/70 border border-emerald-200/80 rounded-3xl p-5 flex flex-col justify-between gap-2.5">
                  <span className="font-label text-[11px] uppercase tracking-wider text-emerald-900/80">
                    Gastos no mandato
                  </span>
                  <SourceNumber
                    href="#gastos"
                    title={`Ver gastos de gabinete e salário de ${vereador.nome}`}
                    className="font-headline text-headline-md font-bold text-emerald-800 w-fit"
                  >
                    {formatCurrencyCompact(vereador.gastos.total_geral)}
                  </SourceNumber>
                  <p className="font-body text-[12px] text-slate-600">
                    {vereador.gastos.posicao_ativos !== null ? (
                      <>
                        <strong className="text-slate-900">#{vereador.gastos.posicao_ativos}º</strong> no ranking ·{' '}
                      </>
                    ) : null}
                    <Link to="/gastos" className="text-emerald-800 font-semibold hover:underline">
                      Ver ranking
                    </Link>
                  </p>
                </article>
              )}
            </div>
          </section>

          {/* 2. GASTOS DE GABINETE E SALÁRIO */}
          <VereadorGastosSection vereador={vereador} />

          {/* 3. PROPOSTAS CLASSIFICADAS NOS 5 GRUPOS */}
          <section id="propostas" className="flex flex-col gap-4">
            <div className="flex flex-col gap-1">
              <h2 className="font-headline text-headline-md font-bold text-slate-950">
                O que {vereador.nome} apresentou (por grupo)
              </h2>
              <p className="font-body text-body-sm text-slate-600">
                Toque em qualquer um dos 5 grupos abaixo para abrir e ler proposta por proposta. A soma dos 5 grupos é
                exatamente o total oficial ({formatNumber(vereador.producao.total_materias)}).
              </p>
            </div>

            {/* 5 cards coloridos por grupo (padrão Homenagem ou Trabalho) */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
              {gruposInfo.map((g) => {
                const count = vereador.producao.grupos?.[g.slug] ?? 0;
                const active = activeGrupo === g.slug;
                const vis = GRUPOS_VISUAL[g.slug];
                const pct =
                  vereador.producao.total_materias > 0
                    ? (count / vereador.producao.total_materias) * 100
                    : 0;
                return (
                  <button
                    key={g.slug}
                    type="button"
                    onClick={() => selectGrupo(g.slug)}
                    aria-pressed={active}
                    style={{
                      backgroundColor: active ? vis.bgSoft : '#FFFFFF',
                      borderColor: active ? vis.barColor : '#E2E8F0',
                    }}
                    className={`text-left p-3.5 rounded-2xl border-2 flex flex-col justify-between gap-2.5 transition-all min-h-[104px] ${
                      active ? 'shadow-sm' : 'hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0 mt-1"
                        style={{ backgroundColor: vis.dotColor }}
                        aria-hidden="true"
                      />
                      <span className="font-label text-[13px] font-semibold text-slate-900 leading-snug">
                        {g.titulo}
                      </span>
                    </div>
                    <div className="flex items-baseline justify-between gap-1">
                      <span
                        className="font-headline text-headline-sm font-bold tabular-nums"
                        style={{ color: active ? vis.textColor : '#0F172A' }}
                      >
                        {formatNumber(count)}
                      </span>
                      <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                        {formatPercent(pct)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {gruposInfo.length > 0 && <RegraClassificacaoBox grupos={gruposInfo} />}

            {/* Barra de busca e título do grupo aberto */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
              <div>
                <h3 className="font-headline text-title-lg font-bold text-slate-950 flex items-center gap-2">
                  <span
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{ backgroundColor: activeVis.dotColor }}
                    aria-hidden="true"
                  />
                  <span>{activeGrupoMeta?.titulo}</span>
                  <span
                    className="font-mono text-mono-md tabular-nums"
                    style={{ color: activeVis.textColor }}
                  >
                    ({formatNumber(propostasDoGrupo.length)})
                  </span>
                </h3>
                {activeGrupoMeta && (
                  <p className="font-body text-body-sm text-slate-600 mt-0.5">{activeGrupoMeta.resumo}</p>
                )}
              </div>

              <div className="flex items-center bg-slate-100/90 border border-transparent rounded-full px-3.5 py-2 focus-within:bg-white focus-within:border-slate-300 w-full sm:w-64 shrink-0 transition-all">
                <Search className="w-4 h-4 text-slate-400 shrink-0" />
                <input
                  type="search"
                  value={propSearch}
                  onChange={(e) => {
                    setPropSearch(e.target.value);
                    setPropLimit(15);
                  }}
                  placeholder="Filtrar neste grupo..."
                  className="w-full bg-transparent border-0 pl-2 font-body text-body-sm text-slate-900 placeholder:text-slate-500 focus:outline-none"
                />
              </div>
            </div>

            {/* Lista proposta por proposta */}
            {loadingGrupo ? (
              <div className="bg-slate-50 border border-slate-200/80 rounded-3xl p-8 text-center font-body text-body-md text-slate-500">
                Carregando propostas deste grupo...
              </div>
            ) : (
              <div className="bg-white border border-slate-200/90 rounded-3xl divide-y divide-slate-100 overflow-hidden shadow-[0_2px_12px_rgba(15,23,42,0.03)]">
                {propostasDoGrupo.length === 0 ? (
                  <div className="p-8 text-center font-body text-body-md text-slate-500">
                    Nenhuma proposta encontrada neste grupo para {vereador.nome}.
                  </div>
                ) : (
                  propostasDoGrupo.slice(0, propLimit).map((item) => {
                    const sit = situacaoMeta(item.situacao);
                    const tSimp = tipoSimples(item.sigla);
                    return (
                      <article
                        key={item.id}
                        className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                      >
                        <div className="flex flex-col gap-1.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-mono-sm font-mono text-slate-500">
                            <span
                              className="font-label font-semibold"
                              style={{ color: activeVis.textColor }}
                            >
                              {tSimp.label}
                            </span>
                            <span className="text-slate-300">·</span>
                            <span>{formatDate(item.data)}</span>
                            <span className="text-slate-300">·</span>
                            <span className="font-label text-slate-600">{temaLabel(item.tema)}</span>
                            {item.bairro && (
                              <>
                                <span className="text-slate-300">·</span>
                                <span className="text-blue-700 font-label inline-flex items-center gap-0.5">
                                  <MapPin className="w-3 h-3" />
                                  {item.bairro}
                                </span>
                              </>
                            )}
                          </div>
                          <h4 className="font-headline text-title-md font-semibold text-slate-900">
                            <Link
                              to={`/propostas/${item.id}?grupo=${activeGrupo}`}
                              className="hover:text-blue-700 hover:underline"
                            >
                              {item.titulo}
                            </Link>
                          </h4>
                          <p className="font-body text-body-sm text-slate-600 leading-relaxed">{item.ementa}</p>
                          <div className="flex flex-wrap items-center gap-3.5 pt-1">
                            <Link
                              to={`/propostas/${item.id}?grupo=${activeGrupo}`}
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
                                Documento PDF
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

            {propostasDoGrupo.length > propLimit && (
              <button
                type="button"
                onClick={() => setPropLimit((l) => l + 20)}
                className="self-center px-6 py-2.5 rounded-full border border-slate-200 bg-white hover:border-slate-400 hover:bg-slate-50 font-label text-label-md text-slate-800 transition-colors"
              >
                Carregar mais ({propostasDoGrupo.length - propLimit} restantes neste grupo)
              </button>
            )}
          </section>

          {/* 3. PRESENÇA NAS REUNIÕES */}
          <section
            id="presenca"
            className="bg-white border border-slate-200/90 rounded-3xl p-5 sm:p-6 flex flex-col gap-5 shadow-[0_2px_12px_rgba(15,23,42,0.03)]"
          >
            <div>
              <h2 className="font-headline text-headline-md font-bold text-slate-950 flex items-center gap-2">
                <Calendar className="w-5 h-5 text-slate-700" />
                Presença nas reuniões oficiais (2025–2026)
              </h2>
              <p className="font-body text-body-sm text-slate-600 mt-1">
                Abertura:{' '}
                <SourceNumber
                  to="/sessoes?aba=presenca"
                  className="font-semibold text-slate-900"
                  iconClassName="w-3 h-3"
                >
                  {vereador.presenca.presente_abertura}/{vereador.presenca.sessoes_total} (
                  {formatPercent(vereador.presenca.taxa_abertura_pct ?? 0)})
                </SourceNumber>{' '}
                · Hora da votação (Ordem do Dia):{' '}
                <SourceNumber
                  to="/sessoes?aba=presenca"
                  className="font-semibold text-slate-900"
                  iconClassName="w-3 h-3"
                >
                  {vereador.presenca.presente_ordem_dia}/{vereador.presenca.sessoes_ordem_dia_total ?? vereador.presenca.sessoes_total} (
                  {formatPercent(vereador.presenca.taxa_ordem_dia_pct)})
                </SourceNumber>{' '}
                · Justificativas cadastradas no SAPL:{' '}
                <strong className="font-semibold text-slate-900">
                  {vereador.presenca.justificativas_registradas} reuniões
                </strong>
                .
              </p>
              <p className="font-body text-[12px] text-slate-500 mt-1">
                Nota: justificativas de ausência lidas em plenário e registradas apenas na Ata em PDF podem não aparecer
                cadastradas nessa contagem do SAPL.
              </p>
            </div>

            {((vereador.presenca.primeira_presenca && vereador.presenca.primeira_presenca > '2025-04-01') ||
              (vereador.presenca.ultima_presenca && vereador.presenca.ultima_presenca < '2026-10-01') ||
              (vereador.presenca.meses_sem_presenca ?? 0) >= 2) && (
              <div className="bg-amber-50/75 border border-amber-200/80 rounded-2xl p-4 flex items-start gap-2.5">
                <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <p className="font-body text-body-sm text-slate-700 leading-relaxed">
                  <strong className="text-slate-900">Aviso sobre período sem presença registrada:</strong> no SAPL, os
                  registros de presença de {vereador.nome} vão de{' '}
                  <span className="font-mono">{formatDate(vereador.presenca.primeira_presenca)}</span> a{' '}
                  <span className="font-mono">{formatDate(vereador.presenca.ultima_presenca)}</span> (com{' '}
                  {vereador.presenca.meses_sem_presenca} meses sem registro). O SAPL não informa datas de licença,
                  afastamento ou exercício de suplência — por isso a porcentagem sobre todas as reuniões do mandato pode
                  incluir períodos em que o parlamentar não esteve no cargo.
                </p>
              </div>
            )}

            <div className="overflow-x-auto pb-2">
              <div className="min-w-[540px] flex items-end gap-2 h-36 pt-4">
                {vereador.presenca.mensal.map((m) => (
                  <Link
                    key={m.mes}
                    to={`/sessoes?mes=${m.mes}&tipo=Ordin%C3%A1ria`}
                    className="flex-1 flex flex-col items-center gap-1.5 group"
                    title={`${formatMonth(m.mes)}: ${m.presente} de ${m.total} reuniões (${m.pct}%) — ver reuniões deste mês`}
                  >
                    <span className="font-mono text-[10px] text-slate-500 tabular-nums">
                      {m.presente}/{m.total}
                    </span>
                    <div className="w-full h-24 bg-slate-100 rounded-xl flex items-end overflow-hidden p-0.5">
                      <div
                        className="w-full bg-slate-900 group-hover:bg-blue-700 rounded-lg transition-colors"
                        style={{ height: `${Math.max(m.pct, m.presente > 0 ? 10 : 0)}%` }}
                      />
                    </div>
                    <span className="font-mono text-[10px] text-slate-500">{formatMonth(m.mes)}</span>
                  </Link>
                ))}
              </div>
            </div>

            <div className="border-t border-slate-100 pt-4 flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-label text-label-md text-slate-600">
                  Lista reunião por reunião (mais recentes primeiro)
                </span>
                <button
                  type="button"
                  onClick={() => setShowAllSessions((s) => !s)}
                  className="px-3.5 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200/80 font-label text-label-sm font-semibold text-slate-800 transition-colors"
                >
                  {showAllSessions ? 'Mostrar 10 recentes' : `Ver todas (${sessoesOrdinarias.length})`}
                </button>
              </div>

              <div className="divide-y divide-slate-100 max-h-96 overflow-y-auto pr-1">
                {(showAllSessions ? sessoesOrdinarias : sessoesOrdinarias.slice(0, 10)).map(
                  ({ sessao, naOd, just, status }) => (
                    <div
                      key={sessao.id}
                      className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-body-sm"
                    >
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <SourceNumber
                          to={`/sessoes/${sessao.id}`}
                          title="Ver detalhes, presentes e votações desta reunião"
                          className="font-mono text-mono-sm text-slate-500"
                          iconClassName="w-3 h-3"
                        >
                          {formatDate(sessao.data)}
                        </SourceNumber>
                        <Link
                          to={`/sessoes/${sessao.id}`}
                          className="font-medium text-slate-800 hover:text-blue-700 hover:underline truncate"
                        >
                          Reunião nº {sessao.numero}
                        </Link>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {status === 'presente' && <Badge variant="success">Presente</Badge>}
                        {status === 'parcial' && (
                          <Badge variant="success">
                            {naOd ? 'Presente na votação' : 'Presente na abertura'}
                          </Badge>
                        )}
                        {status === 'justificado' && (
                          <Badge variant="warning">Justificado ({just?.tipo ?? 'Ofício'})</Badge>
                        )}
                        {status === 'ausente' && <Badge variant="neutral">Sem presença registrada</Badge>}

                        {sessao.ata_pdf && (
                          <a
                            href={sessao.ata_pdf}
                            target="_blank"
                            rel="noreferrer"
                            title="Abrir Ata oficial em PDF"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-slate-200 font-label text-label-sm text-slate-600 hover:text-blue-700 hover:border-blue-300 transition-colors"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            <span>Ata</span>
                          </a>
                        )}
                      </div>
                    </div>
                  ),
                )}
              </div>
            </div>
          </section>

          {/* 4. COMO VOTOU */}
          <section id="votacoes" className="flex flex-col gap-4">
            <div>
              <h2 className="font-headline text-headline-md font-bold text-slate-950">Como votou</h2>
              <p className="font-body text-body-sm text-slate-600">
                Na Câmara de Campinas, as votações nominais registram no SAPL o voto individual de cada vereador (Sim,
                Não ou Abstenção). Nas votações simbólicas, exibimos o placar oficial e se o vereador estava presente na
                Ordem do Dia.
              </p>
            </div>

            <div className="flex gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible" role="tablist">
              {(
                [
                  ['sim', `Votou Sim (${votacoesFiltradas.counts.sim})`],
                  ['contrario', `Votou Não (${votacoesFiltradas.counts.contrario})`],
                  ['abstencao', `Abstenção (${votacoesFiltradas.counts.abstencao})`],
                  ['declarados', `Voto contra ou abstenção (${votacoesFiltradas.counts.declarados})`],
                  ['presente', `Presente na votação (${votacoesFiltradas.counts.presente})`],
                  ['ausente', `Ausente na votação (${votacoesFiltradas.counts.ausente})`],
                ] as [VoteFilter, string][]
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={voteFilter === key}
                  onClick={() => {
                    setVoteFilter(key);
                    setVoteLimit(8);
                  }}
                  className={`shrink-0 px-4 py-2 rounded-full border font-label text-label-sm transition-colors ${
                    voteFilter === key
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-slate-400 hover:text-slate-900'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {votacoesFiltradas.items.length === 0 ? (
              <div className="bg-slate-50 border border-slate-200/80 rounded-3xl p-8 text-center">
                <p className="font-body text-body-md text-slate-500">
                  Nenhum registro oficial nesta categoria para {vereador.nome} em 2025–2026.
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                {votacoesFiltradas.items.slice(0, voteLimit).map((v) => (
                  <VotacaoCard
                    key={v.id}
                    votacao={v}
                    vereadoresMap={vereadoresMap}
                    highlightParlamentarId={vereador.id}
                  />
                ))}
                {votacoesFiltradas.items.length > voteLimit && (
                  <button
                    type="button"
                    onClick={() => setVoteLimit((l) => l + 10)}
                    className="self-center px-6 py-2.5 rounded-full border border-slate-200 bg-white hover:border-slate-400 hover:bg-slate-50 font-label text-label-md text-slate-800 transition-colors"
                  >
                    Ver mais ({votacoesFiltradas.items.length - voteLimit} restantes)
                  </button>
                )}
              </div>
            )}
          </section>

          {/* 5. COMISSÕES E BIOGRAFIA OFICIAL */}
          <section
            id="comissoes"
            className="bg-white border border-slate-200/90 rounded-3xl p-5 sm:p-6 flex flex-col gap-5 shadow-[0_2px_12px_rgba(15,23,42,0.03)]"
          >
            <h2 className="font-headline text-headline-md font-bold text-slate-950 flex items-center gap-2">
              <Building2 className="w-5 h-5 text-slate-700" />
              Grupos de trabalho (Comissões) e bio oficial
            </h2>

            {vereador.comissoes.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {vereador.comissoes.map((c) => (
                  <div
                    key={c.sigla}
                    className="p-4 rounded-2xl bg-slate-50/90 border border-slate-200/70 flex flex-col gap-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-mono-sm font-bold text-slate-900">{c.sigla}</span>
                      <Badge variant="neutral" dot={false}>
                        {c.cargo}
                      </Badge>
                    </div>
                    <span className="font-body text-body-sm text-slate-700">{c.nome}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="font-body text-body-sm text-slate-500">
                Nenhuma comissão cadastrada para 2025–2026 no SAPL.
              </p>
            )}

            {vereador.biografia && (
              <div className="pt-4 border-t border-slate-100 flex flex-col gap-2">
                <span className="font-label text-[11px] uppercase tracking-wider text-slate-500">
                  Texto cadastrado pelo gabinete no SAPL
                </span>
                <p className="font-body text-body-md text-slate-600 max-w-prose leading-relaxed">
                  {vereador.biografia}
                </p>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
