import { useEffect, useState, type ImgHTMLAttributes } from 'react';
import { photos } from '@/lib/darna-data';

type PhotoProps = ImgHTMLAttributes<HTMLImageElement> & { fallbackSrc?: string };

export function Photo({ src, fallbackSrc = photos.placeholder, onError, ...props }: PhotoProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => setFailed(false), [src]);

  return (
    <img
      {...props}
      src={failed ? fallbackSrc : src}
      onError={(event) => {
        onError?.(event);
        setFailed(true);
      }}
    />
  );
}
