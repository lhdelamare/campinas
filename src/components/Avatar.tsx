import { useState } from 'react';
import { getInitials } from '../lib/format';

interface AvatarProps {
  src: string | null | undefined;
  name: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZES = {
  sm: 'w-9 h-9 text-label-md',
  md: 'w-12 h-12 text-label-lg',
  lg: 'w-14 h-14 text-title-md',
  xl: 'w-20 h-20 lg:w-24 lg:h-24 text-headline-md',
};

export function Avatar({ src, name, size = 'md', className = '' }: AvatarProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        aria-label={name}
        className={`${SIZES[size]} rounded-full shrink-0 border border-light-outline-variant dark:border-dark-outline-variant bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container font-headline font-bold flex items-center justify-center select-none ${className}`}
      >
        {getInitials(name)}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={`Foto oficial de ${name}`}
      loading="lazy"
      onError={() => setFailed(true)}
      className={`${SIZES[size]} rounded-full shrink-0 object-cover object-top border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container ${className}`}
    />
  );
}
