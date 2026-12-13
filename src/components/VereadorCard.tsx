import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronRight, Info } from 'lucide-react';
import type { Vereador } from '../types/dados';
import { formatCurrencyCompact, formatDate, formatMonth, formatNumber } from '../lib/format';
import { GRUPOS_ORDER, GRUPOS_VISUAL, partyHeaderBg } from '../lib/grupoColors';
import { Avatar } from './Avatar';
import { SourceNumber } from './SourceNumber';

interface VereadorCardProps {
  vereador: Vereador;
}

function PresenceRing({
  pct,
  justPct,
}: {
  pct: number;
  justPct: number;
}) {
  const size = 60;
  const stroke = 5.5;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clampedPct = Math.max(0, Math.min(100, pct));
  const clampedJust = Math.max(0, Math.min(100 - clampedPct, justPct));

  const presDash = (clampedPct / 100) * circumference;
  const justDash = (clampedJust / 100) * circumference;

  return (
    <div className="relative w-[60px] h-[60px] shrink-0 flex items-center justify-center">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        {/* Track */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#E8ECF1"
          strokeWidth={stroke}
        />
        {/* Justificadas (âmbar discreto) */}
        {clampedJust > 0 && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#D97706"
            strokeWidth={stroke}
            strokeDasharray={`${justDash} ${circumference}`}
            strokeDashoffset={-presDash}
            strokeLinecap="butt"
          />
        )}
        {/* Presença (grafite escuro nítido, sem cor de julgamento) */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#111827"
          strokeWidth={stroke}
          strokeDasharray={`${presDash} ${circumference}`}
          strokeLinecap="round"
        />
      </svg>
      <span className="absolute font-headline text-[14px] font-bold text-slate-900 tabular-nums">
        {Math.round(clampedPct)}%
      </span>
    </div>
  );
}

export function VereadorCard({ vereador: v }: VereadorCardProps) {
  const [showTip, setShowTip] = useState(false);
  const headerBg = partyHeaderBg(v.partido);
  const totalOrdOd = v.presenca.sessoes_ordem_dia_total ?? v.presenca.sessoes_total;
  const justPct = totalOrdOd > 0 ? (v.presenca.justificativas_registradas / totalOrdOd) * 100 : 0;
  const semReg = Math.max(0, totalOrdOd - v.presenca.presente_ordem_dia - v.presenca.justificativas_registradas);

  const totalProps = Math.max(v.producao.total_materias, 1);

  const isPeriodoParcial =
    Boolean(v.presenca.primeira_presenca && v.presenca.primeira_presenca > '2025-04-01') ||
    Boolean(!v.ativo && v.presenca.ultima_presenca);
  const mesesSem = v.presenca.meses_sem_presenca ?? 0;

  const shortYm = (iso: string | null | undefined) => (iso ? formatMonth(iso.slice(0, 7)) : '');
  const rangeCurto = (() => {
    const ini = shortYm(v.presenca.primeira_presenca);
    const fim = shortYm(v.presenca.ultima_presenca);
    if (!ini && !fim) return '';
    if (ini === fim) return ini;
    return `${ini}–${fim}`;
  })();

  const avisoParcialTitle = isPeriodoParcial
    ? `Período parcial: presenças registradas de ${formatDate(v.presenca.primeira_presenca)} a ${formatDate(v.presenca.ultima_presenca)} (posse tardia, suplência ou afastamento; o % divide por todas as reuniões do mandato).`
    : mesesSem >= 2
      ? `Período sem registro: ${mesesSem} meses sem presença no SAPL (possível licença ou afastamento temporário; o % divide por todas as reuniões do mandato).`
      : '';

  const avisoBadgeLabel = !v.ativo
    ? `Afastado${rangeCurto ? ` · ${rangeCurto}` : ''}`
    : isPeriodoParcial
      ? `Período parcial${rangeCurto ? ` · ${rangeCurto}` : ''}`
      : mesesSem >= 2
        ? `${mesesSem} meses s/ registro`
        : null;

  return (
    <article className="bg-white border border-slate-200/90 rounded-[26px] shadow-[0_2px_12px_rgba(15,23,42,0.04)] hover:shadow-[0_10px_28px_rgba(15,23,42,0.08)] hover:-translate-y-0.5 transition-all duration-200 overflow-hidden flex flex-col justify-between">
      <div>
        {/* TOPO ESTILO CRACHÁ (com fenda superior + cor pastel do partido) */}
        <div
          style={{ backgroundColor: headerBg }}
          className="px-5 pt-3.5 pb-4 flex flex-col gap-3.5"
        >
          {/* Fenda do crachá */}
          <div className="w-11 h-1.5 rounded-full bg-white/85 mx-auto" aria-hidden="true" />

          <div className="flex items-center gap-3.5">
            <Link to={`/vereadores/${v.id}`} className="shrink-0">
              <Avatar
                src={v.foto}
                name={v.nome}
                size="lg"
                className="w-16 h-16 ring-2 ring-white shadow-sm border-0"
              />
            </Link>
            <div className="min-w-0 flex-1">
              <Link
                to={`/vereadores/${v.id}`}
                title={v.nome}
                className="font-headline text-[20px] leading-tight font-bold text-slate-900 hover:text-blue-700 transition-colors block truncate"
              >
                {v.nome}
              </Link>
              <p className="font-body text-[12px] text-slate-600 truncate mt-0.5">
                {v.nome_completo}
              </p>
            </div>
          </div>

          {/* Pílulas de partido, cargo e período parcial (sempre em 1 linha para manter todos os cards do mesmo tamanho) */}
          <div className="relative flex items-center gap-1.5 min-w-0">
            <span className="shrink-0 inline-flex items-center px-2.5 py-0.5 rounded-md bg-slate-900 text-white font-label text-[11px] font-bold tracking-wide uppercase">
              {v.partido}
            </span>
            {v.cargo_mesa && (
              <span className="truncate inline-flex items-center px-2.5 py-0.5 rounded-md bg-white/90 text-slate-800 border border-slate-200/80 font-label text-[11px] font-semibold">
                {v.cargo_mesa}
              </span>
            )}
            {avisoBadgeLabel && (
              <>
                <button
                  type="button"
                  onMouseEnter={() => setShowTip(true)}
                  onMouseLeave={() => setShowTip(false)}
                  onFocus={() => setShowTip(true)}
                  onBlur={() => setShowTip(false)}
                  onClick={() => setShowTip((s) => !s)}
                  aria-expanded={showTip}
                  className="min-w-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50/95 hover:bg-amber-100 text-amber-900 border border-amber-300/80 font-label text-[11px] font-semibold transition-colors cursor-pointer"
                >
                  <Info className="w-3 h-3 shrink-0 text-amber-700" />
                  <span className="truncate">{avisoBadgeLabel}</span>
                </button>

                {showTip && (
                  <div
                    role="tooltip"
                    className="absolute left-0 right-0 top-full mt-2 z-30 rounded-xl bg-slate-900 text-white px-3.5 py-2.5 shadow-lg border border-slate-700/80 font-body text-[11.5px] leading-relaxed pointer-events-none"
                  >
                    {avisoParcialTitle || 'Vereador licenciado ou afastado do exercício no mandato atual.'}
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* CORPO BRANCO DO CRACHÁ */}
        <div className="px-5 pt-4 pb-3 flex flex-col gap-4">
          {/* 1. Presença com anel SVG + links internos */}
          <div className="flex items-center gap-3.5">
            <Link
              to={`/vereadores/${v.id}#presenca`}
              title={`Ver presença detalhada de ${v.nome}`}
              className="shrink-0 hover:scale-[1.03] transition-transform"
            >
              <PresenceRing pct={v.presenca.taxa_ordem_dia_pct} justPct={justPct} />
            </Link>
            <div className="min-w-0 flex flex-col gap-0.5">
              <SourceNumber
                to={`/vereadores/${v.id}#presenca`}
                title={`Ver presenças de ${v.nome} na Ordem do Dia`}
                className="font-body text-[14px] font-bold text-slate-900"
                iconClassName="w-3.5 h-3.5"
              >
                {v.presenca.presente_ordem_dia} de {totalOrdOd} reuniões na votação
              </SourceNumber>
              <p className="font-body text-[12px] text-slate-500 leading-snug">
                <SourceNumber
                  to={`/vereadores/${v.id}#presenca`}
                  title={`Ver histórico de presença de ${v.nome}`}
                  className="text-slate-600"
                  iconClassName="w-3 h-3"
                >
                  {v.presenca.presente_abertura}/{v.presenca.sessoes_total} na abertura
                </SourceNumber>
                {' · '}
                {v.presenca.justificativas_registradas} justif. · {semReg} sem registro
              </p>
            </div>
          </div>

          {/* 2. Dois blocos cinza-suave arredondados (100% dados reais do SAPL) */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="bg-slate-50 border border-slate-100 rounded-2xl px-3.5 py-2.5 flex flex-col">
              <SourceNumber
                to={`/vereadores/${v.id}#propostas`}
                title={`Ver todas as ${v.producao.total_materias} propostas de ${v.nome}`}
                className="font-headline text-[18px] font-bold text-slate-900"
                iconClassName="w-3.5 h-3.5"
              >
                {formatNumber(v.producao.total_materias)}
              </SourceNumber>
              <span className="font-body text-[11.5px] text-slate-500">propostas no mandato</span>
            </div>

            <div className="bg-slate-50 border border-slate-100 rounded-2xl px-3.5 py-2.5 flex flex-col">
              <SourceNumber
                to={`/vereadores/${v.id}?grupo=propostas_lei#propostas`}
                title={`Ver propostas de lei de ${v.nome}`}
                className="font-headline text-[18px] font-bold text-slate-900"
                iconClassName="w-3.5 h-3.5"
              >
                {formatNumber(v.producao.grupos?.propostas_lei ?? 0)}
              </SourceNumber>
              <span className="font-body text-[11.5px] text-slate-500">propostas de lei</span>
            </div>
          </div>

          {/* 3. O QUE PROPÔS ATÉ AGORA (barra proporcional colorida + 5 grupos clicáveis) */}
          <div className="flex flex-col gap-2.5 pt-1">
            <span className="font-label text-[10.5px] font-bold uppercase tracking-wider text-slate-500">
              O que propôs até agora
            </span>

            {/* Barra segmentada proporcional dos 5 grupos */}
            <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden flex gap-[2px]">
              {GRUPOS_ORDER.map((slug) => {
                const count = v.producao.grupos?.[slug] ?? 0;
                if (count === 0) return null;
                const widthPct = (count / totalProps) * 100;
                return (
                  <div
                    key={slug}
                    style={{
                      width: `${Math.max(widthPct, 2)}%`,
                      backgroundColor: GRUPOS_VISUAL[slug].barColor,
                    }}
                    className="h-full first:rounded-l-full last:rounded-r-full"
                    title={`${GRUPOS_VISUAL[slug].titulo}: ${count}`}
                  />
                );
              })}
            </div>

            {/* Lista dos 5 grupos clicáveis (abre o grupo no perfil para ler proposta por proposta) */}
            <div className="flex flex-col divide-y divide-slate-100">
              {GRUPOS_ORDER.map((slug) => {
                const vis = GRUPOS_VISUAL[slug];
                const count = v.producao.grupos?.[slug] ?? 0;
                return (
                  <Link
                    key={slug}
                    to={`/vereadores/${v.id}?grupo=${slug}#propostas`}
                    className="py-1.5 flex items-center justify-between gap-2 group/row hover:bg-slate-50 -mx-2 px-2 rounded-lg transition-colors"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-[3px] shrink-0"
                        style={{ backgroundColor: vis.dotColor }}
                        aria-hidden="true"
                      />
                      <span className="font-body text-[13px] text-slate-700 group-hover/row:text-slate-950 truncate">
                        {vis.tituloCurto}
                      </span>
                    </span>
                    <span className="flex items-center gap-1 shrink-0">
                      <span className="font-headline text-[14px] font-bold text-slate-900 tabular-nums">
                        {formatNumber(count)}
                      </span>
                      <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover/row:text-blue-600 group-hover/row:translate-x-0.5 transition-all" />
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>

          {/* 4. COMO VOTOU ATÉ AGORA (100% fiel ao dado oficial de Campinas) */}
          <div className="flex flex-col gap-2 pt-1">
            <span className="font-label text-[10.5px] font-bold uppercase tracking-wider text-slate-500">
              Como votou até agora
            </span>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="bg-[#EAF7F0] rounded-2xl px-3.5 py-2.5 flex flex-col">
                <SourceNumber
                  to={`/vereadores/${v.id}#votacoes`}
                  title={`Ver votações em que ${v.nome} esteve presente`}
                  className="font-headline text-[19px] font-bold text-slate-900"
                  iconClassName="w-3.5 h-3.5 text-emerald-700"
                >
                  {formatNumber(v.votacoes.presente_ordem_dia_votacoes)}
                </SourceNumber>
                <span className="font-body text-[11.5px] text-slate-600 leading-tight">
                  votações presente
                </span>
              </div>

              <div className="bg-[#FCEEEF] rounded-2xl px-3.5 py-2.5 flex flex-col">
                <SourceNumber
                  to={`/vereadores/${v.id}#votacoes`}
                  title={`Ver votos contrários e abstenções de ${v.nome}`}
                  className="font-headline text-[19px] font-bold text-slate-900"
                  iconClassName="w-3.5 h-3.5 text-rose-700"
                >
                  {v.votacoes.votos_contrarios_declarados}
                  <span className="text-[12px] font-body font-normal text-slate-600 ml-1">
                    não · {v.votacoes.abstencoes_declaradas} abst.
                  </span>
                </SourceNumber>
                <span className="font-body text-[11.5px] text-slate-600 leading-tight">
                  votos contra / abst.
                </span>
              </div>
            </div>

            <Link
              to={`/vereadores/${v.id}#votacoes`}
              className="inline-flex items-center gap-1 font-label text-[13px] font-semibold text-[#1D63DC] hover:underline pt-1 w-fit"
            >
              <span>Ver votações e divergências</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {/* 5. GASTOS DE GABINETE (resumo compacto — altura fixa em todos os cards) */}
          {v.gastos ? (
            <Link
              to={`/vereadores/${v.id}#gastos`}
              className="flex items-center justify-between gap-2 bg-emerald-50/70 hover:bg-emerald-50 border border-emerald-200/80 rounded-2xl px-3.5 py-2.5 transition-colors group/gasto"
            >
              <div className="flex flex-col min-w-0">
                <span className="font-label text-[10.5px] font-bold uppercase tracking-wider text-emerald-900/75">
                  Gastos + salário (2025–2026)
                </span>
                <span className="font-headline text-[16px] font-bold text-emerald-900 tabular-nums">
                  {formatCurrencyCompact(v.gastos.total_geral)}
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {v.gastos.posicao_ativos !== null && (
                  <span className="px-2 py-0.5 rounded-full bg-white border border-emerald-200 font-mono text-[11px] font-bold text-emerald-800">
                    #{v.gastos.posicao_ativos}º
                  </span>
                )}
                <ChevronRight className="w-4 h-4 text-emerald-700 group-hover/gasto:translate-x-0.5 transition-transform" />
              </div>
            </Link>
          ) : (
            <div className="flex items-center justify-between gap-2 bg-slate-50 border border-slate-200/70 rounded-2xl px-3.5 py-2.5">
              <div className="flex flex-col min-w-0">
                <span className="font-label text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
                  Gastos + salário (2025–2026)
                </span>
                <span className="font-body text-[13px] font-medium text-slate-500">
                  Sem registros na Transparência
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* RODAPÉ DO CRACHÁ: PERFIL INTERNO COMPLETO */}
      <div className="px-5 py-3.5 mt-1 border-t border-slate-100 bg-slate-50/40">
        <Link
          to={`/vereadores/${v.id}`}
          className="inline-flex items-center gap-1.5 font-label text-[12.5px] font-semibold text-[#1D63DC] hover:underline"
        >
          <span>Ver ficha completa, gastos e contato</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </article>
  );
}
