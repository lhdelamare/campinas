import type { ReactNode } from 'react';
import { ArrowUpRight } from 'lucide-react';

interface SourceNumberProps {
  href: string;
  children: ReactNode;
  title?: string;
  className?: string;
  iconClassName?: string;
  showSourceTag?: boolean;
}

/**
 * Renderiza qualquer número oficial como link direto para a página exata no SAPL
 * onde o cidadão pode conferir a fonte primária.
 */
export function SourceNumber({
  href,
  children,
  title = 'Conferir este número na fonte oficial (SAPL)',
  className = '',
  iconClassName = 'w-3.5 h-3.5',
  showSourceTag = false,
}: SourceNumberProps) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      title={title}
      className={`group/src inline-flex items-baseline gap-1 hover:underline decoration-1 underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary rounded-xs ${className}`}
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
