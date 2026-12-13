import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, ChevronUp, ExternalLink, FileText, Info } from 'lucide-react';
import type { Vereador, Votacao } from '../types/dados';
import { formatDate, resultadoVotacaoVariant, temaLabel } from '../lib/format';
import { saplLinks } from '../lib/saplLinks';
import { Badge } from './Badge';
import { SourceNumber } from './SourceNumber';

interface VotacaoCardProps {
  votacao: Votacao;
  vereadoresMap: Map<number, Vereador>;
  highlightParlamentarId?: number;
  defaultExpanded?: boolean;
}

export function VotacaoCard({
  votacao,
  vereadoresMap,
  highlightParlamentarId,
  defaultExpanded = false,
}: VotacaoCardProps) {
  const [open, setOpen] = useState(defaultExpanded);

  const totalVotos = votacao.sim + votacao.nao + votacao.abstencoes;
  const pctSim = totalVotos > 0 ? (votacao.sim / totalVotos) * 100 : 0;
  const pctNao = totalVotos > 0 ? (votacao.nao / totalVotos) * 100 : 0;
  const pctAbs = totalVotos > 0 ? (votacao.abstencoes / totalVotos) * 100 : 0;

  const votosSimIds = votacao.votos_sim_ids ?? [];
  const temVotoNominal =
    votosSimIds.length > 0 ||
    (votacao.tipo_votacao === 'Nominal' && (votacao.votos_contrarios_ids.length > 0 || votacao.abstencoes_ids.length > 0));

  let parlPosicao: { label: string; variant: 'success' | 'warning' | 'error' | 'neutral' } | null = null;
  if (highlightParlamentarId != null) {
    if (votacao.votos_contrarios_ids.includes(highlightParlamentarId)) {
      parlPosicao = { label: temVotoNominal ? 'Votou Não' : 'Declarou voto contra', variant: 'error' };
    } else if (votacao.abstencoes_ids.includes(highlightParlamentarId)) {
      parlPosicao = { label: temVotoNominal ? 'Abstenção' : 'Declarou abstenção', variant: 'warning' };
    } else if (votosSimIds.includes(highlightParlamentarId)) {
      parlPosicao = { label: 'Votou Sim', variant: 'success' };
    } else if (votacao.presentes_ordem_dia_ids.includes(highlightParlamentarId)) {
      parlPosicao = { label: 'Presente na hora da votação', variant: 'success' };
    } else {
      parlPosicao = { label: 'Ausente na hora da votação', variant: 'neutral' };
    }
  }

  const favoraveis = votosSimIds
    .map((id) => vereadoresMap.get(id))
    .filter((v): v is Vereador => Boolean(v))
    .sort((a, b) => a.nome.localeCompare(b.nome));
  const contrarios = votacao.votos_contrarios_ids
    .map((id) => vereadoresMap.get(id))
    .filter((v): v is Vereador => Boolean(v))
    .sort((a, b) => a.nome.localeCompare(b.nome));
  const abstencoes = votacao.abstencoes_ids
    .map((id) => vereadoresMap.get(id))
    .filter((v): v is Vereador => Boolean(v))
    .sort((a, b) => a.nome.localeCompare(b.nome));
  const presentes = votacao.presentes_ordem_dia_ids
    .map((id) => vereadoresMap.get(id))
    .filter((v): v is Vereador => Boolean(v))
    .sort((a, b) => a.nome.localeCompare(b.nome));

  const sessaoResumoUrl = saplLinks.sessaoResumo(votacao.sessao_id);
  const presencaOdUrl = saplLinks.sessaoPresencaOrdemDia(votacao.sessao_id);

  return (
    <article className="bg-white border border-slate-200/90 rounded-3xl p-5 sm:p-6 flex flex-col gap-4 shadow-[0_2px_12px_rgba(15,23,42,0.04)] hover:shadow-[0_8px_24px_rgba(15,23,42,0.07)] hover:border-slate-300/90 transition-all duration-200">
      {/* Header row */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <SourceNumber
            href={sessaoResumoUrl}
            title="Abrir resumo oficial desta reunião no SAPL"
            className="font-mono text-mono-sm text-slate-500"
            iconClassName="w-3 h-3"
          >
            {formatDate(votacao.data)}
          </SourceNumber>
          <span className="text-slate-300">·</span>
          <span className="font-label text-label-md text-slate-600">{temaLabel(votacao.tema)}</span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {parlPosicao && <Badge variant={parlPosicao.variant}>{parlPosicao.label}</Badge>}
          <Badge variant={resultadoVotacaoVariant(votacao.resultado, votacao.natureza)}>
            {votacao.resultado}
          </Badge>
        </div>
      </div>

      {/* Title & Ementa */}
      <div className="flex flex-col gap-1.5">
        <h3 className="font-headline text-title-lg font-bold text-slate-900 leading-snug">
          <a
            href={votacao.materia_url_sapl}
            target="_blank"
            rel="noreferrer"
            className="hover:text-blue-700 hover:underline"
          >
            {votacao.materia_titulo}
          </a>
        </h3>
        {votacao.materia_ementa && (
          <p className="font-body text-body-md text-slate-600 line-clamp-3 leading-relaxed">
            {votacao.materia_ementa}
          </p>
        )}
        {votacao.materia_autores.length > 0 && (
          <p className="font-body text-body-sm text-slate-500 pt-0.5">
            Quem apresentou:{' '}
            {votacao.materia_autores_parl_ids.length > 0 ? (
              votacao.materia_autores_parl_ids.map((pid, idx) => {
                const v = vereadoresMap.get(pid);
                return (
                  <span key={pid}>
                    {idx > 0 && ', '}
                    {v ? (
                      <Link to={`/vereadores/${pid}`} className="text-blue-700 hover:underline font-semibold">
                        {v.nome} ({v.partido})
                      </Link>
                    ) : (
                      votacao.materia_autores[idx] ?? ''
                    )}
                  </span>
                );
              })
            ) : (
              <strong className="font-medium text-slate-900">{votacao.materia_autores.join(', ')}</strong>
            )}
          </p>
        )}
      </div>

      {/* Placar oficial — CADA número com link para a fonte oficial */}
      {totalVotos > 0 && (
        <div className="flex flex-col gap-2 pt-1">
          <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-mono-sm">
            <div className="flex flex-wrap items-center gap-2.5">
              <SourceNumber
                href={sessaoResumoUrl}
                title="Conferir placar oficial desta votação no SAPL"
                className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 font-bold"
                iconClassName="w-3 h-3"
              >
                Sim: {votacao.sim}
              </SourceNumber>
              <SourceNumber
                href={sessaoResumoUrl}
                title="Conferir votos contrários desta votação no SAPL"
                className={
                  votacao.nao > 0
                    ? 'px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-800 font-bold'
                    : 'px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-500'
                }
                iconClassName="w-3 h-3"
              >
                Não: {votacao.nao}
              </SourceNumber>
              <SourceNumber
                href={sessaoResumoUrl}
                title="Conferir abstenções desta votação no SAPL"
                className={
                  votacao.abstencoes > 0
                    ? 'px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 font-bold'
                    : 'px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-500'
                }
                iconClassName="w-3 h-3"
              >
                Abstenções: {votacao.abstencoes}
              </SourceNumber>
            </div>
            <SourceNumber
              href={presencaOdUrl}
              title="Conferir lista oficial de presentes na hora da votação no SAPL"
              className="text-slate-500 text-label-sm"
              iconClassName="w-3 h-3"
            >
              {presentes.length} presentes na hora da votação
            </SourceNumber>
          </div>
          <div
            className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden flex gap-0.5"
            role="img"
            aria-label={`Placar oficial: ${votacao.sim} Sim, ${votacao.nao} Não, ${votacao.abstencoes} Abstenções`}
          >
            {pctSim > 0 && <div className="bg-emerald-600 h-full" style={{ width: `${pctSim}%` }} />}
            {pctNao > 0 && <div className="bg-rose-600 h-full" style={{ width: `${pctNao}%` }} />}
            {pctAbs > 0 && <div className="bg-amber-500 h-full" style={{ width: `${pctAbs}%` }} />}
          </div>
        </div>
      )}

      {/* Observação oficial literal e/ou votos nominais divergentes */}
      {(votacao.observacao || contrarios.length > 0 || abstencoes.length > 0) && (
        <div className="bg-amber-50/70 border border-amber-200/80 px-4 py-3 rounded-2xl flex flex-col gap-2.5">
          {votacao.observacao && (
            <div className="flex items-start gap-2.5">
              <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <span className="font-label text-[11px] uppercase tracking-wider text-amber-800 block">
                  Texto oficial registrado pela Câmara
                </span>
                <p className="font-body text-body-sm text-slate-800 whitespace-pre-line mt-0.5">
                  {votacao.observacao}
                </p>
              </div>
            </div>
          )}

          {(contrarios.length > 0 || abstencoes.length > 0) && (
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {contrarios.map((v) => (
                <Link
                  key={`nao-${v.id}`}
                  to={`/vereadores/${v.id}`}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-label-sm font-label bg-rose-100 text-rose-900 hover:bg-rose-200/80 transition-colors"
                >
                  Votou Não: {v.nome} ({v.partido})
                </Link>
              ))}
              {abstencoes.map((v) => (
                <Link
                  key={`abs-${v.id}`}
                  to={`/vereadores/${v.id}`}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-label-sm font-label bg-white text-amber-800 border border-amber-300/80 hover:bg-amber-100/50 transition-colors"
                >
                  Abstenção: {v.nome} ({v.partido})
                </Link>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Footer actions */}
      <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-3.5">
          <a
            href={votacao.materia_url_sapl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 font-label text-label-sm font-semibold text-blue-700 hover:underline"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Fonte no SAPL
          </a>
          {votacao.ata_pdf && (
            <a
              href={votacao.ata_pdf}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-label text-label-sm text-slate-600 hover:text-blue-700 hover:underline"
            >
              <FileText className="w-3.5 h-3.5" />
              Ata oficial (PDF)
            </a>
          )}
        </div>

        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200/80 font-label text-label-sm font-semibold text-slate-800 transition-colors min-h-[36px]"
        >
          <span>
            {open
              ? 'Esconder detalhes'
              : temVotoNominal
                ? `Ver votos nominais (${favoraveis.length + contrarios.length + abstencoes.length})`
                : `Quem estava presente (${presentes.length})`}
          </span>
          {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
      </div>

      {/* Expandable official votes / attendance */}
      {open && (
        <div className="pt-3.5 border-t border-slate-100 flex flex-col gap-3">
          {temVotoNominal && favoraveis.length > 0 ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-label text-label-md text-slate-900">
                  Votos nominais registrados no painel ({favoraveis.length + contrarios.length + abstencoes.length})
                </span>
                <a
                  href={sessaoResumoUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="font-mono text-label-sm text-blue-700 hover:underline"
                >
                  Conferir votação oficial no SAPL ↗
                </a>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {favoraveis.map((v) => (
                  <Link
                    key={`sim-${v.id}`}
                    to={`/vereadores/${v.id}`}
                    className="px-3 py-1 rounded-full border border-emerald-200 bg-emerald-50 text-emerald-900 font-body text-body-sm transition-colors hover:bg-emerald-100/80"
                  >
                    {v.nome} <span className="opacity-70 font-mono text-label-sm">({v.partido})</span> · Sim
                  </Link>
                ))}
                {contrarios.map((v) => (
                  <Link
                    key={`nao-exp-${v.id}`}
                    to={`/vereadores/${v.id}`}
                    className="px-3 py-1 rounded-full border border-rose-200 bg-rose-50 text-rose-900 font-body text-body-sm transition-colors hover:bg-rose-100/80"
                  >
                    {v.nome} <span className="opacity-70 font-mono text-label-sm">({v.partido})</span> · Não
                  </Link>
                ))}
                {abstencoes.map((v) => (
                  <Link
                    key={`abs-exp-${v.id}`}
                    to={`/vereadores/${v.id}`}
                    className="px-3 py-1 rounded-full border border-amber-200 bg-amber-50 text-amber-900 font-body text-body-sm transition-colors hover:bg-amber-100/80"
                  >
                    {v.nome} <span className="opacity-70 font-mono text-label-sm">({v.partido})</span> · Abst.
                  </Link>
                ))}
              </div>
            </>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-label text-label-md text-slate-900">
                  Presentes na hora da votação ({presentes.length})
                </span>
                <a
                  href={presencaOdUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="font-mono text-label-sm text-blue-700 hover:underline"
                >
                  Conferir lista oficial no SAPL ↗
                </a>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {presentes.map((v) => {
                  const isNao = votacao.votos_contrarios_ids.includes(v.id);
                  const isAbs = votacao.abstencoes_ids.includes(v.id);
                  const cls = isNao
                    ? 'border-rose-200 bg-rose-50 text-rose-900'
                    : isAbs
                      ? 'border-amber-200 bg-amber-50 text-amber-900'
                      : 'border-slate-200 bg-slate-50/70 text-slate-800 hover:border-blue-300 hover:bg-blue-50/50';

                  return (
                    <Link
                      key={v.id}
                      to={`/vereadores/${v.id}`}
                      className={`px-3 py-1 rounded-full border font-body text-body-sm transition-colors ${cls}`}
                    >
                      {v.nome} <span className="opacity-70 font-mono text-label-sm">({v.partido})</span>
                      {isNao && ' · Não'}
                      {isAbs && ' · Abst.'}
                    </Link>
                  );
                })}
              </div>
            </>
          )}

          <p className="font-body text-label-sm text-slate-500">
            {temVotoNominal
              ? 'Votação nominal registrada no painel eletrônico da Câmara Municipal de Campinas (SAPL), com o voto individual de cada vereador.'
              : 'Votação simbólica (sem registro nominal por vereador para o voto “Sim”). Mostramos o placar oficial e quem registrou presença na Ordem do Dia.'}
          </p>
        </div>
      )}
    </article>
  );
}
