import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, ChevronRight } from 'lucide-react';

interface SourceNumberProps {
  /** Rota interna da aplicação (preferencial — mantém o usuário no site). */
  to?: string;
  /** URL externa (ex.: fonte oficial no SAPL) ou âncora local (#secao). */
  href?: string;
  children: ReactNode;
  title?: string;
  className?: string;
  iconClassName?: string;
  showSourceTag?: boolean;
}

/**
 * Renderiza qualquer número oficial como link clicável.
 * Quando recebe `to` (ou um `href` interno começando com `/` ou `#`), navega dentro do próprio site.
 * Apenas quando recebe URL externa (`http://` ou `https://`) abre em nova aba.
 */
export function SourceNumber({
  to,
  href,
  children,
  title,
  className = '',
  iconClassName = 'w-3.5 h-3.5',
  showSourceTag = false,
}: SourceNumberProps) {
  const baseClass = `group/src inline-flex items-baseline gap-1 hover:underline decoration-1 underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary rounded-xs ${className}`;

  const internalTarget = to ?? (href && href.startsWith('/') ? href : undefined);
  if (internalTarget) {
    return (
      <Link
        to={internalTarget}
        title={title ?? 'Ver detalhes completos'}
        className={baseClass}
      >
        <span className="tabular-nums">{children}</span>
        <ChevronRight
          className={`${iconClassName} shrink-0 opacity-50 group-hover/src:opacity-100 group-hover/src:translate-x-0.5 transition-all self-center`}
          aria-hidden="true"
        />
      </Link>
    );
  }

  if (href && href.startsWith('#')) {
    return (
      <a
        href={href}
        title={title ?? 'Ir para esta seção'}
        className={baseClass}
      >
        <span className="tabular-nums">{children}</span>
        <ChevronRight
          className={`${iconClassName} shrink-0 opacity-50 group-hover/src:opacity-100 group-hover/src:translate-x-0.5 transition-all self-center`}
          aria-hidden="true"
        />
      </a>
    );
  }

  return (
    <a
      href={href ?? '#'}
      target="_blank"
      rel="noreferrer"
      title={title ?? 'Conferir na fonte oficial (SAPL)'}
      className={baseClass}
    >
      <span className="tabular-nums">{children}</span>
      <ArrowUpRight
        className={`${iconClassName} shrink-0 opacity-45 group-hover/src:opacity-100 transition-opacity self-center`}
        aria-hidden="true"
      />
      {showSourceTag && (
        <span className="font-label text-[10px] uppercase tracking-wider opacity-60 group-hover/src:opacity-100 self-center">
          SAPL
        </span>
      )}
    </a>
  );
}
