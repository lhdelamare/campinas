import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Calendar,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Clock,
  ExternalLink,
  FileText,
  Info,
  Scale,
  Users,
  Video,
} from 'lucide-react';
import { loadSessoes, loadVereadores, loadVotacoes } from '../lib/dataLoader';
import { formatDate, resolveSessaoStatus, resultadoVotacaoVariant, tipoSimples } from '../lib/format';
import { saplLinks } from '../lib/saplLinks';
import type { PautaItem, Sessao, Vereador, Votacao } from '../types/dados';
import { Badge } from '../components/Badge';
import { VotacaoCard } from '../components/VotacaoCard';

function PautaItemRow({
  item,
  vereadoresMap,
}: {
  item: PautaItem;
  vereadoresMap: Map<number, Vereador>;
}) {
  const tSimp = tipoSimples(item.sigla);
  const ordemLabel =
    item.sub_numero_ordem && item.sub_numero_ordem > 0
      ? `${item.numero_ordem}.${item.sub_numero_ordem}`
      : String(item.numero_ordem || '—');

  return (
    <article className="p-4 sm:p-5 flex flex-col gap-2 hover:bg-slate-50/70 transition-colors">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 font-mono text-mono-sm text-slate-500">
          <span className="px-2 py-0.5 rounded-full bg-slate-900 text-white font-bold text-[11px]">
            Item {ordemLabel}
          </span>
          <span className="font-label text-slate-700 font-semibold">{tSimp.label}</span>
          {item.tipo_votacao && (
            <>
              <span className="text-slate-300">·</span>
              <span>Votação {item.tipo_votacao}</span>
            </>
          )}
          {item.turno ? (
            <>
              <span className="text-slate-300">·</span>
              <span>{item.turno}º turno</span>
            </>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {item.resultado ? (
            <Badge variant={resultadoVotacaoVariant(item.resultado)}>{item.resultado}</Badge>
          ) : (
            <Badge variant="neutral">Em pauta</Badge>
          )}
        </div>
      </div>

      <h3 className="font-headline text-title-md font-bold text-slate-900 leading-snug">
        <Link to={`/propostas/${item.materia_id}`} className="hover:text-blue-700 hover:underline">
          {item.titulo}
        </Link>
      </h3>

      {item.ementa && (
        <p className="font-body text-body-sm text-slate-600 leading-relaxed">{item.ementa}</p>
      )}

      {item.observacao && item.observacao !== item.ementa && (
        <p className="font-body text-[12.5px] text-amber-900 bg-amber-50/80 border border-amber-200/70 rounded-xl px-3 py-1.5">
          Obs.: {item.observacao}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-0.5 font-body text-body-sm text-slate-500">
        {item.autores_nomes.length > 0 && (
          <span>
            Autoria:{' '}
            {item.autores_parl_ids.length > 0 ? (
              item.autores_parl_ids.map((pid, idx) => {
                const v = vereadoresMap.get(pid);
                return (
                  <span key={pid}>
                    {idx > 0 && ', '}
                    {v ? (
                      <Link to={`/vereadores/${pid}`} className="text-blue-700 hover:underline font-semibold">
                        {v.nome} ({v.partido})
                      </Link>
                    ) : (
                      item.autores_nomes[idx] ?? ''
                    )}
                  </span>
                );
              })
            ) : (
              <strong className="font-medium text-slate-800">{item.autores_nomes.join(', ')}</strong>
            )}
          </span>
        )}

        <Link
          to={`/propostas/${item.materia_id}`}
          className="inline-flex items-center gap-1 font-label text-label-sm font-semibold text-blue-700 hover:underline"
        >
          <span>Ver proposta</span>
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
            <span>PDF original</span>
          </a>
        )}
      </div>
    </article>
  );
}

export function SessaoDetalhePage() {
  const { id } = useParams();
  const sessaoId = Number(id);

  const [sessoes, setSessoes] = useState<Sessao[]>([]);
  const [vereadores, setVereadores] = useState<Vereador[]>([]);
  const [votacoes, setVotacoes] = useState<Votacao[]>([]);
  const [loading, setLoading] = useState(true);
  const [presTab, setPresTab] = useState<'ordem_dia' | 'abertura' | 'ausentes'>('ordem_dia');
  const [showAllExpMat, setShowAllExpMat] = useState(false);
  const [openExpTextoIdx, setOpenExpTextoIdx] = useState<number | null>(null);

  useEffect(() => {
    window.scrollTo(0, 0);
    setLoading(true);
    setShowAllExpMat(false);
    setOpenExpTextoIdx(null);
    Promise.all([loadSessoes(), loadVereadores(), loadVotacoes()])
      .then(([s, v, vot]) => {
        setSessoes(s);
        setVereadores(v);
        setVotacoes(vot);
      })
      .finally(() => setLoading(false));
  }, [sessaoId]);

  const vereadoresMap = useMemo(() => new Map(vereadores.map((v) => [v.id, v])), [vereadores]);
  const sessao = useMemo(() => sessoes.find((s) => s.id === sessaoId) ?? null, [sessoes, sessaoId]);

  const votacoesDaSessao = useMemo(
    () => votacoes.filter((v) => v.sessao_id === sessaoId),
    [votacoes, sessaoId],
  );

  const presencas = useMemo(() => {
    if (!sessao) return { abertura: [] as Vereador[], ordemDia: [] as Vereador[], ausentes: [] as Vereador[] };
    const abSet = new Set(sessao.presentes_sessao);
    const odSet = new Set(sessao.presentes_ordem_dia);
    const resolveList = (ids: number[]) =>
      ids
        .map((pid) => vereadoresMap.get(pid))
        .filter((v): v is Vereador => Boolean(v))
        .sort((a, b) => a.nome.localeCompare(b.nome));

    const abertura = resolveList(sessao.presentes_sessao);
    const ordemDia = resolveList(sessao.presentes_ordem_dia);
    const ausentes = vereadores
      .filter((v) => v.ativo && !abSet.has(v.id) && !odSet.has(v.id))
      .sort((a, b) => a.nome.localeCompare(b.nome));
    return { abertura, ordemDia, ausentes };
  }, [sessao, vereadores, vereadoresMap]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 lg:px-6 py-12">
        <div className="animate-pulse flex flex-col gap-5">
          <div className="h-8 w-44 bg-slate-100 rounded-full" />
          <div className="h-32 w-full bg-slate-100 rounded-3xl" />
          <div className="h-64 w-full bg-slate-100 rounded-3xl" />
        </div>
      </div>
    );
  }

  if (!sessao) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center flex flex-col items-center gap-4">
        <h1 className="font-headline text-headline-md text-slate-900">Reunião não encontrada</h1>
        <p className="font-body text-body-md text-slate-600">
          Esta reunião não consta no recorte da 19ª Legislatura (2025–2026) salvo neste site.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Link
            to="/sessoes"
            className="px-5 py-2.5 rounded-full bg-slate-900 text-white font-label text-label-md hover:bg-slate-800"
          >
            Ver todas as reuniões
          </Link>
          {Number.isFinite(sessaoId) && sessaoId > 0 && (
            <a
              href={saplLinks.sessaoResumo(sessaoId)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full border border-slate-200 bg-white hover:border-slate-400 font-label text-label-md text-slate-800"
            >
              <ExternalLink className="w-4 h-4" />
              <span>Abrir fonte oficial no SAPL</span>
            </a>
          )}
        </div>
      </div>
    );
  }

  const pautaOrdemDia = sessao.pauta_ordem_dia ?? [];
  const pautaExpediente = sessao.pauta_expediente ?? [];
  const expedienteTextos = sessao.expediente_textos ?? [];
  const totalItensPauta = pautaOrdemDia.length + pautaExpediente.length;
  const status = resolveSessaoStatus(sessao);
  const isAgendada = status === 'agendada';
  const isNaoIniciada = status === 'nao_iniciada';
  const isEmAndamento = status === 'em_andamento';

  const listaAtual =
    presTab === 'ordem_dia'
      ? presencas.ordemDia
      : presTab === 'abertura'
        ? presencas.abertura
        : presencas.ausentes;

  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-6 py-8 lg:py-12 flex flex-col gap-8">
      {/* Voltar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/sessoes"
          className="inline-flex items-center gap-1.5 font-label text-label-md font-semibold text-blue-700 hover:underline w-fit"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Todas as reuniões</span>
        </Link>

        <a
          href={saplLinks.sessaoResumo(sessao.id)}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-slate-200 bg-white hover:border-slate-400 font-label text-label-sm text-slate-600 transition-colors"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          <span>Fonte oficial (SAPL)</span>
        </a>
      </div>

      {/* Cabeçalho da reunião */}
      <section
        className={`border rounded-3xl p-6 sm:p-8 flex flex-col gap-4 ${
          isAgendada
            ? 'bg-sky-50/70 border-sky-200/90'
            : isNaoIniciada
              ? 'bg-amber-50/60 border-amber-200/90'
              : 'bg-slate-50/90 border-slate-200/80'
        }`}
      >
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={sessao.tipo === 'Ordinária' ? 'success' : 'neutral'}>{sessao.tipo}</Badge>
          {isAgendada && (
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-sky-600 text-white font-label text-label-sm font-semibold">
              <Clock className="w-3.5 h-3.5" />
              Agendada · ainda vai acontecer
            </span>
          )}
          {isEmAndamento && (
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-600 text-white font-label text-label-sm font-semibold">
              Em andamento
            </span>
          )}
          {isNaoIniciada && <Badge variant="warning">Não iniciada</Badge>}
          {status === 'realizada' && <Badge variant="success">Finalizada</Badge>}
          <span className="inline-flex items-center gap-1.5 font-mono text-mono-sm text-slate-600">
            <Calendar className="w-3.5 h-3.5 text-slate-400" />
            {formatDate(sessao.data)}
          </span>
          {sessao.hora_inicio && (
            <span className="inline-flex items-center gap-1 font-mono text-mono-sm text-slate-600">
              <Clock className="w-3.5 h-3.5 text-slate-400" />
              {sessao.hora_inicio}
              {sessao.hora_fim ? ` – ${sessao.hora_fim}` : ''}
            </span>
          )}
        </div>

        <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg font-bold tracking-tight text-slate-950">
          {sessao.titulo}
        </h1>

        {isAgendada && (
          <div className="bg-white/90 border border-sky-200 rounded-2xl p-4 flex items-start gap-3">
            <Info className="w-4 h-4 text-sky-700 shrink-0 mt-0.5" />
            <p className="font-body text-body-sm text-slate-700 leading-relaxed">
              <strong className="text-slate-950">Esta reunião ainda não iniciou.</strong> Está prevista para{' '}
              <strong className="text-slate-950">
                {formatDate(sessao.data)}
                {sessao.hora_inicio ? ` às ${sessao.hora_inicio}` : ''}
              </strong>
              . A lista de presença, as votações e a ata oficial serão registradas pela Câmara quando a sessão for
              realizada.
            </p>
          </div>
        )}

        {isNaoIniciada && (
          <div className="bg-white/90 border border-amber-200 rounded-2xl p-4 flex items-start gap-3">
            <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <p className="font-body text-body-sm text-slate-700 leading-relaxed">
              <strong className="text-slate-950">Reunião marcada como não iniciada no SAPL.</strong> Não há registro de
              abertura, encerramento ou chamada de presença para esta data no sistema oficial da Câmara.
            </p>
          </div>
        )}

        {sessao.tema_solene && (
          <div className="bg-white border border-pink-200/80 rounded-2xl p-4 flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-pink-50 text-pink-700 flex items-center justify-center shrink-0">
              <Award className="w-4 h-4" />
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="font-label text-[11px] uppercase tracking-wider text-pink-800">
                Pauta / Tema oficial da Sessão Solene
              </span>
              <p className="font-body text-body-md font-medium text-slate-900">{sessao.tema_solene}</p>
            </div>
          </div>
        )}

        {/* Ficha de horários e situação oficial da reunião */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 pt-1">
          <div className="bg-white/90 border border-slate-200/80 rounded-2xl px-3.5 py-2.5">
            <span className="font-label text-[10.5px] uppercase tracking-wider text-slate-500 block">Abertura</span>
            <span className="font-mono text-[13px] font-semibold text-slate-900">
              {formatDate(sessao.data)}
              {sessao.hora_inicio ? ` · ${sessao.hora_inicio}` : ''}
            </span>
          </div>
          <div className="bg-white/90 border border-slate-200/80 rounded-2xl px-3.5 py-2.5">
            <span className="font-label text-[10.5px] uppercase tracking-wider text-slate-500 block">Encerramento</span>
            <span className="font-mono text-[13px] font-semibold text-slate-900">
              {sessao.hora_fim
                ? `${formatDate(sessao.data_fim ?? sessao.data)} · ${sessao.hora_fim}`
                : sessao.finalizada
                  ? formatDate(sessao.data_fim ?? sessao.data)
                  : 'Ainda não encerrada'}
            </span>
          </div>
          <div className="bg-white/90 border border-slate-200/80 rounded-2xl px-3.5 py-2.5">
            <span className="font-label text-[10.5px] uppercase tracking-wider text-slate-500 block">
              Reunião iniciada?
            </span>
            <span className="font-label text-[13px] font-semibold text-slate-900">
              {sessao.iniciada === true ? 'Sim' : sessao.iniciada === false ? 'Não' : '—'}
            </span>
          </div>
          <div className="bg-white/90 border border-slate-200/80 rounded-2xl px-3.5 py-2.5">
            <span className="font-label text-[10.5px] uppercase tracking-wider text-slate-500 block">
              Reunião finalizada?
            </span>
            <span className="font-label text-[13px] font-semibold text-slate-900">
              {sessao.finalizada === true ? 'Sim' : sessao.finalizada === false ? 'Não' : '—'}
            </span>
          </div>
          <div className="bg-white/90 border border-slate-200/80 rounded-2xl px-3.5 py-2.5">
            <span className="font-label text-[10.5px] uppercase tracking-wider text-slate-500 block">
              Pauta publicada?
            </span>
            <span className="font-label text-[13px] font-semibold text-slate-900">
              {sessao.publicar_pauta ? 'Sim' : 'Não'}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          {sessao.ata_pdf && (
            <a
              href={sessao.ata_pdf}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-slate-900 hover:bg-slate-800 text-white font-label text-label-sm transition-colors"
            >
              <FileText className="w-4 h-4" />
              <span>Ler Ata oficial (PDF)</span>
            </a>
          )}
          {sessao.pauta_pdf && (
            <a
              href={sessao.pauta_pdf}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-slate-300 bg-white hover:border-slate-500 text-slate-800 font-label text-label-sm transition-colors"
            >
              <FileText className="w-4 h-4" />
              <span>Abrir Pauta (PDF)</span>
            </a>
          )}
          {sessao.anexo_pdf && (
            <a
              href={sessao.anexo_pdf}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-slate-300 bg-white hover:border-slate-500 text-slate-800 font-label text-label-sm transition-colors"
            >
              <FileText className="w-4 h-4" />
              <span>Abrir Anexo (PDF)</span>
            </a>
          )}
          {sessao.url_video && (
            <a
              href={sessao.url_video}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-blue-200 bg-blue-50 hover:border-blue-400 text-blue-800 font-label text-label-sm transition-colors"
            >
              <Video className="w-4 h-4" />
              <span>Assistir vídeo da reunião</span>
            </a>
          )}
        </div>

        {/* Resumo numérico */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
          <div className="bg-white border border-slate-200/80 rounded-2xl p-3.5">
            <span className="font-label text-[11px] uppercase tracking-wider text-slate-500 block">
              Itens na pauta
            </span>
            <span className="font-headline text-[24px] font-bold text-slate-950 tabular-nums">
              {totalItensPauta > 0 ? totalItensPauta : sessao.tema_solene ? 1 : 0}
            </span>
          </div>
          <div className="bg-white border border-slate-200/80 rounded-2xl p-3.5">
            <span className="font-label text-[11px] uppercase tracking-wider text-slate-500 block">
              Votações registradas
            </span>
            <span className="font-headline text-[24px] font-bold text-blue-700 tabular-nums">
              {votacoesDaSessao.length}
            </span>
          </div>
          <div className="bg-white border border-slate-200/80 rounded-2xl p-3.5">
            <span className="font-label text-[11px] uppercase tracking-wider text-slate-500 block">
              Presentes na votação
            </span>
            <span className="font-headline text-[24px] font-bold text-emerald-700 tabular-nums">
              {presencas.ordemDia.length}
            </span>
          </div>
          <div className="bg-white border border-slate-200/80 rounded-2xl p-3.5">
            <span className="font-label text-[11px] uppercase tracking-wider text-slate-500 block">
              Presentes na abertura
            </span>
            <span className="font-headline text-[24px] font-bold text-slate-700 tabular-nums">
              {presencas.abertura.length}
            </span>
          </div>
        </div>
      </section>

      {/* PAUTA DA REUNIÃO (ORDEM DO DIA + EXPEDIENTE + TEXTOS) */}
      <section className="flex flex-col gap-5">
        <div className="flex flex-col gap-1">
          <h2 className="font-headline text-headline-md font-bold text-slate-950 flex items-center gap-2">
            <ClipboardList className="w-5 h-5 text-blue-600" />
            <span>Pauta da reunião</span>
          </h2>
          <p className="font-body text-body-sm text-slate-600">
            Todas as matérias pautadas oficialmente na Ordem do Dia e no Expediente desta reunião.
          </p>
        </div>

        {/* Pauta da Ordem do Dia */}
        {pautaOrdemDia.length > 0 && (
          <div className="flex flex-col gap-3">
            <h3 className="font-headline text-title-lg font-bold text-slate-900">
              Ordem do Dia ({pautaOrdemDia.length} {pautaOrdemDia.length === 1 ? 'matéria' : 'matérias'})
            </h3>
            <div className="bg-white border border-slate-200/90 rounded-3xl divide-y divide-slate-100 overflow-hidden shadow-[0_2px_12px_rgba(15,23,42,0.03)]">
              {pautaOrdemDia.map((item) => (
                <PautaItemRow key={item.id} item={item} vereadoresMap={vereadoresMap} />
              ))}
            </div>
          </div>
        )}

        {/* Matérias do Expediente */}
        {pautaExpediente.length > 0 && (
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-headline text-title-lg font-bold text-slate-900">
                Matérias do Expediente ({pautaExpediente.length})
              </h3>
              {pautaExpediente.length > 6 && (
                <button
                  type="button"
                  onClick={() => setShowAllExpMat((s) => !s)}
                  className="px-3.5 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200/80 font-label text-label-sm font-semibold text-slate-800 transition-colors"
                >
                  {showAllExpMat ? 'Mostrar 6 primeiras' : `Ver todas (${pautaExpediente.length})`}
                </button>
              )}
            </div>
            <div className="bg-white border border-slate-200/90 rounded-3xl divide-y divide-slate-100 overflow-hidden shadow-[0_2px_12px_rgba(15,23,42,0.03)]">
              {(showAllExpMat ? pautaExpediente : pautaExpediente.slice(0, 6)).map((item) => (
                <PautaItemRow key={item.id} item={item} vereadoresMap={vereadoresMap} />
              ))}
            </div>
          </div>
        )}

        {/* Textos de Expediente / Correspondências */}
        {expedienteTextos.length > 0 && (
          <div className="flex flex-col gap-2.5">
            <h3 className="font-headline text-title-lg font-bold text-slate-900">
              Expediente e comunicações lidas na reunião
            </h3>
            {expedienteTextos.map((ex, idx) => {
              const isOpen = openExpTextoIdx === idx;
              return (
                <div
                  key={`${ex.tipo}-${idx}`}
                  className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-[0_1px_6px_rgba(15,23,42,0.03)]"
                >
                  <button
                    type="button"
                    onClick={() => setOpenExpTextoIdx(isOpen ? null : idx)}
                    aria-expanded={isOpen}
                    className="w-full px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 transition-colors"
                  >
                    <span className="font-headline text-title-md font-bold text-slate-900">{ex.tipo}</span>
                    <span className="inline-flex items-center gap-1 font-label text-label-sm text-blue-700 font-semibold shrink-0">
                      <span>{isOpen ? 'Fechar' : 'Ler texto completo'}</span>
                      {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </span>
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-5 pt-2 border-t border-slate-100 max-h-[460px] overflow-y-auto">
                      <p className="font-body text-body-sm text-slate-700 whitespace-pre-line leading-relaxed">
                        {ex.conteudo}
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Fallback limpo quando realmente não há itens cadastrados no SAPL */}
        {pautaOrdemDia.length === 0 &&
          pautaExpediente.length === 0 &&
          expedienteTextos.length === 0 &&
          !sessao.tema_solene && (
            <div className="bg-slate-50 border border-slate-200/80 rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="font-body text-body-sm text-slate-600">
                {isAgendada
                  ? 'A pauta desta reunião ainda não foi publicada pela Câmara no SAPL. Assim que for liberada, os itens aparecerão aqui.'
                  : 'A Câmara não cadastrou itens estruturados de pauta para esta reunião no SAPL'}
                {!isAgendada && sessao.pauta_pdf
                  ? ' — mas a pauta oficial em PDF já está disponível acima.'
                  : !isAgendada
                    ? '.'
                    : ''}
              </p>
              {sessao.pauta_pdf && (
                <a
                  href={sessao.pauta_pdf}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-slate-900 text-white font-label text-label-sm shrink-0 w-fit"
                >
                  <FileText className="w-4 h-4" />
                  <span>Abrir Pauta (PDF)</span>
                </a>
              )}
            </div>
          )}
      </section>

      {/* Votações desta reunião */}
      {votacoesDaSessao.length > 0 && (
        <section className="flex flex-col gap-4">
          <h2 className="font-headline text-headline-md font-bold text-slate-950 flex items-center gap-2">
            <Scale className="w-5 h-5 text-emerald-700" />
            <span>Votações registradas nesta reunião ({votacoesDaSessao.length})</span>
          </h2>
          <div className="flex flex-col gap-4">
            {votacoesDaSessao.map((v) => (
              <VotacaoCard key={v.id} votacao={v} vereadoresMap={vereadoresMap} />
            ))}
          </div>
        </section>
      )}

      {/* Presença dos vereadores */}
      <section className="bg-white border border-slate-200/90 rounded-3xl p-5 sm:p-6 flex flex-col gap-4 shadow-[0_2px_12px_rgba(15,23,42,0.03)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="font-headline text-headline-md font-bold text-slate-950 flex items-center gap-2">
            <Users className="w-5 h-5 text-blue-600" />
            <span>Lista de presença dos vereadores</span>
          </h2>

          {!(isAgendada || isNaoIniciada) && (
            <div className="flex flex-wrap gap-1.5" role="tablist">
              {(
                [
                  ['ordem_dia', `Ordem do Dia (${presencas.ordemDia.length})`],
                  ['abertura', `Abertura (${presencas.abertura.length})`],
                  ['ausentes', `Sem registro (${presencas.ausentes.length})`],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={presTab === key}
                  onClick={() => setPresTab(key)}
                  className={`px-3.5 py-1.5 rounded-full border font-label text-label-sm transition-colors ${
                    presTab === key
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-slate-400'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>

        {isAgendada || isNaoIniciada ? (
          <p className="font-body text-body-sm text-slate-600 py-1">
            {isAgendada
              ? 'A chamada de presença só é registrada quando a reunião começar.'
              : 'Não houve registro de chamada de presença para esta reunião no SAPL.'}
          </p>
        ) : listaAtual.length === 0 ? (
          <p className="font-body text-body-sm text-slate-500 py-2">
            Nenhum vereador registrado nesta lista para esta reunião.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {listaAtual.map((v) => (
              <Link
                key={v.id}
                to={`/vereadores/${v.id}`}
                className={`px-3.5 py-1.5 rounded-full border font-body text-body-sm transition-colors ${
                  presTab === 'ausentes'
                    ? 'border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-400'
                    : 'border-emerald-200/90 bg-emerald-50/60 text-slate-900 hover:border-emerald-400 hover:bg-emerald-50'
                }`}
              >
                <span className="font-medium">{v.nome}</span>{' '}
                <span className="font-mono text-label-sm text-slate-500">({v.partido})</span>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Rodapé com links discretos para a fonte oficial */}
      <section className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <span className="font-body text-body-sm text-slate-600">
          Deseja conferir os registros brutos diretamente no sistema da Câmara?
        </span>
        <div className="flex flex-wrap items-center gap-3 font-label text-label-sm">
          <a
            href={saplLinks.sessaoResumo(sessao.id)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-blue-700 hover:underline font-semibold"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Fonte oficial: Resumo no SAPL</span>
          </a>
          <a
            href={saplLinks.sessaoPresenca(sessao.id)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-slate-600 hover:text-blue-700 hover:underline"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Presença no SAPL</span>
          </a>
          <a
            href={saplLinks.sessaoOrdemDia(sessao.id)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-slate-600 hover:text-blue-700 hover:underline"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Ordem do Dia no SAPL</span>
          </a>
        </div>
      </section>
    </div>
  );
}
