import { useEffect, useState } from 'react';

function getItemInitials(name) {
  if (!name) return 'MN';
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
}

export default function ProductThumb({ src, name, className = '', fallbackClassName = '' }) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={name}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        className={className}
        onError={() => setFailed(true)}
      />
    );
  }

  return (
    <span className={fallbackClassName} aria-hidden="true">
      {getItemInitials(name)}
    </span>
  );
}
