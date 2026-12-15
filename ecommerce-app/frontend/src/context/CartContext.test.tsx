import { render, screen, act, waitFor } from '@testing-library/react';
import React from 'react';
import { vi, describe, test, expect, beforeEach, afterEach } from 'vitest';
import { CartProvider, useCart } from './CartContext';
import { AuthProvider } from './AuthContext';

const TestComponent = () => {
  const { cart, addToCart, refreshCart } = useCart();
  return (
    <div>
      <div data-testid="item-count">{cart.length}</div>
      <button onClick={() => addToCart({ id: 'prod1' } as any)}>Add</button>
      <button onClick={() => refreshCart()}>Refresh</button>
    </div>
  );
};

describe('CartContext', () => {
  beforeEach(() => {
    // Mock fetch
    globalThis.fetch = vi.fn();
    // Mock window.alert
    window.alert = vi.fn();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  test('Should handle VERSION_CONFLICT and trigger refreshCart', async () => {
    // Initial load returns empty cart
    (globalThis.fetch as any).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ items: [], version: 1 }),
    });

    // Setup fetch to return 409 for the POST request
    (globalThis.fetch as any).mockResolvedValueOnce({
      ok: false,
      status: 409,
    });

    // The refreshCart triggered by the catch block returns the updated cart
    (globalThis.fetch as any).mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        items: [{ id: 'prod1', productId: 'prod1', quantity: 1 }],
        version: 2,
      }),
    });

    render(
      <AuthProvider>
        <CartProvider>
          <TestComponent />
        </CartProvider>
      </AuthProvider>
    );

    // Initial load fetch
    await waitFor(() => {
      expect(screen.getByTestId('item-count').textContent).toBe('0');
    });
    
    expect(screen.getByTestId('item-count').textContent).toBe('0');

    // Click Add
    act(() => {
      screen.getByText('Add').click();
    });

    // POST should happen, then it fails with 409, then refresh happens
    
    // UI should update based on the refreshed cart
    await waitFor(() => {
      expect(screen.getByTestId('item-count').textContent).toBe('1');
    });
  });
});
