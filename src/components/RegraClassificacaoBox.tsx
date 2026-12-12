import { useState } from 'react';
import { ChevronDown, ChevronUp, Info } from 'lucide-react';
import type { GrupoCatalogo } from '../types/dados';
import { formatNumber } from '../lib/format';
import { GRUPOS_VISUAL } from '../lib/grupoColors';

interface RegraClassificacaoBoxProps {
  grupos: GrupoCatalogo[];
  defaultOpen?: boolean;
}

export function RegraClassificacaoBox({ grupos, defaultOpen = false }: RegraClassificacaoBoxProps) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="bg-slate-50/90 border border-slate-200/90 rounded-2xl overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="w-full px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-100/70 transition-colors"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <Info className="w-4 h-4 text-slate-600 shrink-0" />
          <span className="font-label text-[13.5px] font-semibold text-slate-800">
            Como classificamos as propostas (mesma regra automática para todos os vereadores)
          </span>
        </div>
        {open ? (
          <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" />
        ) : (
          <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
        )}
      </button>

      {open && (
        <div className="px-4 sm:px-5 pb-5 pt-2 border-t border-slate-200/80 flex flex-col gap-3">
          <p className="font-body text-[13.5px] text-slate-600">
            Cada proposta oficial do SAPL entra em <strong>exatamente 1 grupo</strong>, seguindo sempre a mesma ordem de verificação abaixo (sem análise subjetiva ou distinção por partido/vereador):
          </p>
          <ol className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {grupos.map((g, idx) => {
              const vis = GRUPOS_VISUAL[g.slug];
              return (
                <li
                  key={g.slug}
                  className="bg-white border border-slate-200/80 rounded-2xl p-3.5 flex flex-col gap-1"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-title text-[14.5px] font-bold text-slate-900 flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: vis.dotColor }}
                      />
                      {idx + 1}. {g.titulo}
                    </span>
                    <span
                      style={{ color: vis.textColor }}
                      className="font-mono text-[12px] font-bold tabular-nums"
                    >
                      {formatNumber(g.total)} na Câmara
                    </span>
                  </div>
                  <p className="font-body text-[13px] text-slate-600 leading-relaxed">{g.regra}</p>
                </li>
              );
            })}
          </ol>
        </div>
      )}
    </div>
  );
}
