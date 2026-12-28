'use client';

import { useEffect, useState, type ImgHTMLAttributes } from 'react';
import Image, { type ImageProps } from 'next/image';
import {
  type ImageVariantSize,
  pickVariantUrl,
  shouldUnoptimizeImage,
} from '@/lib/image-variant-url';

export interface OptimizedImageProps extends Omit<ImageProps, 'src'> {
  src: string;
  alt: string;
  /** Optional WebP variant size for managed uploads; automatically falls back to raw URL on 404. */
  variantSize?: ImageVariantSize;
  /** Optional final fallback if both variant and raw URL fail. */
  fallbackSrc?: string;
}

export interface VariantImgProps extends Omit<ImgHTMLAttributes<HTMLImageElement>, 'src'> {
  src: string;
  alt: string;
  /** WebP variant size for managed uploads; falls back to raw URL if missing. */
  variantSize?: ImageVariantSize;
  /** Optional final fallback if both variant and raw URL fail. */
  fallbackSrc?: string;
  /** Marks above-the-fold hero/brand images as eager + high fetch priority. */
  priority?: boolean;
}

function useResilientImageSrc(src: string, variantSize?: ImageVariantSize, fallbackSrc?: string) {
  const rawSrc = src.trim();
  const preferredSrc = variantSize ? pickVariantUrl(rawSrc, variantSize) : rawSrc;
  const [activeSrc, setActiveSrc] = useState(preferredSrc);

  useEffect(() => {
    setActiveSrc(preferredSrc);
  }, [preferredSrc]);

  const handleFallback = (): boolean => {
    if (activeSrc !== rawSrc) {
      setActiveSrc(rawSrc);
      return true;
    }
    if (fallbackSrc && activeSrc !== fallbackSrc) {
      setActiveSrc(fallbackSrc);
      return true;
    }
    return false;
  };

  return { activeSrc, handleFallback };
}

/**
 * Shared resilient image primitive: serves pre-generated WebP variants directly
 * (bypassing Next/Image re-encoding) with automatic variant -> original -> fallback recovery.
 */
export function OptimizedImage({
  src,
  alt,
  variantSize,
  fallbackSrc,
  unoptimized,
  onError,
  ...props
}: OptimizedImageProps) {
  const { activeSrc, handleFallback } = useResilientImageSrc(src, variantSize, fallbackSrc);

  const bypassOptimizer =
    unoptimized ?? (activeSrc.startsWith('/uploads/') || shouldUnoptimizeImage(activeSrc));

  return (
    <Image
      {...props}
      src={activeSrc}
      alt={alt}
      unoptimized={bypassOptimizer}
      onError={(event) => {
        if (!handleFallback()) {
          onError?.(event);
        }
      }}
    />
  );
}

/**
 * Native `<img>` counterpart to `OptimizedImage` for natural-aspect or CSS-sized
 * surfaces (logos, masonry galleries, split blocks, footer callouts) that should
 * still serve pre-generated WebP variants with automatic fallback to the raw file.
 */
export function VariantImg({
  src,
  alt,
  variantSize = 'md',
  fallbackSrc,
  priority = false,
  loading,
  decoding,
  onError,
  ...props
}: VariantImgProps) {
  const { activeSrc, handleFallback } = useResilientImageSrc(src, variantSize, fallbackSrc);

  return (
    /* eslint-disable-next-line @next/next/no-img-element */
    <img
      {...props}
      src={activeSrc}
      alt={alt}
      loading={loading ?? (priority ? 'eager' : 'lazy')}
      decoding={decoding ?? 'async'}
      fetchPriority={priority ? 'high' : props.fetchPriority}
      onError={(event) => {
        if (!handleFallback()) {
          onError?.(event);
        }
      }}
    />
  );
}

export default OptimizedImage;
