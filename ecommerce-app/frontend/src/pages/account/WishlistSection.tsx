import React from 'react';
import { Link } from 'react-router-dom';
import { Heart, ShoppingCart, Trash2 } from 'lucide-react';
import { useWishlist } from '../../context/WishlistContext';
import { useCart } from '../../context/CartContext';
import { handleProductImageError, resolveProductImage } from '../../utils/imageFallback';

export const WishlistSection: React.FC<{ standalone?: boolean }> = ({ standalone = false }) => {
  const { items, loading, removeFromWishlist } = useWishlist();
  const { addToCart } = useCart();

  return (
    <div className={standalone ? 'container' : undefined} style={standalone ? { padding: '40px 20px', minHeight: '60vh' } : undefined}>
      <h2 style={{ marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '10px' }}>
        <Heart size={24} color="#ef4444" fill="#ef4444" /> My Wishlist ({items.length})
      </h2>

      {loading ? (
        <p style={{ color: '#64748b' }}>Loading wishlist...</p>
      ) : items.length === 0 ? (
        <div style={{ padding: '40px', textAlign: 'center', border: '1px solid #e2e8f0', borderRadius: '12px', background: '#f8fafc' }}>
          <p style={{ color: '#64748b', marginBottom: '16px' }}>Your wishlist is empty. Tap the heart icon on any product to save it for later.</p>
          <Link to="/products" className="btn-primary">Explore Products</Link>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: '20px' }}>
          {items.map(product => (
            <div key={product.id} style={{ border: '1px solid #e2e8f0', borderRadius: '12px', overflow: 'hidden', background: '#fff', display: 'flex', flexDirection: 'column' }}>
              <Link to={`/products/${product.slug}`} style={{ aspectRatio: '1', background: '#f1f5f9', display: 'block' }}>
                <img
                  src={resolveProductImage(product.images?.[0] || product.imageUrl)}
                  alt={product.name}
                  onError={handleProductImageError}
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              </Link>
              <div style={{ padding: '14px', display: 'flex', flexDirection: 'column', gap: '8px', flex: 1 }}>
                <div style={{ fontSize: '12px', color: '#64748b' }}>{product.brand}</div>
                <Link to={`/products/${product.slug}`} style={{ fontWeight: 600, fontSize: '15px', color: 'inherit' }}>
                  {product.name}
                </Link>
                <div style={{ fontSize: '18px', fontWeight: 700, marginTop: 'auto' }}>₹{product.price}</div>
                <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
                  <button
                    className="btn-primary"
                    style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', padding: '8px' }}
                    onClick={async () => {
                      await addToCart(product, 1);
                      await removeFromWishlist(product.id);
                    }}
                  >
                    <ShoppingCart size={15} /> Move to Cart
                  </button>
                  <button
                    onClick={() => removeFromWishlist(product.id)}
                    aria-label="Remove from wishlist"
                    style={{ padding: '8px 10px', borderRadius: '8px', border: '1px solid #e2e8f0', background: '#fff', color: '#ef4444', cursor: 'pointer' }}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
