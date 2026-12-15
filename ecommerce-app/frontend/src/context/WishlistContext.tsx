import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { Product } from '../types';
import { useAuth } from './AuthContext';

const BACKEND_URL = (import.meta as any).env?.VITE_ECOMMERCE_API_URL || 'http://localhost:3001';

interface WishlistContextType {
  items: Product[];
  loading: boolean;
  isWishlisted: (productId: string) => boolean;
  toggleWishlist: (product: Product) => Promise<void>;
  removeFromWishlist: (productId: string) => Promise<void>;
  refreshWishlist: () => Promise<void>;
}

const WishlistContext = createContext<WishlistContextType>({
  items: [],
  loading: false,
  isWishlisted: () => false,
  toggleWishlist: async () => {},
  removeFromWishlist: async () => {},
  refreshWishlist: async () => {},
});

export const WishlistProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { token, sessionId, isAuthenticated } = useAuth();
  const [items, setItems] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);

  const buildHeaders = useCallback(() => {
    const headers: Record<string, string> = { 'X-Session-ID': sessionId };
    if (token) headers['Authorization'] = `Bearer ${token}`;
    return headers;
  }, [sessionId, token]);

  const refreshWishlist = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${BACKEND_URL}/api/v1/wishlist`, { headers: buildHeaders() });
      if (res.ok) {
        const data = await res.json();
        setItems(data.items || []);
      }
    } catch (e) {
      console.warn('[Wishlist] Failed loading wishlist:', e);
    } finally {
      setLoading(false);
    }
  }, [buildHeaders]);

  useEffect(() => {
    refreshWishlist();
  }, [refreshWishlist, isAuthenticated]);

  const isWishlisted = useCallback((productId: string) => {
    return items.some(item => item.id === productId);
  }, [items]);

  const removeFromWishlist = useCallback(async (productId: string) => {
    setItems(prev => prev.filter(i => i.id !== productId));
    try {
      await fetch(`${BACKEND_URL}/api/v1/wishlist/${productId}`, {
        method: 'DELETE',
        headers: buildHeaders(),
      });
    } catch {
      await refreshWishlist();
    }
  }, [buildHeaders, refreshWishlist]);

  const toggleWishlist = useCallback(async (product: Product) => {
    if (isWishlisted(product.id)) {
      await removeFromWishlist(product.id);
      return;
    }
    setItems(prev => [product, ...prev.filter(i => i.id !== product.id)]);
    try {
      const res = await fetch(`${BACKEND_URL}/api/v1/wishlist`, {
        method: 'POST',
        headers: { ...buildHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId: product.id }),
      });
      if (!res.ok) await refreshWishlist();
    } catch {
      await refreshWishlist();
    }
  }, [buildHeaders, isWishlisted, refreshWishlist, removeFromWishlist]);

  return (
    <WishlistContext.Provider value={{ items, loading, isWishlisted, toggleWishlist, removeFromWishlist, refreshWishlist }}>
      {children}
    </WishlistContext.Provider>
  );
};

export const useWishlist = () => useContext(WishlistContext);
