import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  FileText,
  MapPin,
  MessageCircleQuestion,
  MoreHorizontal,
} from 'lucide-react';
import type { GrupoCatalogo, GrupoSlug } from '../types/dados';
import { formatNumber } from '../lib/format';
import { GRUPOS_VISUAL } from '../lib/grupoColors';
import { SourceNumber } from './SourceNumber';
import { RegraClassificacaoBox } from './RegraClassificacaoBox';

interface HomenagemOuTrabalhoProps {
  grupos: GrupoCatalogo[];
  totalMaterias: number;
}

const ICONS: Record<GrupoSlug, typeof MapPin> = {
  melhorias_bairros: MapPin,
  perguntas_cobrancas: MessageCircleQuestion,
  homenagens: Award,
  propostas_lei: FileText,
  outros: MoreHorizontal,
};

export function HomenagemOuTrabalho({ grupos, totalMaterias }: HomenagemOuTrabalhoProps) {
  const safeTotal = Math.max(totalMaterias, 1);

  return (
    <section aria-labelledby="homenagem-trabalho-heading" className="flex flex-col gap-5">
      {/* Eyebrow + Título + Subtítulo */}
      <div className="flex flex-col gap-1.5">
        <span className="font-label text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500">
          O trabalho da Câmara
        </span>
        <h2
          id="homenagem-trabalho-heading"
          className="font-headline text-[30px] sm:text-[38px] leading-[1.1] font-bold tracking-tight text-slate-950"
        >
          Homenagem ou trabalho?
        </h2>
        <p className="font-body text-[15px] sm:text-[16px] text-slate-600 max-w-2xl">
          São{' '}
          <strong className="font-semibold text-slate-900 tabular-nums">
            {formatNumber(totalMaterias)} propostas
          </strong>{' '}
          até agora no mandato atual, atualizadas direto do SAPL. Toque em um grupo para ler cada uma.
        </p>
      </div>

      {/* Barra proporcional segmentada grossa e arredondada */}
      <div
        className="w-full h-3.5 rounded-full bg-slate-100 overflow-hidden flex gap-1 p-0.5"
        role="img"
        aria-label="Proporção dos 5 grupos de propostas"
      >
        {grupos.map((g) => {
          const vis = GRUPOS_VISUAL[g.slug];
          const pct = (g.total / safeTotal) * 100;
          if (g.total === 0) return null;
          return (
            <Link
              key={g.slug}
              to={`/projetos?grupo=${g.slug}`}
              style={{
                width: `${Math.max(pct, 1.8)}%`,
                backgroundColor: vis.barColor,
              }}
              title={`${g.titulo}: ${formatNumber(g.total)} (${pct.toFixed(1).replace('.', ',')}%)`}
              className="h-full rounded-full hover:opacity-85 transition-opacity"
            />
          );
        })}
      </div>

      {/* 5 cartões pastéis modernos arredondados (4 em cima + 1 abaixo no desktop, igual à referência) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
        {grupos.map((g) => {
          const vis = GRUPOS_VISUAL[g.slug];
          const Icon = ICONS[g.slug];
          return (
            <article
              key={g.slug}
              style={{ backgroundColor: vis.bgSoft, borderColor: vis.borderSoft }}
              className="rounded-3xl border p-5 sm:p-6 flex flex-col justify-between gap-4 hover:shadow-md hover:-translate-y-0.5 transition-all duration-200"
            >
              <div className="flex flex-col gap-3.5">
                {/* Ícone em caixa branca arredondada + número gigante colorido */}
                <div className="flex items-start gap-3.5">
                  <div
                    style={{ color: vis.textColor }}
                    className="w-11 h-11 rounded-2xl bg-white shadow-sm flex items-center justify-center shrink-0"
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex flex-col">
                    <SourceNumber
                      to={`/projetos?grupo=${g.slug}`}
                      title={`Ver todas as propostas em ${g.titulo.toLowerCase()}`}
                      className="font-headline text-[30px] leading-none font-bold tracking-tight"
                      iconClassName="w-4 h-4"
                    >
                      <span style={{ color: vis.textColor }}>{formatNumber(g.total)}</span>
                    </SourceNumber>
                    <p className="font-body text-[13.5px] leading-snug text-slate-700 mt-1.5">
                      <strong className="font-bold text-slate-900">{g.titulo}</strong> até agora
                    </p>
                  </div>
                </div>

                {/* Explicação em linguagem simples */}
                <p className="font-body text-[13.5px] leading-relaxed text-slate-600">
                  {vis.descricaoCard}
                </p>
              </div>

              <Link
                to={`/projetos?grupo=${g.slug}`}
                style={{ color: vis.textColor }}
                className="inline-flex items-center gap-1 font-label text-[14px] font-bold hover:underline w-fit pt-1"
              >
                <span>Ver todas</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </article>
          );
        })}
      </div>

      <RegraClassificacaoBox grupos={grupos} />
    </section>
  );
}
