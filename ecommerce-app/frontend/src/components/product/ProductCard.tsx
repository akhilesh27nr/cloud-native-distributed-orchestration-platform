import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ShoppingCart, Heart, Star, Check } from 'lucide-react';
import { Product } from '../../types';
import { useCart } from '../../context/CartContext';
import { useWishlist } from '../../context/WishlistContext';
import { handleProductImageError, resolveProductImage } from '../../utils/imageFallback';

interface Props {
  product: Product;
}

export const ProductCard: React.FC<Props> = ({ product }) => {
  const { addToCart } = useCart();
  const { isWishlisted, toggleWishlist } = useWishlist();
  const [justAdded, setJustAdded] = useState(false);

  const wishlisted = isWishlisted(product.id);

  const handleAddToCart = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    await addToCart(product, 1);
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1500);
  };

  const handleToggleWishlist = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    await toggleWishlist(product);
  };

  return (
    <div className="product-card">
      <Link to={`/products/${product.slug}`} className="product-image-wrap">
        <img
          src={resolveProductImage(product.images?.[0] || product.imageUrl)}
          alt={product.name}
          onError={handleProductImageError}
        />
        {product.discountPercentage > 0 && (
          <span className="badge-discount">{product.discountPercentage}% OFF</span>
        )}
      </Link>

      <div className="product-info">
        <div className="brand">{product.brand}</div>
        <Link to={`/products/${product.slug}`} className="name line-clamp">
          {product.name}
        </Link>

        <div className="rating" style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          <span className="star" style={{ display: 'inline-flex', alignItems: 'center' }}>
            <Star size={14} fill="currentColor" />
          </span>
          <span>{product.rating}</span>
          <span>({product.reviewCount})</span>
        </div>

        <div className="price-row">
          <span className="current-price">₹{product.price}</span>
          {product.originalPrice > product.price && (
            <span className="original-price">₹{product.originalPrice}</span>
          )}
        </div>

        <div className="actions">
          <button type="button" className="btn-primary" onClick={handleAddToCart}>
            {justAdded ? <Check size={16} /> : <ShoppingCart size={16} />}
            <span>{justAdded ? 'Added' : 'Add'}</span>
          </button>
          <button
            type="button"
            onClick={handleToggleWishlist}
            aria-label={wishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
            style={{
              padding: '8px',
              borderRadius: '8px',
              border: '1px solid var(--border)',
              background: wishlisted ? '#fef2f2' : 'var(--bg-card)',
              color: wishlisted ? '#ef4444' : 'var(--text-muted)',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Heart size={18} fill={wishlisted ? 'currentColor' : 'none'} />
          </button>
        </div>
      </div>
    </div>
  );
};
