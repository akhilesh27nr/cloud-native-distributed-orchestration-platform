/**
 * useProducts.ts
 * Hook for loading product catalogue from backend API.
 * Single source of truth.
 */
import { useState, useEffect, useCallback } from 'react';
import type { Product, PaginatedProducts } from '../types';

const BACKEND_URL = (import.meta as any).env?.VITE_ECOMMERCE_API_URL || 'http://localhost:3001';

export interface UseProductsResult {
  products: Product[];
  pagination: Omit<PaginatedProducts, 'items'> | null;
  loading: boolean;
  error: string | null;
  refresh: () => void;
}

export function useProducts(options?: {
  category?: string;
  search?: string;
  featured?: boolean;
  trending?: boolean;
  page?: number;
  size?: number;
}): UseProductsResult {
  const [products, setProducts] = useState<Product[]>([]);
  const [pagination, setPagination] = useState<Omit<PaginatedProducts, 'items'> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams();
      if (options?.category) params.set('category', options.category);
      if (options?.search) params.set('search', options.search);
      if (options?.featured) params.set('featured', 'true');
      if (options?.trending) params.set('trending', 'true');
      if (options?.page !== undefined) params.set('page', options.page.toString());
      if (options?.size !== undefined) params.set('size', options.size.toString());

      const res = await fetch(`${BACKEND_URL}/api/v1/products?${params.toString()}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      
      const data: PaginatedProducts = await res.json();
      setProducts(data.items || []);
      const { items, ...rest } = data;
      setPagination(rest);
    } catch (err: any) {
      console.error('[useProducts] Failed to load from backend:', err.message);
      setError('Failed to load products from backend. Check backend connection.');
      setProducts([]);
      setPagination(null);
    } finally {
      setLoading(false);
    }
  }, [options?.category, options?.search, options?.featured, options?.trending, options?.page, options?.size]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  return { products, pagination, loading, error, refresh: fetchProducts };
}

export interface UseProductResult {
  product: Product | null;
  loading: boolean;
  error: string | null;
}

export function useProduct(idOrSlug: string | undefined): UseProductResult {
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!idOrSlug) {
      setProduct(null);
      setLoading(false);
      return;
    }

    let mounted = true;
    setLoading(true);
    setError(null);

    fetch(`${BACKEND_URL}/api/v1/products/${idOrSlug}`)
      .then(res => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then(data => {
        if (mounted) {
          setProduct(data);
          setLoading(false);
        }
      })
      .catch(err => {
        if (mounted) {
          console.error('[useProduct] Failed to load:', err.message);
          setError('Failed to load product details.');
          setProduct(null);
          setLoading(false);
        }
      });

    return () => { mounted = false; };
  }, [idOrSlug]);

  return { product, loading, error };
}
