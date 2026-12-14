import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  Calendar,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  FileCheck2,
  Handshake,
  Info,
  Landmark,
  Sparkles,
} from 'lucide-react';
import { loadEmendas } from '../lib/dataLoader';
import { formatCurrency, formatDate, formatNumber } from '../lib/format';
import { trackMetaCustom } from '../lib/metaPixel';
import type { EmendasData } from '../types/dados';
import { Badge } from '../components/Badge';

const MESES_CURTOS = ['', 'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

export function EmendaDetalhePage() {
  const { codigo } = useParams();
  const decodedCodigo = decodeURIComponent(codigo ?? '');

  const [data, setData] = useState<EmendasData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    window.scrollTo(0, 0);
    setLoading(true);
    loadEmendas()
      .then(setData)
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [decodedCodigo]);

  const detalhes = useMemo(() => {
    if (!data || !decodedCodigo) return null;

    const isPlanoKey = decodedCodigo.startsWith('plano:');
    const planoCode = isPlanoKey ? decodedCodigo.slice('plano:'.length) : null;

    const normCod = (c: string | null | undefined) => (c ?? '').split('-')[0].trim();

    const pixMatches = data.federal.pix_planos.filter((p) =>
      planoCode ? p.codigo_plano_acao === planoCode : normCod(p.codigo_emenda) === normCod(decodedCodigo),
    );

    const effectiveCodigo = !isPlanoKey
      ? normCod(decodedCodigo)
      : normCod(pixMatches[0]?.codigo_emenda);

    const repasses = effectiveCodigo
      ? data.federal.repasses.filter((r) => r.codigo_emenda === effectiveCodigo)
      : [];
    const parcerias = effectiveCodigo
      ? data.federal.parcerias.filter((p) => p.codigo_emenda === effectiveCodigo)
      : [];
    const convenios = effectiveCodigo
      ? data.federal.convenios.filter((c) => c.codigo_emenda === effectiveCodigo)
      : [];
    const diretas = effectiveCodigo
      ? (data.federal.diretas ?? []).filter((d) => d.codigo === effectiveCodigo)
      : [];

    if (
      repasses.length === 0 &&
      pixMatches.length === 0 &&
      parcerias.length === 0 &&
      convenios.length === 0 &&
      diretas.length === 0
    ) {
      return null;
    }

    const autor =
      pixMatches[0]?.autor ||
      repasses[0]?.autor ||
      parcerias[0]?.autor ||
      diretas[0]?.autor ||
      convenios[0]?.autor ||
      'Autor não informado';

    const ano =
      pixMatches[0]?.ano ||
      repasses[0]?.ano_emenda ||
      parcerias[0]?.ano ||
      (diretas[0]?.ano_emenda ? Number(diretas[0].ano_emenda) : 0) ||
      (effectiveCodigo.length >= 4 && /^\d{4}/.test(effectiveCodigo) ? Number(effectiveCodigo.slice(0, 4)) : 0);

    const tipo =
      repasses[0]?.tipo ||
      diretas[0]?.tipo ||
      convenios[0]?.tipo ||
      (pixMatches.length > 0 ? 'Emenda Individual - Transferências com Finalidade Definida / Especial (Pix)' : 'Emenda Parlamentar Federal');

    const funcao =
      repasses[0]?.funcao ||
      diretas[0]?.funcao ||
      parcerias[0]?.funcao ||
      convenios[0]?.funcao ||
      '';

    const subfuncao = repasses[0]?.subfuncao || diretas[0]?.subfuncao || convenios[0]?.subfuncao || '';
    const acao = repasses[0]?.acao || diretas[0]?.acao || '';

    const totalRecebidoCampinas = repasses.reduce((acc, r) => acc + r.valor_recebido, 0);
    const totalPixIndicado = pixMatches.reduce((acc, p) => acc + p.valor_total, 0);
    const totalPixEmpenhado = pixMatches.reduce((acc, p) => acc + p.valor_empenhado, 0);
    const totalParcerias = parcerias.reduce((acc, p) => acc + p.valor, 0);
    const totalConvenios = convenios.reduce((acc, c) => acc + c.valor, 0);

    const pixComRelatorio = pixMatches.filter((p) => p.valor_executado != null || p.valor_pendente != null);
    const totalExecutadoRel = pixComRelatorio.reduce((acc, p) => acc + (p.valor_executado ?? 0), 0);
    const totalPendenteRel = pixComRelatorio.reduce((acc, p) => acc + (p.valor_pendente ?? 0), 0);

    const totalMetasPix = pixMatches.reduce((acc, p) => acc + (p.metas?.length ?? 0), 0);
    const totalItensParceria = parcerias.reduce((acc, p) => acc + (p.itens_plano?.length ?? 0), 0);

    return {
      codigoEmenda: effectiveCodigo,
      autor,
      ano,
      tipo,
      funcao,
      subfuncao,
      acao,
      repasses,
      pixMatches,
      parcerias,
      convenios,
      diretas,
      totalRecebidoCampinas,
      totalPixIndicado,
      totalPixEmpenhado,
      totalParcerias,
      totalConvenios,
      temRelatorioGestao: pixComRelatorio.length > 0,
      totalExecutadoRel,
      totalPendenteRel,
      totalMetas: totalMetasPix + totalItensParceria,
    };
  }, [data, decodedCodigo]);

  useEffect(() => {
    if (!detalhes) return;
    document.title = `Emenda ${detalhes.codigoEmenda || decodedCodigo} (${detalhes.autor}) — Radar Político Campinas`;
    trackMetaCustom('EmendaView', {
      codigo_emenda: detalhes.codigoEmenda || decodedCodigo,
      autor: detalhes.autor,
      ano: detalhes.ano,
      funcao: detalhes.funcao,
      valor_recebido: detalhes.totalRecebidoCampinas,
    });
  }, [detalhes, decodedCodigo]);

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 lg:px-6 py-10">
        <div className="animate-pulse flex flex-col gap-4">
          <div className="h-8 w-48 bg-slate-100 rounded-xl" />
          <div className="h-32 w-full bg-slate-100 rounded-3xl" />
          <div className="h-64 w-full bg-slate-100 rounded-3xl" />
        </div>
      </div>
    );
  }

  if (!detalhes) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center flex flex-col items-center gap-4">
        <h1 className="font-headline text-headline-md font-bold text-slate-900">Emenda não encontrada</h1>
        <p className="font-body text-body-md text-slate-600">
          Não encontramos registros para o código <span className="font-mono">{decodedCodigo}</span> na base de
          Campinas.
        </p>
        <Link
          to="/emendas"
          className="px-5 py-2.5 rounded-full bg-slate-900 text-white font-label text-label-md hover:bg-slate-800"
        >
          Voltar para Emendas
        </Link>
      </div>
    );
  }

  const baseExecucao = detalhes.totalExecutadoRel + detalhes.totalPendenteRel;
  const pctExecutado = baseExecucao > 0 ? Math.min(100, (detalhes.totalExecutadoRel / baseExecucao) * 100) : 0;

  const urlTransparenciaOficial = detalhes.codigoEmenda
    ? `https://portaldatransparencia.gov.br/emendas/detalhe?codigoEmenda=${encodeURIComponent(detalhes.codigoEmenda)}`
    : 'https://portaldatransparencia.gov.br/emendas';

  return (
    <div className="max-w-5xl mx-auto px-4 lg:px-6 py-8 lg:py-10 flex flex-col gap-7">
      <Link
        to="/emendas"
        className="inline-flex items-center gap-1.5 font-label text-label-md font-semibold text-blue-700 hover:underline w-fit"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Voltar para todas as emendas</span>
      </Link>

      {/* Cabeçalho da Emenda */}
      <header className="bg-white border border-slate-200/90 rounded-3xl p-6 flex flex-col gap-4 shadow-[0_2px_14px_rgba(15,23,42,0.04)]">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="flex flex-col gap-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              {detalhes.ano > 0 && (
                <span className="font-mono text-[11.5px] font-bold px-2.5 py-0.5 rounded-full bg-slate-900 text-white">
                  Ano {detalhes.ano}
                </span>
              )}
              {detalhes.codigoEmenda && (
                <span className="font-mono text-[11.5px] px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                  Emenda {detalhes.codigoEmenda}
                </span>
              )}
              {detalhes.funcao && <Badge variant="neutral" dot={false}>{detalhes.funcao}</Badge>}
            </div>

            <h1 className="font-headline text-headline-md sm:text-headline-lg font-bold text-slate-950 flex items-center gap-2">
              <Landmark className="w-6 h-6 text-emerald-700 shrink-0" />
              <span>{detalhes.autor}</span>
            </h1>

            <p className="font-body text-body-sm text-slate-600">
              {detalhes.tipo}
              {detalhes.subfuncao ? ` · ${detalhes.subfuncao}` : ''}
            </p>
            {detalhes.acao && (
              <p className="font-body text-[13px] text-slate-700 bg-slate-50 border border-slate-200/70 rounded-xl px-3 py-2 mt-1">
                <strong>Ação orçamentária:</strong> {detalhes.acao}
              </p>
            )}
          </div>

          <a
            href={urlTransparenciaOficial}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-slate-200 bg-white hover:border-slate-400 font-label text-label-sm font-semibold text-slate-700 shrink-0 w-fit transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Fonte oficial (CGU)</span>
          </a>
        </div>

        {/* KPIs financeiros consolidados */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-slate-100">
          <div className="bg-emerald-950 text-white rounded-2xl p-4 flex flex-col gap-0.5">
            <span className="font-label text-[10.5px] uppercase tracking-wider text-emerald-300">
              Recebido em Campinas (CGU)
            </span>
            <span className="font-headline text-[21px] font-bold tabular-nums">
              {formatCurrency(detalhes.totalRecebidoCampinas)}
            </span>
            <span className="font-body text-[11.5px] text-emerald-100/80">
              {detalhes.repasses.length} {detalhes.repasses.length === 1 ? 'pagamento' : 'pagamentos'} registrados
            </span>
          </div>

          {detalhes.totalPixIndicado > 0 && (
            <div className="bg-blue-50/75 border border-blue-200/80 rounded-2xl p-4 flex flex-col gap-0.5">
              <span className="font-label text-[10.5px] uppercase tracking-wider text-blue-800">
                Emenda Pix (Transferegov)
              </span>
              <span className="font-headline text-[20px] font-bold text-blue-950 tabular-nums">
                {formatCurrency(detalhes.totalPixIndicado)}
              </span>
              <span className="font-body text-[11.5px] text-blue-900/75">
                Empenhado: {formatCurrency(detalhes.totalPixEmpenhado)}
              </span>
            </div>
          )}

          {detalhes.temRelatorioGestao && (
            <div className="bg-emerald-50/75 border border-emerald-200/80 rounded-2xl p-4 flex flex-col gap-1">
              <span className="font-label text-[10.5px] uppercase tracking-wider text-emerald-800">
                Executado pela Prefeitura
              </span>
              <span className="font-headline text-[20px] font-bold text-emerald-950 tabular-nums">
                {formatCurrency(detalhes.totalExecutadoRel)}
              </span>
              <div className="w-full h-1.5 rounded-full bg-emerald-200/80 overflow-hidden">
                <div className="h-full bg-emerald-700 rounded-full" style={{ width: `${pctExecutado}%` }} />
              </div>
              <span className="font-mono text-[10.5px] text-emerald-900/80">
                {pctExecutado.toFixed(0)}% executado · Pendente: {formatCurrency(detalhes.totalPendenteRel)}
              </span>
            </div>
          )}

          {detalhes.totalParcerias > 0 && (
            <div className="bg-amber-50/75 border border-amber-200/80 rounded-2xl p-4 flex flex-col gap-0.5">
              <span className="font-label text-[10.5px] uppercase tracking-wider text-amber-900">
                Parcerias federais
              </span>
              <span className="font-headline text-[20px] font-bold text-amber-950 tabular-nums">
                {formatCurrency(detalhes.totalParcerias)}
              </span>
              <span className="font-body text-[11.5px] text-amber-900/80">
                {detalhes.parcerias.length} {detalhes.parcerias.length === 1 ? 'parceria' : 'parcerias'}
              </span>
            </div>
          )}

          {detalhes.diretas.length > 0 && (
            <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4 flex flex-col gap-0.5">
              <span className="font-label text-[10.5px] uppercase tracking-wider text-slate-600">
                Execução orçamentária (CGU)
              </span>
              <span className="font-headline text-[19px] font-bold text-slate-900 tabular-nums">
                {formatCurrency(detalhes.diretas.reduce((a, d) => a + d.valor_pago, 0))}
              </span>
              <span className="font-mono text-[10.5px] text-slate-500">
                Empenhado: {formatCurrency(detalhes.diretas.reduce((a, d) => a + d.valor_empenhado, 0))}
              </span>
            </div>
          )}
        </div>
      </header>

      {/* 1. PLANOS DE TRABALHO, METAS E RELATÓRIOS DE GESTÃO (EMENDAS PIX - TRANSFEREGOV) */}
      {detalhes.pixMatches.map((pix, idx) => {
        const isImp = pix.situacao.toUpperCase().includes('IMPED');
        const metas = pix.metas ?? [];
        const rels = pix.relatorios_gestao ?? [];
        const pareceres = pix.pareceres ?? [];

        return (
          <section
            key={`${pix.codigo_plano_acao}-${idx}`}
            className="bg-white border border-slate-200/90 rounded-3xl p-5 sm:p-6 flex flex-col gap-5 shadow-[0_2px_12px_rgba(15,23,42,0.03)]"
          >
            <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-100">
              <div className="flex flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-headline text-title-lg font-bold text-slate-950 flex items-center gap-2">
                    <ClipboardList className="w-5 h-5 text-blue-600" />
                    <span>Plano de Ação {pix.codigo_plano_acao} (Emenda Pix)</span>
                  </h2>
                  <Badge variant={isImp ? 'error' : 'success'}>
                    {isImp ? 'Impedida' : pix.situacao || 'Ativa'}
                  </Badge>
                  {pix.situacao_plano_trabalho && (
                    <Badge variant="neutral" dot={false}>
                      Plano: {pix.situacao_plano_trabalho}
                    </Badge>
                  )}
                </div>
                {pix.areas && <p className="font-label text-[12.5px] font-semibold text-blue-700">{pix.areas}</p>}
                {(pix.data_inicio_execucao || pix.data_fim_execucao) && (
                  <p className="font-mono text-[11.5px] text-slate-500 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5" />
                    <span>
                      Prazo de execução: {formatDate(pix.data_inicio_execucao)} a {formatDate(pix.data_fim_execucao)}
                    </span>
                  </p>
                )}
              </div>

              <div className="text-right font-mono text-[12px]">
                <span className="font-headline text-[20px] font-bold text-emerald-800 block tabular-nums">
                  {formatCurrency(pix.valor_total)}
                </span>
                {pix.valor_custeio > 0 && (
                  <span className="text-slate-500 block">Custeio: {formatCurrency(pix.valor_custeio)}</span>
                )}
                {pix.valor_investimento > 0 && (
                  <span className="text-slate-500 block">Investimento: {formatCurrency(pix.valor_investimento)}</span>
                )}
              </div>
            </div>

            {pix.objeto && (
              <div className="bg-blue-50/50 border border-blue-200/70 rounded-2xl p-4">
                <span className="font-label text-[11px] font-bold uppercase tracking-wider text-blue-800 flex items-center gap-1.5 mb-1">
                  <Sparkles className="w-3.5 h-3.5" />
                  Objeto declarado pela Prefeitura de Campinas
                </span>
                <p className="font-body text-[14px] text-slate-800 leading-relaxed">{pix.objeto}</p>
              </div>
            )}

            {pix.motivo_impedimento && (
              <div className="bg-rose-50 border border-rose-200/80 rounded-2xl p-4 flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <p className="font-body text-[13px] text-rose-900">
                  <strong>Motivo oficial do impedimento:</strong> {pix.motivo_impedimento}
                </p>
              </div>
            )}

            {/* Metas detalhadas (itens/obras/compras declaradas) */}
            {metas.length > 0 && (
              <div className="flex flex-col gap-2.5">
                <h3 className="font-headline text-title-md font-bold text-slate-900">
                  Metas e itens declarados para compra / execução ({metas.length})
                </h3>
                <div className="overflow-x-auto border border-slate-200/80 rounded-2xl">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 font-label text-[10.5px] uppercase tracking-wider text-slate-500">
                        <th className="py-2.5 px-3">Meta / Item</th>
                        <th className="py-2.5 px-3 text-right">Qtd.</th>
                        <th className="py-2.5 px-3 text-right">Custeio</th>
                        <th className="py-2.5 px-3 text-right">Investimento</th>
                        <th className="py-2.5 px-3 text-right">Total da emenda</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-[12.5px]">
                      {metas.map((m, mi) => (
                        <tr key={mi} className="hover:bg-slate-50/70 align-top">
                          <td className="py-2.5 px-3">
                            <span className="font-semibold text-slate-900 block">{m.nome}</span>
                            <span className="font-body text-[12px] text-slate-600">{m.descricao}</span>
                            {m.valor_recursos_proprios > 0 && (
                              <span className="block font-mono text-[11px] text-blue-700 mt-0.5">
                                + Contrapartida própria do município: {formatCurrency(m.valor_recursos_proprios)}
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-slate-700 whitespace-nowrap">
                            {m.quantidade > 0 ? `${formatNumber(m.quantidade)} ${m.unidade}` : '—'}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-slate-600 whitespace-nowrap">
                            {m.valor_custeio > 0 ? formatCurrency(m.valor_custeio) : '—'}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-slate-600 whitespace-nowrap">
                            {m.valor_investimento > 0 ? formatCurrency(m.valor_investimento) : '—'}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-950 whitespace-nowrap">
                            {formatCurrency(m.valor_total)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Relatórios de Gestão (quanto realmente já foi gasto vs pendente) */}
            <div className="flex flex-col gap-2.5">
              <h3 className="font-headline text-title-md font-bold text-slate-900 flex items-center gap-2">
                <FileCheck2 className="w-4 h-4 text-emerald-700" />
                <span>Relatórios de gestão — quanto realmente já foi gasto ({rels.length})</span>
              </h3>

              {rels.length === 0 ? (
                <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4 flex items-start gap-2.5">
                  <Info className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                  <p className="font-body text-[13px] text-slate-600">
                    Ainda não há Relatório de Gestão enviado pela Prefeitura no Transferegov para este plano de ação
                    (emendas mais recentes ainda podem estar em fase de licitação ou prazo de execução).
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto border border-slate-200/80 rounded-2xl">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 font-label text-[10.5px] uppercase tracking-wider text-slate-500">
                        <th className="py-2.5 px-3">Data</th>
                        <th className="py-2.5 px-3">Tipo</th>
                        <th className="py-2.5 px-3">Situação</th>
                        <th className="py-2.5 px-3 text-right">Valor executado (gasto)</th>
                        <th className="py-2.5 px-3 text-right">Saldo pendente</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-mono text-[12px]">
                      {rels.map((r, ri) => (
                        <tr key={ri} className="hover:bg-slate-50/70">
                          <td className="py-2.5 px-3 text-slate-700">{formatDate(r.data)}</td>
                          <td className="py-2.5 px-3 font-body font-semibold text-slate-900">{r.tipo}</td>
                          <td className="py-2.5 px-3">
                            <Badge variant="neutral" dot={false}>{r.situacao}</Badge>
                          </td>
                          <td className="py-2.5 px-3 text-right font-bold text-emerald-800">
                            {formatCurrency(r.valor_executado)}
                          </td>
                          <td className="py-2.5 px-3 text-right text-amber-800">
                            {formatCurrency(r.valor_pendente)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {pareceres.map((par, pi) => (
                <div key={pi} className="bg-emerald-50/60 border border-emerald-200/80 rounded-2xl p-4">
                  <span className="font-label text-[11px] font-bold uppercase tracking-wider text-emerald-800 block mb-1">
                    Parecer oficial de prestação de contas ({par.situacao})
                  </span>
                  <p className="font-body text-[13px] text-slate-800 leading-relaxed whitespace-pre-line">
                    {par.parecer}
                  </p>
                </div>
              ))}
            </div>
          </section>
        );
      })}

      {/* 2. PARCERIAS FEDERAIS E METAS DO PLANO DE TRABALHO */}
      {detalhes.parcerias.length > 0 && (
        <section className="bg-white border border-slate-200/90 rounded-3xl p-5 sm:p-6 flex flex-col gap-4 shadow-[0_2px_12px_rgba(15,23,42,0.03)]">
          <h2 className="font-headline text-title-lg font-bold text-slate-950 flex items-center gap-2">
            <Handshake className="w-5 h-5 text-emerald-600" />
            <span>Parcerias e metas vinculadas ({detalhes.parcerias.length})</span>
          </h2>

          <div className="flex flex-col gap-3">
            {detalhes.parcerias.map((p, i) => (
              <div key={i} className="border border-slate-200/80 rounded-2xl p-4 flex flex-col gap-2.5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <Badge variant="success">{p.situacao || 'Aprovada'}</Badge>
                      <span className="font-label text-[12px] font-semibold text-blue-700">{p.ente_repassador}</span>
                    </div>
                    <h3 className="font-headline text-[16px] font-bold text-slate-950">{p.beneficiario}</h3>
                    <p className="font-body text-[13px] text-slate-700 mt-0.5">{p.objeto}</p>
                  </div>
                  <div className="text-right font-mono shrink-0">
                    <span className="font-headline text-[18px] font-bold text-emerald-800 block">
                      {formatCurrency(p.valor)}
                    </span>
                    {(p.inicio_execucao || p.fim_execucao) && (
                      <span className="text-[11px] text-slate-400">
                        {p.inicio_execucao} a {p.fim_execucao}
                      </span>
                    )}
                  </div>
                </div>

                {p.itens_plano.length > 0 && (
                  <div className="bg-slate-50 border border-slate-100 rounded-xl p-3 flex flex-col gap-1.5">
                    <span className="font-label text-[10.5px] font-bold uppercase tracking-wider text-slate-500">
                      Itens e etapas do plano de trabalho
                    </span>
                    {p.itens_plano.map((it, j) => (
                      <div key={j} className="flex items-start justify-between gap-3 text-[12.5px]">
                        <span className="text-slate-800">
                          <CheckCircle2 className="w-3.5 h-3.5 inline mr-1.5 text-emerald-600" />
                          {it.item || it.etapa || it.meta}
                        </span>
                        {it.valor > 0 && (
                          <span className="font-mono font-bold text-slate-900 whitespace-nowrap">
                            {formatCurrency(it.valor)}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 3. CONVÊNIOS VINCULADOS */}
      {detalhes.convenios.length > 0 && (
        <section className="bg-white border border-slate-200/90 rounded-3xl p-5 sm:p-6 flex flex-col gap-4 shadow-[0_2px_12px_rgba(15,23,42,0.03)]">
          <h2 className="font-headline text-title-lg font-bold text-slate-950">
            Convênios vinculados ({detalhes.convenios.length})
          </h2>
          <div className="divide-y divide-slate-100 border border-slate-200/80 rounded-2xl overflow-hidden">
            {detalhes.convenios.map((c, i) => (
              <div key={i} className="p-4 flex flex-wrap items-start justify-between gap-3">
                <div className="max-w-2xl">
                  <span className="font-mono text-[11px] text-slate-500">
                    Convênio nº {c.numero_convenio} · Publicado em {c.data_publicacao}
                  </span>
                  <h3 className="font-semibold text-slate-950">{c.convenente}</h3>
                  <p className="font-body text-[13px] text-slate-700 mt-0.5">{c.objeto}</p>
                </div>
                <span className="font-mono text-[16px] font-bold text-emerald-800 whitespace-nowrap">
                  {formatCurrency(c.valor)}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 4. TODOS OS PAGAMENTOS / REPASSES EFETIVAMENTE RECEBIDOS EM CAMPINAS */}
      {detalhes.repasses.length > 0 && (
        <section className="bg-white border border-slate-200/90 rounded-3xl p-5 sm:p-6 flex flex-col gap-4 shadow-[0_2px_12px_rgba(15,23,42,0.03)]">
          <div>
            <h2 className="font-headline text-title-lg font-bold text-slate-950 flex items-center gap-2">
              <Building2 className="w-5 h-5 text-blue-600" />
              <span>Pagamentos recebidos em Campinas ({detalhes.repasses.length})</span>
            </h2>
            <p className="font-body text-body-sm text-slate-600 mt-0.5">
              Cada parcela paga pelo Governo Federal vinculada a esta emenda e qual órgão, instituição ou fornecedor em
              Campinas recebeu o recurso (CGU — Por Favorecido).
            </p>
          </div>

          <div className="overflow-x-auto border border-slate-200/80 rounded-2xl">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 font-label text-[10.5px] uppercase tracking-wider text-slate-500">
                  <th className="py-2.5 px-3">Mês/Ano</th>
                  <th className="py-2.5 px-3">Quem recebeu (Favorecido)</th>
                  <th className="py-2.5 px-3">Natureza Jurídica</th>
                  <th className="py-2.5 px-3 text-right">Valor recebido</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-[12.5px]">
                {detalhes.repasses.map((r, i) => (
                  <tr key={i} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-3 font-mono text-slate-600 whitespace-nowrap">
                      {MESES_CURTOS[r.mes] ?? r.mes}/{r.ano}
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-slate-900">{r.favorecido}</td>
                    <td className="py-2.5 px-3 text-slate-600 text-[12px]">{r.natureza_juridica || '—'}</td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-800 whitespace-nowrap">
                      {formatCurrency(r.valor_recebido)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-slate-200 bg-slate-50 font-mono text-[12.5px] font-bold text-slate-950">
                  <td colSpan={3} className="py-2.5 px-3">
                    Total recebido em Campinas nesta emenda
                  </td>
                  <td className="py-2.5 px-3 text-right text-emerald-800">
                    {formatCurrency(detalhes.totalRecebidoCampinas)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>
      )}

      {/* Nota explicativa transparente */}
      <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4 flex items-start gap-2.5 text-[12.5px] text-slate-600">
        <Info className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong className="text-slate-800">Sobre o detalhamento dos gastos:</strong> nas <strong>Emendas Pix</strong>{' '}
          e <strong>Parcerias</strong>, exibimos as metas, objetos e o valor efetivamente executado informado pela
          Prefeitura no Transferegov/CGU. Quando o recurso é transferido diretamente para o caixa municipal (Fundo de
          Saúde, Assistência Social ou Prefeitura), as notas fiscais individuais de cada licitação ficam registradas no
          Portal da Transparência do próprio município recebedor.
        </p>
      </div>
    </div>
  );
}
