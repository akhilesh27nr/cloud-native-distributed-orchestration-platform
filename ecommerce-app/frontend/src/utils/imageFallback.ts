import React from 'react';

export const PRODUCT_FALLBACK_IMAGE = '/product-fallback.svg';

/**
 * Resolves a product image URL with a local fallback.
 */
export function resolveProductImage(src?: string | null): string {
  if (!src || src === '/fallback.png' || src === '/placeholder.jpg') {
    return PRODUCT_FALLBACK_IMAGE;
  }
  return src;
}

/**
 * Guarded image error handler that swaps once to the local fallback SVG.
 */
export function handleProductImageError(e: React.SyntheticEvent<HTMLImageElement>): void {
  const img = e.currentTarget;
  if (img.dataset.fallbackApplied) return;
  img.dataset.fallbackApplied = 'true';
  img.src = PRODUCT_FALLBACK_IMAGE;
}
