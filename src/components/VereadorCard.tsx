import { Link } from 'react-router-dom';
import { ArrowRight, ChevronRight, ExternalLink } from 'lucide-react';
import type { Vereador } from '../types/dados';
import { formatDate, formatNumber } from '../lib/format';
import { GRUPOS_ORDER, GRUPOS_VISUAL, partyHeaderBg } from '../lib/grupoColors';
import { saplLinks } from '../lib/saplLinks';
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
  const headerBg = partyHeaderBg(v.partido);
  const totalOrdOd = v.presenca.sessoes_ordem_dia_total ?? v.presenca.sessoes_total;
  const justPct = totalOrdOd > 0 ? (v.presenca.justificativas_registradas / totalOrdOd) * 100 : 0;
  const semReg = Math.max(0, totalOrdOd - v.presenca.presente_ordem_dia - v.presenca.justificativas_registradas);

  const totalProps = Math.max(v.producao.total_materias, 1);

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
                className="font-headline text-[21px] leading-tight font-bold text-slate-900 hover:text-blue-700 transition-colors block"
              >
                {v.nome}
              </Link>
              <p className="font-body text-[12px] text-slate-600 truncate mt-0.5">
                {v.nome_completo}
              </p>
            </div>
          </div>

          {/* Pílulas de partido e cargo */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-slate-900 text-white font-label text-[11px] font-bold tracking-wide uppercase">
              {v.partido}
            </span>
            {v.cargo_mesa && (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-white/90 text-slate-800 border border-slate-200/80 font-label text-[11px] font-semibold">
                {v.cargo_mesa}
              </span>
            )}
            {!v.ativo && (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-white/90 text-slate-600 border border-slate-200 font-label text-[11px] font-semibold">
                Licenciado / Afastado
              </span>
            )}
          </div>
        </div>

        {/* CORPO BRANCO DO CRACHÁ */}
        <div className="px-5 pt-4 pb-3 flex flex-col gap-4">
          {/* 1. Presença com anel SVG + links oficiais SAPL */}
          <div className="flex items-center gap-3.5">
            <a
              href={saplLinks.presencaRelatorio}
              target="_blank"
              rel="noreferrer"
              title="Conferir relatório oficial de presença no SAPL"
              className="shrink-0 hover:scale-[1.03] transition-transform"
            >
              <PresenceRing pct={v.presenca.taxa_ordem_dia_pct} justPct={justPct} />
            </a>
            <div className="min-w-0 flex flex-col gap-0.5">
              <SourceNumber
                href={saplLinks.presencaRelatorio}
                title="Conferir presenças na Ordem do Dia no SAPL oficial"
                className="font-body text-[14px] font-bold text-slate-900"
                iconClassName="w-3.5 h-3.5"
              >
                {v.presenca.presente_ordem_dia} de {totalOrdOd} reuniões na votação
              </SourceNumber>
              <p className="font-body text-[12px] text-slate-500 leading-snug">
                <SourceNumber
                  href={saplLinks.presencaRelatorio}
                  title="Conferir presenças na abertura no SAPL"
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

          {/* Aviso factual de licença/suplência quando aplicável */}
          {((v.presenca.primeira_presenca && v.presenca.primeira_presenca > '2025-04-01') ||
            (!v.ativo && v.presenca.ultima_presenca)) && (
            <p className="font-body text-[11px] text-amber-900 bg-amber-50 border border-amber-200/80 rounded-xl px-3 py-1.5 leading-snug">
              Registros no SAPL de {formatDate(v.presenca.primeira_presenca)} a{' '}
              {formatDate(v.presenca.ultima_presenca)} (o SAPL não informa datas de licença).
            </p>
          )}

          {/* 2. Dois blocos cinza-suave arredondados (100% dados reais do SAPL) */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="bg-slate-50 border border-slate-100 rounded-2xl px-3.5 py-2.5 flex flex-col">
              <SourceNumber
                href={saplLinks.parlamentarTodasMaterias(v.autor_id, v.id)}
                title={`Conferir todas as ${v.producao.total_materias} propostas de ${v.nome} no SAPL`}
                className="font-headline text-[18px] font-bold text-slate-900"
                iconClassName="w-3.5 h-3.5"
              >
                {formatNumber(v.producao.total_materias)}
              </SourceNumber>
              <span className="font-body text-[11.5px] text-slate-500">propostas no mandato</span>
            </div>

            <div className="bg-slate-50 border border-slate-100 rounded-2xl px-3.5 py-2.5 flex flex-col">
              <SourceNumber
                href={saplLinks.parlamentarPorTipo(v.autor_id, v.id, 1)}
                title={`Conferir propostas de lei de ${v.nome} no SAPL`}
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
                  href={saplLinks.sessoesGestao}
                  title="Conferir presenças em votações no SAPL oficial"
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
                  href={saplLinks.sessoesGestao}
                  title="Conferir votos contrários e abstenções registrados em ata no SAPL"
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
        </div>
      </div>

      {/* RODAPÉ DO CRACHÁ: LINK OFICIAL DA CÂMARA */}
      <div className="px-5 py-3.5 mt-1 border-t border-slate-100 bg-slate-50/40">
        <a
          href={saplLinks.parlamentar(v.id)}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 font-label text-[12.5px] font-semibold text-[#1D63DC] hover:underline"
        >
          <span>Ficha oficial na Câmara, com foto e contato</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>
    </article>
  );
}
