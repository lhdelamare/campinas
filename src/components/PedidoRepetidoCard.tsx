import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, ChevronDown, ChevronUp, ExternalLink, FileText, MapPin } from 'lucide-react';
import type { PedidoRepetidoGrupo } from '../types/dados';
import { formatDate } from '../lib/format';
import { SAPL_TIPO, saplLinks } from '../lib/saplLinks';
import { Badge } from './Badge';
import { SourceNumber } from './SourceNumber';

interface PedidoRepetidoCardProps {
  grupo: PedidoRepetidoGrupo;
  defaultOpen?: boolean;
}

export function PedidoRepetidoCard({ grupo, defaultOpen = false }: PedidoRepetidoCardProps) {
  const [open, setOpen] = useState(defaultOpen);
  const ruaSourceUrl = saplLinks.materiasPorEmenta(grupo.rua, SAPL_TIPO.IND);

  return (
    <article className="bg-white border border-slate-200/90 rounded-3xl p-5 sm:p-6 flex flex-col gap-4 shadow-[0_2px_12px_rgba(15,23,42,0.04)] hover:shadow-[0_8px_24px_rgba(15,23,42,0.07)] hover:border-slate-300/90 transition-all duration-200">
      {/* Cabeçalho: contagem + tipo de pedido */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-col gap-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <SourceNumber
              href={ruaSourceUrl}
              title={`Conferir pedidos para ${grupo.rua} no SAPL oficial`}
              className="font-headline text-headline-md font-bold text-blue-700 leading-none"
            >
              {grupo.contagem} vezes
            </SourceNumber>
            <Badge variant="neutral" dot={false}>
              {grupo.tipo_label}
            </Badge>
          </div>
          <h3 className="font-headline text-title-lg font-bold text-slate-900 leading-snug">
            {grupo.rua}
          </h3>
          <p className="font-body text-body-sm text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="inline-flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 shrink-0 text-slate-400" />
              {grupo.bairros.length > 0 ? grupo.bairros.slice(0, 3).join(' · ') : grupo.bairro}
            </span>
            <span className="text-slate-300">·</span>
            <span>
              <SourceNumber href={ruaSourceUrl} className="font-semibold text-slate-900" iconClassName="w-3 h-3">
                {grupo.vereadores_distintos} {grupo.vereadores_distintos === 1 ? 'vereador' : 'vereadores'}
              </SourceNumber>
            </span>
          </p>
        </div>
      </div>

      {/* Linha do tempo com TODAS as datas exatas */}
      <div className="flex flex-col gap-2 pt-3 border-t border-slate-100">
        <span className="font-label text-[11px] uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
          <Calendar className="w-3.5 h-3.5 text-slate-400" />
          Datas em que este pedido foi protocolado ({grupo.datas.length})
        </span>
        <div className="flex flex-wrap gap-1.5">
          {grupo.pedidos.map((p) => (
            <a
              key={p.id}
              href={p.url_sapl}
              target="_blank"
              rel="noreferrer"
              title={`${formatDate(p.data)} — ${p.autor_nome} (${p.titulo}) — abrir no SAPL`}
              className="px-2.5 py-1 rounded-full bg-slate-50 border border-slate-200/80 hover:border-blue-300 hover:bg-blue-50/70 hover:text-blue-700 font-mono text-[11px] text-slate-700 tabular-nums transition-colors"
            >
              {formatDate(p.data)} ↗
            </a>
          ))}
        </div>
      </div>

      {/* Botão expandir para ler cada pedido individual */}
      <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
        <a
          href={ruaSourceUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 font-label text-label-sm text-slate-500 hover:text-blue-700 hover:underline"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          Buscar rua no SAPL
        </a>

        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-blue-50 hover:bg-blue-100/80 font-label text-label-sm font-semibold text-blue-700 transition-colors min-h-[36px]"
        >
          <span>{open ? 'Fechar lista de pedidos' : `Ler os ${grupo.contagem} pedidos e ver quem pediu`}</span>
          {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
      </div>

      {/* Lista expandida pedido por pedido */}
      {open && (
        <div className="pt-2 border-t border-slate-100 divide-y divide-slate-100">
          {grupo.pedidos.map((p, idx) => (
            <div key={p.id} className="py-3.5 flex flex-col gap-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 font-mono text-label-sm text-slate-500">
                  <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-bold text-[11px]">
                    #{idx + 1}
                  </span>
                  <span>{formatDate(p.data)}</span>
                  <span className="text-slate-300">·</span>
                  <span className="font-label text-slate-900">
                    {p.autor_id ? (
                      <Link to={`/vereadores/${p.autor_id}`} className="text-blue-700 hover:underline font-semibold">
                        {p.autor_nome}
                        {p.autor_partido ? ` (${p.autor_partido})` : ''}
                      </Link>
                    ) : (
                      p.autor_nome
                    )}
                  </span>
                </div>
                <div className="flex items-center gap-2.5">
                  <a
                    href={p.url_sapl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-label text-label-sm text-blue-700 hover:underline"
                  >
                    <ExternalLink className="w-3 h-3" />
                    {p.titulo}
                  </a>
                  {p.pdf && (
                    <a
                      href={p.pdf}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-label text-label-sm text-slate-500 hover:text-blue-700 hover:underline"
                    >
                      <FileText className="w-3 h-3" />
                      PDF
                    </a>
                  )}
                </div>
              </div>
              <p className="font-body text-body-sm text-slate-600 leading-relaxed">{p.ementa}</p>
            </div>
          ))}
        </div>
      )}
    </article>
  );
}
