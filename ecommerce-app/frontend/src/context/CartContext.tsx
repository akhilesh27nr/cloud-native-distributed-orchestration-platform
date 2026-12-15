import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { getOrCreateShopSessionId } from '../utils/session';
import { trackAnalytics } from '../utils/analytics';
import type { CartItem, Cart, Product } from '../types';
import { useAuth } from './AuthContext';

const BACKEND_URL = (import.meta as any).env?.VITE_ECOMMERCE_API_URL || 'http://localhost:3001';

interface CartContextType {
  cart: CartItem[];
  cartSummary: Cart;
  loading: boolean;
  addToCart: (product: Product, quantity?: number, options?: { variantId?: string; warehouseId?: string }) => Promise<void>;
  removeFromCart: (productId: string) => Promise<void>;
  updateQuantity: (productId: string, quantity: number) => Promise<void>;
  clearCart: () => Promise<void>;
  cartTotal: number;
  itemCount: number;
  refreshCart: () => Promise<void>;
}

const defaultSummary: Cart = { items: [], subtotal: 0, tax: 0, deliveryFee: 0, total: 0, discount: 0, version: 1 };

const CartContext = createContext<CartContextType | undefined>(undefined);

export const CartProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [cartSummary, setCartSummary] = useState<Cart>(defaultSummary);
  const [loading, setLoading] = useState(false);
  const pendingAction = React.useRef(false);
  const { isAuthenticated, token } = useAuth();

  const sessionId = getOrCreateShopSessionId();

  // ─── Load cart from backend ─────────────────────────────────────────────
  const refreshCart = useCallback(async () => {
    try {
      const headers: Record<string, string> = { 'x-session-id': sessionId };
      if (token) headers['Authorization'] = `Bearer ${token}`;
      
      let res = await fetch(`${BACKEND_URL}/api/v1/cart/${sessionId}`, {
        headers,
      });
      if (res.status === 404) {
        // Re-register session in backend if localStorage holds an expired or pre-fix sessionId
        await fetch(`${BACKEND_URL}/api/v1/sessions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sessionId,
            currentPage: typeof window !== 'undefined' ? window.location.pathname : '/',
            authenticationMethod: isAuthenticated ? 'CUSTOMER_PASSWORD' : 'GUEST',
          }),
        }).catch(() => {});
        res = await fetch(`${BACKEND_URL}/api/v1/cart/${sessionId}`, { headers });
      }
      if (res.ok) {
        const data: Cart = await res.json();
        setCartSummary(data);
      }
    } catch (e) {
      console.warn('[Cart] Failed to load cart from backend:', e);
    }
  }, [sessionId, token, isAuthenticated]);

  useEffect(() => {
    refreshCart();
  }, [refreshCart, isAuthenticated]);

  // ─── Add to cart ────────────────────────────────────────────────────────
  const addToCart = useCallback(async (
    product: Product,
    quantity = 1,
    options?: { variantId?: string; warehouseId?: string }
  ) => {
    if (pendingAction.current) return;
    pendingAction.current = true;
    setLoading(true);
    
    // Default to first available if not provided
    const variantId = options?.variantId || product.variants?.[0]?.variantId;
    const warehouseId = options?.warehouseId || product.warehouses?.[0]?.warehouseId;
    
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json', 'x-session-id': sessionId };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const res = await fetch(`${BACKEND_URL}/api/v1/cart/${sessionId}/items`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          productId: product.id,
          variantId,
          warehouseId,
          quantity,
          cartVersion: cartSummary.version || 1,
        }),
      });
      if (res.ok) {
        const data: Cart = await res.json();
        setCartSummary(data);
      } else if (res.status === 409) {
        await refreshCart();
      }
    } catch (e) {
      console.error('[Cart] Failed to add to cart:', e);
      await refreshCart();
    } finally {
      setLoading(false);
      pendingAction.current = false;
    }
  }, [sessionId, token, refreshCart, cartSummary.version]);

  // ─── Remove from cart ───────────────────────────────────────────────────
  const removeFromCart = useCallback(async (productId: string) => {
    if (pendingAction.current) return;
    const item = cartSummary.items?.find(i => i.productId === productId || i.id === productId);
    if (!item) return;
    pendingAction.current = true;
    setLoading(true);
    try {
      const headers: Record<string, string> = { 'x-session-id': sessionId };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const res = await fetch(`${BACKEND_URL}/api/v1/cart/${sessionId}/items/${productId}?cartVersion=${cartSummary.version || 0}`, {
        method: 'DELETE',
        headers,
      });
      if (res.ok) {
        const data: Cart = await res.json();
        setCartSummary(data);
      } else if (res.status === 409) {
        alert('Your cart was updated elsewhere. Refreshing...');
        throw new Error('VERSION_CONFLICT');
      }
    } catch (e) {
      console.error('[Cart] Failed to remove from cart:', e);
      await refreshCart();
    } finally {
      setLoading(false);
      pendingAction.current = false;
    }
  }, [sessionId, token, cartSummary.items, cartSummary.version, refreshCart]);

  // ─── Update quantity ────────────────────────────────────────────────────
  const updateQuantity = useCallback(async (productId: string, quantity: number) => {
    if (pendingAction.current) return;
    pendingAction.current = true;
    setLoading(true);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json', 'x-session-id': sessionId };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const res = await fetch(`${BACKEND_URL}/api/v1/cart/${sessionId}/items/${productId}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ quantity, cartVersion: cartSummary.version }),
      });
      if (res.ok) {
        const data: Cart = await res.json();
        setCartSummary(data);
      } else if (res.status === 409) {
        alert('Your cart was updated elsewhere. Refreshing...');
        throw new Error('VERSION_CONFLICT');
      }
    } catch (e) {
      console.error('[Cart] Failed to update quantity:', e);
      await refreshCart();
    } finally {
      setLoading(false);
      pendingAction.current = false;
    }
  }, [sessionId, token, cartSummary.version, refreshCart]);

  // ─── Clear cart ─────────────────────────────────────────────────────────
  const clearCart = useCallback(async () => {
    if (pendingAction.current) return;
    pendingAction.current = true;
    setLoading(true);
    try {
      const headers: Record<string, string> = { 'x-session-id': sessionId };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const res = await fetch(`${BACKEND_URL}/api/v1/cart/${sessionId}?cartVersion=${cartSummary.version || 0}`, {
        method: 'DELETE',
        headers,
      });
      if (res.ok) {
        setCartSummary(defaultSummary);
      } else if (res.status === 409) {
        alert('Your cart was updated elsewhere. Refreshing...');
        throw new Error('VERSION_CONFLICT');
      }
    } catch (e) {
      console.error('[Cart] Failed to clear cart:', e);
      await refreshCart();
    } finally {
      setLoading(false);
      pendingAction.current = false;
    }
  }, [sessionId, token, cartSummary.version, refreshCart]);

  // ─── Derived values ─────────────────────────────────────────────────────
  const cart = cartSummary.items || [];
  const cartTotal = cartSummary.total || 0;
  const itemCount = cart.reduce((sum, i) => sum + i.quantity, 0);

  return (
    <CartContext.Provider value={{
      cart,
      cartSummary,
      loading,
      addToCart,
      removeFromCart,
      updateQuantity,
      clearCart,
      cartTotal,
      itemCount,
      refreshCart,
    }}>
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCart must be used within a CartProvider');
  return context;
};
