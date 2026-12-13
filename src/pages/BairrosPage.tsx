import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileText,
  MapPin,
  Repeat2,
  RotateCcw,
  Search,
  Users,
} from 'lucide-react';
import {
  loadGrupoPropostas,
  loadPedidosRepetidos,
  loadResumo,
  loadVereadores,
} from '../lib/dataLoader';
import { formatDate, formatNumber, normalizeText, situacaoMeta } from '../lib/format';
import { SAPL_TIPO, saplLinks } from '../lib/saplLinks';
import type { PedidoRepetidoGrupo, PropostaItem, ResumoData, Vereador } from '../types/dados';
import { AvisoPedidoRepetido } from '../components/AvisoPedidoRepetido';
import { Badge } from '../components/Badge';
import { PedidoRepetidoCard } from '../components/PedidoRepetidoCard';
import { SourceNumber } from '../components/SourceNumber';

const REP_PAGE_SIZE = 12;
const PED_PAGE_SIZE = 20;

export function BairrosPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const [resumo, setResumo] = useState<ResumoData | null>(null);
  const [vereadores, setVereadores] = useState<Vereador[]>([]);
  const [repetidos, setRepetidos] = useState<PedidoRepetidoGrupo[]>([]);
  const [todosPedidos, setTodosPedidos] = useState<PropostaItem[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingPedidos, setLoadingPedidos] = useState(false);

  const qParam = searchParams.get('q') || '';
  const tipoFiltro = searchParams.get('tipo_pedido') || 'todos';
  const autorFiltro = searchParams.get('autor') || 'todos';
  const minVezes = Number(searchParams.get('min') || '2') || 2;

  const [inputBusca, setInputBusca] = useState(qParam);
  const [repPage, setRepPage] = useState(1);
  const [pedPage, setPedPage] = useState(1);

  useEffect(() => {
    setInputBusca(qParam);
  }, [qParam]);

  useEffect(() => {
    Promise.all([loadResumo(), loadVereadores(), loadPedidosRepetidos()])
      .then(([r, v, rep]) => {
        setResumo(r);
        setVereadores(v);
        setRepetidos(rep);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (qParam.trim().length > 0 && todosPedidos === null && !loadingPedidos) {
      setLoadingPedidos(true);
      loadGrupoPropostas('melhorias_bairros')
        .then(setTodosPedidos)
        .finally(() => setLoadingPedidos(false));
    }
  }, [qParam, todosPedidos, loadingPedidos]);

  const updateParam = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (!value || value === 'todos' || (key === 'min' && value === '2')) next.delete(key);
    else next.set(key, value);
    setSearchParams(next, { replace: true });
    setRepPage(1);
    setPedPage(1);
  };

  const submitSearch = (termo: string) => {
    const clean = termo.trim();
    const next = new URLSearchParams(searchParams);
    if (!clean) {
      next.delete('q');
      next.delete('autor');
    } else {
      next.set('q', clean);
      next.delete('autor');
    }
    setSearchParams(next, { replace: true });
    setRepPage(1);
    setPedPage(1);
  };

  const vereadoresMap = useMemo(() => new Map(vereadores.map((v) => [v.id, v])), [vereadores]);

  const tiposDisponiveis = useMemo(() => {
    const map = new Map<string, { label: string; count: number }>();
    for (const r of repetidos) {
      const cur = map.get(r.tipo_slug);
      if (cur) cur.count += 1;
      else map.set(r.tipo_slug, { label: r.tipo_label, count: 1 });
    }
    return [...map.entries()].sort((a, b) => b[1].count - a[1].count);
  }, [repetidos]);

  const pedidosDoLocal = useMemo(() => {
    const q = normalizeText(qParam);
    if (!q || !todosPedidos) return [];
    return todosPedidos.filter((item) => {
      const hay = normalizeText(`${item.bairro ?? ''} ${item.rua ?? ''} ${item.ementa}`);
      return hay.includes(q);
    });
  }, [qParam, todosPedidos]);

  const resumoLocal = useMemo(() => {
    const porVereador = new Map<number, number>();
    const porTipo = new Map<string, { label: string; count: number }>();
    for (const p of pedidosDoLocal) {
      for (const pid of p.autores_parl_ids) {
        porVereador.set(pid, (porVereador.get(pid) ?? 0) + 1);
      }
      const slug = p.tipo_pedido_slug || 'outro_servico';
      const label = p.tipo_pedido_label || 'Outros serviços urbanos';
      const cur = porTipo.get(slug);
      if (cur) cur.count += 1;
      else porTipo.set(slug, { label, count: 1 });
    }
    const vereadoresList = [...porVereador.entries()]
      .map(([pid, count]) => ({ vereador: vereadoresMap.get(pid), pid, count }))
      .filter((x): x is { vereador: Vereador; pid: number; count: number } => Boolean(x.vereador))
      .sort((a, b) => b.count - a.count);

    const tiposList = [...porTipo.entries()].sort((a, b) => b[1].count - a[1].count);
    return { vereadoresList, tiposList };
  }, [pedidosDoLocal, vereadoresMap]);

  const pedidosDoLocalFiltrados = useMemo(() => {
    const autorNum = autorFiltro !== 'todos' ? Number(autorFiltro) : null;
    return pedidosDoLocal.filter((p) => {
      if (tipoFiltro !== 'todos' && (p.tipo_pedido_slug || 'outro_servico') !== tipoFiltro) return false;
      if (autorNum && !p.autores_parl_ids.includes(autorNum)) return false;
      return true;
    });
  }, [pedidosDoLocal, tipoFiltro, autorFiltro]);

  const repetidosFiltrados = useMemo(() => {
    const q = normalizeText(qParam);
    const autorNum = autorFiltro !== 'todos' ? Number(autorFiltro) : null;
    return repetidos.filter((g) => {
      if (g.contagem < minVezes) return false;
      if (tipoFiltro !== 'todos' && g.tipo_slug !== tipoFiltro) return false;
      if (autorNum && !g.pedidos.some((p) => p.autor_id === autorNum)) return false;
      if (q) {
        const hay = normalizeText(`${g.rua} ${g.bairro} ${g.bairros.join(' ')} ${g.tipo_label}`);
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [repetidos, qParam, tipoFiltro, autorFiltro, minVezes]);

  const totalRepPages = Math.max(1, Math.ceil(repetidosFiltrados.length / REP_PAGE_SIZE));
  const safeRepPage = Math.min(repPage, totalRepPages);
  const repPageItems = repetidosFiltrados.slice(
    (safeRepPage - 1) * REP_PAGE_SIZE,
    safeRepPage * REP_PAGE_SIZE,
  );

  const totalPedPages = Math.max(1, Math.ceil(pedidosDoLocalFiltrados.length / PED_PAGE_SIZE));
  const safePedPage = Math.min(pedPage, totalPedPages);
  const pedPageItems = pedidosDoLocalFiltrados.slice(
    (safePedPage - 1) * PED_PAGE_SIZE,
    safePedPage * PED_PAGE_SIZE,
  );

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 lg:px-6 py-12">
        <div className="animate-pulse flex flex-col gap-4">
          <div className="h-10 w-64 bg-slate-100 rounded-2xl" />
          <div className="h-14 w-full max-w-2xl bg-slate-100 rounded-full" />
          <div className="h-44 w-full bg-slate-100 rounded-3xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-6 py-8 lg:py-12 flex flex-col gap-9">
      {/* CABEÇALHO + BUSCA POR BAIRRO OU RUA */}
      <section className="flex flex-col gap-5 pb-7 border-b border-slate-200/80">
        <div className="flex flex-col gap-1.5">
          <span className="font-label text-[11px] uppercase tracking-[0.12em] font-semibold text-slate-500">
            Busca por endereço · Campinas-SP (2025–2026)
          </span>
          <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg font-bold tracking-tight text-slate-950">
            O que pediram para o seu bairro ou sua rua
          </h1>
          <p className="font-body text-body-lg text-slate-600 max-w-2xl">
            Digite o nome de um bairro ou de uma rua para ver tudo o que foi pedido para lá, quem pediu e quando o mesmo
            tipo de pedido voltou várias vezes para o mesmo endereço.
          </p>
        </div>

        {/* Caixa de busca principal */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitSearch(inputBusca);
          }}
          className="flex items-center bg-slate-100/90 border border-slate-200/80 rounded-full p-1.5 pl-4 focus-within:bg-white focus-within:border-blue-500 focus-within:shadow-sm max-w-2xl transition-all"
        >
          <MapPin className="w-5 h-5 text-blue-600 shrink-0" />
          <input
            type="search"
            value={inputBusca}
            onChange={(e) => {
              setInputBusca(e.target.value);
              if (!e.target.value.trim() && qParam) submitSearch('');
            }}
            aria-label="Digite o nome do bairro ou da rua"
            placeholder="Ex: Cambuí, Barão Geraldo, Campo Grande, Ouro Verde, Avenida John Boyd Dunlop..."
            className="w-full bg-transparent border-0 py-2 px-3 font-body text-body-md text-slate-900 placeholder:text-slate-500 focus:outline-none"
          />
          <button
            type="submit"
            className="px-6 py-2.5 rounded-full bg-slate-900 hover:bg-slate-800 text-white font-label text-label-md shrink-0 transition-colors"
          >
            Buscar
          </button>
        </form>

        {/* Chips rápidos dos bairros mais citados */}
        <div className="flex flex-col gap-2">
          <span className="font-label text-[11px] uppercase tracking-wider text-slate-500">
            Ou toque em um bairro de Campinas:
          </span>
          <div className="flex gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible">
            {qParam && (
              <button
                type="button"
                onClick={() => {
                  setInputBusca('');
                  submitSearch('');
                }}
                className="shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-blue-200 bg-blue-50 text-blue-700 font-label text-label-sm font-semibold transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Limpar busca
              </button>
            )}
            {(resumo?.bairros ?? []).slice(0, 16).map((b) => {
              const active = normalizeText(qParam) === normalizeText(b.bairro);
              return (
                <button
                  key={b.bairro}
                  type="button"
                  onClick={() => {
                    setInputBusca(b.bairro);
                    submitSearch(b.bairro);
                  }}
                  className={`shrink-0 px-3.5 py-2 rounded-full border font-label text-label-sm transition-colors ${
                    active
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-slate-400 hover:text-slate-900'
                  }`}
                >
                  {b.bairro}{' '}
                  <span className="font-mono text-[11px] opacity-75 tabular-nums">({b.total_pedidos})</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* QUANDO HÁ UM BAIRRO OU RUA BUSCADO: RESUMO DE QUEM PEDIU + TIPOS */}
      {qParam.trim().length > 0 && (
        <section className="flex flex-col gap-5">
          <div className="bg-slate-50/90 border border-slate-200/80 rounded-3xl p-5 sm:p-6 flex flex-col gap-4">
            <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
              <div>
                <h2 className="font-headline text-headline-md font-bold text-slate-950">
                  Resultados para “{qParam}”
                </h2>
                <p className="font-body text-body-sm text-slate-600">
                  Todos os pedidos oficiais de 2025 e 2026 que citam este bairro ou rua.
                </p>
              </div>
              {!loadingPedidos && (
                <SourceNumber
                  href="#todos-pedidos-local"
                  title={`Ir para a lista de pedidos para "${qParam}"`}
                  className="font-headline text-headline-md font-bold text-blue-700 shrink-0"
                >
                  {formatNumber(pedidosDoLocal.length)} pedidos
                </SourceNumber>
              )}
            </div>

            {loadingPedidos ? (
              <p className="font-body text-body-md text-slate-500">
                Buscando todos os pedidos oficiais para “{qParam}”...
              </p>
            ) : pedidosDoLocal.length === 0 ? (
              <p className="font-body text-body-md text-slate-600">
                Nenhum pedido encontrado citando “{qParam}”. Tente buscar pelo nome sem abreviação (ex.: “Avenida” em
                vez de “Av.”) ou apenas pelo sobrenome da rua/bairro.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Quem pediu para lá */}
                <div className="bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-headline text-title-md font-bold text-slate-900 flex items-center gap-1.5">
                      <Users className="w-4 h-4 text-blue-600" />
                      Quem pediu para “{qParam}” ({resumoLocal.vereadoresList.length})
                    </h3>
                    {autorFiltro !== 'todos' && (
                      <button
                        type="button"
                        onClick={() => updateParam('autor', 'todos')}
                        className="font-label text-label-sm font-semibold text-blue-700 hover:underline"
                      >
                        Mostrar todos
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5 max-h-44 overflow-y-auto pr-1">
                    {resumoLocal.vereadoresList.map(({ vereador, pid, count }) => {
                      const active = autorFiltro === String(pid);
                      return (
                        <button
                          key={pid}
                          type="button"
                          onClick={() => updateParam('autor', active ? 'todos' : String(pid))}
                          className={`px-3 py-1.5 rounded-full border font-body text-body-sm transition-colors ${
                            active
                              ? 'border-slate-900 bg-slate-900 text-white font-semibold'
                              : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-400'
                          }`}
                        >
                          {vereador.nome} ({vereador.partido}){' '}
                          <span className={`font-mono text-label-sm font-bold ${active ? 'text-blue-200' : 'text-blue-700'}`}>
                            {count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Tipos de pedido feitos lá */}
                <div className="bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-headline text-title-md font-bold text-slate-900">O que foi pedido para lá</h3>
                    {tipoFiltro !== 'todos' && (
                      <button
                        type="button"
                        onClick={() => updateParam('tipo_pedido', 'todos')}
                        className="font-label text-label-sm font-semibold text-blue-700 hover:underline"
                      >
                        Todos os tipos
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {resumoLocal.tiposList.map(([slug, info]) => {
                      const active = tipoFiltro === slug;
                      return (
                        <button
                          key={slug}
                          type="button"
                          onClick={() => updateParam('tipo_pedido', active ? 'todos' : slug)}
                          className={`px-3 py-1.5 rounded-full border font-label text-label-sm transition-colors ${
                            active
                              ? 'border-slate-900 bg-slate-900 text-white'
                              : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-400'
                          }`}
                        >
                          {info.label}{' '}
                          <span className={`font-mono font-bold ${active ? 'text-blue-200' : 'text-blue-700'}`}>
                            ({info.count})
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* SEÇÃO DE CRUZAMENTO: MESMO TIPO DE PEDIDO VOLTANDO VÁRIAS VEZES PARA A MESMA RUA */}
      <section className="flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h2 className="font-headline text-headline-md font-bold text-slate-950 flex items-center gap-2">
              <Repeat2 className="w-5 h-5 text-blue-600" />
              {qParam
                ? `Pedidos repetidos para a mesma rua em “${qParam}”`
                : 'Mesmo tipo de pedido repetido para a mesma rua'}
            </h2>
            <p className="font-body text-body-md text-slate-600 max-w-3xl">
              Cruzamento automático dos pedidos oficiais: agrupamos quando o{' '}
              <strong className="text-slate-900">mesmo tipo de serviço</strong> apareceu 2 ou mais vezes para a{' '}
              <strong className="text-slate-900">mesma rua</strong>, mostrando a contagem e todas as datas.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <span className="font-mono text-mono-sm text-slate-500">
              {formatNumber(repetidosFiltrados.length)} combinações rua + tipo
            </span>
            <a
              href={qParam ? saplLinks.materiasPorEmenta(qParam, SAPL_TIPO.IND) : saplLinks.materiasPorTipo(SAPL_TIPO.IND)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-slate-200 bg-white hover:border-slate-400 font-label text-label-sm text-slate-600 transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Fonte oficial (SAPL)</span>
            </a>
          </div>
        </div>

        <AvisoPedidoRepetido />

        {/* Filtros do cruzamento */}
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={tipoFiltro}
            onChange={(e) => updateParam('tipo_pedido', e.target.value)}
            aria-label="Filtrar por tipo de pedido"
            className="rounded-full border border-slate-200 bg-white px-4 py-2 font-body text-body-sm text-slate-800 shadow-xs"
          >
            <option value="todos">Todos os tipos de pedido</option>
            {tiposDisponiveis.map(([slug, info]) => (
              <option key={slug} value={slug}>
                {info.label} ({info.count})
              </option>
            ))}
          </select>

          <div className="inline-flex items-center gap-1 bg-slate-100 rounded-full p-1">
            {[2, 3, 5].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => updateParam('min', String(n))}
                className={`px-3.5 py-1.5 rounded-full font-mono text-[12px] transition-colors ${
                  minVezes === n
                    ? 'bg-slate-900 text-white font-bold shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {n}+ vezes
              </button>
            ))}
          </div>
        </div>

        {/* Cards de pedidos repetidos */}
        {repPageItems.length === 0 ? (
          <div className="bg-slate-50 border border-slate-200/80 rounded-3xl p-8 text-center">
            <p className="font-body text-body-md text-slate-500">
              Nenhum caso de pedido repetido (mesmo tipo + mesma rua) encontrado com esses filtros.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {repPageItems.map((g) => (
              <PedidoRepetidoCard key={g.id} grupo={g} />
            ))}
          </div>
        )}

        {repetidosFiltrados.length > REP_PAGE_SIZE && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="font-mono text-mono-sm text-slate-500 tabular-nums">
              Página {safeRepPage} de {totalRepPages} · {formatNumber(repetidosFiltrados.length)} casos
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={safeRepPage <= 1}
                onClick={() => setRepPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 px-4 py-2 rounded-full border border-slate-200 bg-white hover:border-slate-400 disabled:opacity-40 font-label text-label-sm text-slate-800 transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
                Anterior
              </button>
              <button
                type="button"
                disabled={safeRepPage >= totalRepPages}
                onClick={() => setRepPage((p) => Math.min(totalRepPages, p + 1))}
                className="inline-flex items-center gap-1 px-4 py-2 rounded-full border border-slate-200 bg-white hover:border-slate-400 disabled:opacity-40 font-label text-label-sm text-slate-800 transition-colors"
              >
                Próxima
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </section>

      {/* QUANDO HÁ BUSCA POR BAIRRO OU RUA: LISTA COMPLETA PEDIDO POR PEDIDO */}
      {qParam.trim().length > 0 && !loadingPedidos && pedidosDoLocalFiltrados.length > 0 && (
        <section id="todos-pedidos-local" className="flex flex-col gap-4 pt-6 border-t border-slate-200/80">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 className="font-headline text-headline-md font-bold text-slate-950 flex items-center gap-2">
                <Search className="w-5 h-5 text-blue-600" />
                Todos os pedidos para “{qParam}” (pedido por pedido)
              </h2>
              <p className="font-body text-body-sm text-slate-600">
                Exibindo {formatNumber(pedidosDoLocalFiltrados.length)} pedidos oficiais em ordem do mais recente para o
                mais antigo.
              </p>
            </div>
          </div>

          <div className="bg-white border border-slate-200/90 rounded-3xl divide-y divide-slate-100 overflow-hidden shadow-[0_2px_12px_rgba(15,23,42,0.03)]">
            {pedPageItems.map((item) => {
              const sit = situacaoMeta(item.situacao);
              return (
              <article
                key={item.id}
                className="p-4 sm:p-5 flex flex-col gap-1.5 hover:bg-slate-50/70 transition-colors"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-mono-sm font-mono text-slate-500">
                    <span>{formatDate(item.data)}</span>
                    {item.tipo_pedido_label && (
                      <>
                        <span className="text-slate-300">·</span>
                        <Badge variant="neutral" dot={false}>
                          {item.tipo_pedido_label}
                        </Badge>
                      </>
                    )}
                    {item.bairro && (
                      <>
                        <span className="text-slate-300">·</span>
                        <span className="font-label text-blue-700 font-semibold">{item.bairro}</span>
                      </>
                    )}
                  </div>
                  <Badge variant={sit.variant}>{sit.label}</Badge>
                </div>

                <h3 className="font-headline text-title-md font-semibold text-slate-900">
                  <Link
                    to={`/propostas/${item.id}?grupo=melhorias_bairros`}
                    className="hover:text-blue-700 hover:underline"
                  >
                    {item.titulo}
                  </Link>
                </h3>

                <p className="font-body text-body-sm text-slate-600 max-w-prose leading-relaxed">{item.ementa}</p>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 font-body text-body-sm text-slate-500">
                  {item.autores_nomes.length > 0 && (
                    <span>
                      Quem pediu:{' '}
                      {item.autores_parl_ids.length > 0 ? (
                        item.autores_parl_ids.map((pid, idx) => {
                          const v = vereadoresMap.get(pid);
                          return (
                            <span key={pid}>
                              {idx > 0 && ', '}
                              {v ? (
                                <Link
                                  to={`/vereadores/${pid}`}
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
                        <strong className="font-medium text-slate-900">{item.autores_nomes.join(', ')}</strong>
                      )}
                    </span>
                  )}

                  <Link
                    to={`/propostas/${item.id}?grupo=melhorias_bairros`}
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
              </article>
              );
            })}
          </div>

          {pedidosDoLocalFiltrados.length > PED_PAGE_SIZE && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="font-mono text-mono-sm text-slate-500 tabular-nums">
                Página {safePedPage} de {totalPedPages} · {formatNumber(pedidosDoLocalFiltrados.length)} pedidos
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safePedPage <= 1}
                  onClick={() => setPedPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 px-4 py-2 rounded-full border border-slate-200 bg-white hover:border-slate-400 disabled:opacity-40 font-label text-label-sm text-slate-800 transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Anterior
                </button>
                <button
                  type="button"
                  disabled={safePedPage >= totalPedPages}
                  onClick={() => setPedPage((p) => Math.min(totalPedPages, p + 1))}
                  className="inline-flex items-center gap-1 px-4 py-2 rounded-full border border-slate-200 bg-white hover:border-slate-400 disabled:opacity-40 font-label text-label-sm text-slate-800 transition-colors"
                >
                  Próxima
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
