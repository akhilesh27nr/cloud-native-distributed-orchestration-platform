import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { useWishlist } from '../context/WishlistContext';
import { ShoppingCart, Heart, Share2, ShieldCheck, Truck, Check } from 'lucide-react';
import { trackProductView } from '../utils/analytics';
import { useProduct } from '../hooks/useProducts';
import { handleProductImageError, resolveProductImage } from '../utils/imageFallback';
import allReviews from '../data/reviews.json';

export const ProductDetails: React.FC = () => {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { addToCart } = useCart();
  const { isWishlisted, toggleWishlist } = useWishlist();
  const [activeImg, setActiveImg] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [activeTab, setActiveTab] = useState('description');
  const [addedFeedback, setAddedFeedback] = useState(false);
  const [sharedFeedback, setSharedFeedback] = useState(false);
  
  const { product, loading, error } = useProduct(slug);

  const [selectedVariantId, setSelectedVariantId] = useState<string | undefined>();
  const [selectedWarehouseId, setSelectedWarehouseId] = useState<string | undefined>();

  useEffect(() => {
    if (product) {
      if (product.variants?.length > 0 && !selectedVariantId) {
        setSelectedVariantId(product.variants[0].variantId);
      }
      if (product.warehouses && product.warehouses.length > 0 && !selectedWarehouseId) {
        setSelectedWarehouseId(product.warehouses[0].warehouseId);
      }
      
      const vId = selectedVariantId || (product.variants?.length > 0 ? product.variants[0].variantId : undefined);
      const vSku = product.variants?.find(v => v.variantId === vId)?.sku || product.sku;
      trackProductView(product.id, product.name, product.brand, vSku, vId);
    }
  }, [product, selectedVariantId, selectedWarehouseId]);

  const selectedVariant = product?.variants?.find(v => v.variantId === selectedVariantId) || product?.variants?.[0];
  const selectedWarehouse = product?.warehouses?.find(w => w.warehouseId === selectedWarehouseId) || product?.warehouses?.[0];
  const price = selectedVariant?.price || product?.price;
  const sku = selectedVariant?.sku || product?.sku;
  const stock = selectedWarehouse ? product?.variants?.find(v => v.variantId === selectedVariantId)?.stockQuantity : product?.stock;


  if (loading) {
    return <div className="container" style={{ padding: '40px 0' }}><p>Loading product...</p></div>;
  }
  if (!product || error) {
    return <div className="container" style={{ padding: '40px 0' }}><h2>Product Not Found</h2></div>;
  }

  return (
    <div className="product-details container" style={{ padding: '40px 20px' }}>
      <div className="breadcrumbs" style={{ marginBottom: '20px', color: '#64748b' }}>
        Home &gt; {product.category} &gt; {product.brand} &gt; {product.name}
      </div>

      <div className="pdp-layout" style={{ display: 'flex', gap: '40px' }}>
        {/* Gallery */}
        <div className="pdp-gallery" style={{ width: '400px', flexShrink: 0 }}>
          <div className="main-image" style={{ width: '100%', aspectRatio: '1', border: '1px solid #e2e8f0', borderRadius: '12px', overflow: 'hidden' }}>
            <img src={resolveProductImage(product.images[activeImg] || product.imageUrl)} alt={product.name} onError={handleProductImageError} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          </div>
          <div className="thumbnail-list" style={{ display: 'flex', gap: '10px', marginTop: '10px' }}>
            {product.images.map((img, idx) => (
              <div 
                key={idx} 
                className={`thumb ${idx === activeImg ? 'active' : ''}`}
                style={{ width: '60px', height: '60px', border: idx === activeImg ? '2px solid #4f46e5' : '1px solid #e2e8f0', cursor: 'pointer', borderRadius: '8px', overflow: 'hidden' }}
                onClick={() => setActiveImg(idx)}
              >
                <img src={resolveProductImage(img)} alt={`${product.name} view ${idx + 1}`} onError={handleProductImageError} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              </div>
            ))}
          </div>
        </div>

        {/* Info */}
        <div className="pdp-info" style={{ flex: 1 }}>
          <h1 style={{ fontSize: '28px', margin: '0 0 10px 0' }}>{product.name}</h1>
          <div className="brand" style={{ color: '#4f46e5', fontWeight: 'bold', marginBottom: '5px' }}>{product.brand}</div>
          <div className="sku" style={{ color: '#64748b', fontSize: '14px', marginBottom: '5px' }}>SKU: {sku}</div>
          {selectedVariant?.weightGrams && <div className="weight" style={{ color: '#64748b', fontSize: '14px', marginBottom: '10px' }}>Weight: {selectedVariant.weightGrams / 1000} kg</div>}
          
          <div className="rating" style={{ display: 'flex', gap: '10px', alignItems: 'center', marginBottom: '20px' }}>
            <span style={{ background: '#10b981', color: 'white', padding: '4px 8px', borderRadius: '4px', fontWeight: 'bold' }}>{product.rating} ★</span>
            <span style={{ color: '#64748b' }}>{product.reviewCount} Ratings & Reviews</span>
          </div>
          
          <div className="price-box" style={{ marginBottom: '30px' }}>
            <span style={{ fontSize: '32px', fontWeight: 'bold' }}>₹{price ?? product.price}</span>
            {price !== undefined && product.originalPrice > price && (
              <>
                <span style={{ textDecoration: 'line-through', color: '#64748b', marginLeft: '15px' }}>₹{product.originalPrice}</span>
                <span style={{ color: '#10b981', fontWeight: 'bold', marginLeft: '15px' }}>{product.discountPercentage}% off</span>
              </>
            )}
          </div>
          
          {product.variants && product.variants.length > 0 && (
            <div className="variants" style={{ marginBottom: '20px' }}>
              <h3 style={{ marginBottom: '10px' }}>Select Variant</h3>
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                {product.variants.map(v => (
                  <button
                    key={v.variantId}
                    onClick={() => setSelectedVariantId(v.variantId)}
                    style={{
                      padding: '10px 15px',
                      border: selectedVariantId === v.variantId ? '2px solid #4f46e5' : '1px solid #e2e8f0',
                      borderRadius: '8px',
                      background: selectedVariantId === v.variantId ? '#eef2ff' : 'white',
                      cursor: 'pointer'
                    }}
                  >
                    {v.variantName}
                  </button>
                ))}
              </div>
            </div>
          )}

          {stock !== undefined && (
            <div style={{ marginBottom: '20px', fontSize: '14px', color: stock > 0 ? '#059669' : '#dc2626', fontWeight: 600 }}>
              {stock > 0 ? `In Stock (${stock} available) — Fast Delivery` : 'Currently Out of Stock'}
            </div>
          )}

          <div className="highlights" style={{ marginBottom: '30px' }}>
            <h3>Highlights</h3>
            <ul style={{ paddingLeft: '20px', lineHeight: '1.8' }}>
              {product.highlights.map((h, i) => <li key={i}>{h}</li>)}
            </ul>
          </div>

          <div className="actions" style={{ display: 'flex', gap: '20px', marginBottom: '30px', alignItems: 'center' }}>
            <div className="qty-selector" style={{ display: 'flex', alignItems: 'center', gap: '10px', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '5px' }}>
              <button onClick={() => setQuantity(Math.max(1, quantity - 1))} style={{ border: 'none', background: 'none', cursor: 'pointer', padding: '5px 10px' }}>-</button>
              <span>{quantity}</span>
              <button onClick={() => setQuantity(quantity + 1)} style={{ border: 'none', background: 'none', cursor: 'pointer', padding: '5px 10px' }}>+</button>
            </div>
            
            <button 
              className="btn-primary" 
              style={{ flex: 1, padding: '15px', fontSize: '18px', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '10px' }}
              onClick={async () => {
                await addToCart(product, quantity, {
                  variantId: selectedVariantId,
                  warehouseId: selectedWarehouseId,
                });
                setAddedFeedback(true);
                setTimeout(() => setAddedFeedback(false), 1800);
              }}
            >
              {addedFeedback ? <Check /> : <ShoppingCart />} {addedFeedback ? 'Added to Cart' : 'Add to Cart'}
            </button>
            <button
              className="btn-primary"
              style={{ flex: 1, padding: '15px', fontSize: '18px', background: '#f59e0b' }}
              onClick={async () => {
                await addToCart(product, quantity, {
                  variantId: selectedVariantId,
                  warehouseId: selectedWarehouseId,
                });
                navigate('/checkout');
              }}
            >
              Buy Now
            </button>
            <button
              className="btn-icon"
              aria-label="Toggle wishlist"
              onClick={() => toggleWishlist(product)}
              style={{
                padding: '15px',
                border: '1px solid #e2e8f0',
                borderRadius: '8px',
                background: isWishlisted(product.id) ? '#fef2f2' : 'white',
                color: isWishlisted(product.id) ? '#ef4444' : 'inherit',
                cursor: 'pointer',
              }}
            >
              <Heart fill={isWishlisted(product.id) ? 'currentColor' : 'none'} />
            </button>
            <button
              className="btn-icon"
              aria-label="Share product link"
              onClick={() => {
                navigator.clipboard?.writeText(window.location.href).catch(() => {});
                setSharedFeedback(true);
                setTimeout(() => setSharedFeedback(false), 1800);
              }}
              style={{ padding: '15px', border: '1px solid #e2e8f0', borderRadius: '8px', cursor: 'pointer', background: 'white' }}
            >
              {sharedFeedback ? <Check color="#10b981" /> : <Share2 />}
            </button>
          </div>

          <div className="delivery-info" style={{ display: 'flex', gap: '30px', padding: '20px', background: '#f8fafc', borderRadius: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}><Truck color="#4f46e5" /> {product.deliveryEstimate}</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}><ShieldCheck color="#10b981" /> 1 Year Warranty</div>
          </div>
        </div>
      </div>
      
      {/* Tabs */}
      <div className="pdp-tabs" style={{ marginTop: '50px', borderTop: '1px solid #e2e8f0' }}>
        <div className="tab-headers" style={{ display: 'flex', gap: '30px', borderBottom: '1px solid #e2e8f0', marginBottom: '30px' }}>
          {['description', 'specifications', 'reviews'].map(tab => (
            <button 
              key={tab}
              onClick={() => setActiveTab(tab)}
              style={{
                padding: '15px 0',
                background: 'none',
                border: 'none',
                borderBottom: activeTab === tab ? '3px solid #4f46e5' : '3px solid transparent',
                color: activeTab === tab ? '#4f46e5' : '#64748b',
                fontWeight: activeTab === tab ? 'bold' : 'normal',
                cursor: 'pointer',
                textTransform: 'capitalize',
                fontSize: '16px'
              }}
            >
              {tab}
            </button>
          ))}
        </div>
        
        <div className="tab-content">
          {activeTab === 'description' && <p style={{ lineHeight: '1.8' }}>{product.fullDescription}</p>}
          {activeTab === 'specifications' && (
            <table style={{ width: '100%', maxWidth: '600px', borderCollapse: 'collapse' }}>
              <tbody>
                {Object.entries(product.specifications).map(([k, v]) => (
                  <tr key={k} style={{ borderBottom: '1px solid #e2e8f0' }}>
                    <td style={{ padding: '15px', color: '#64748b', width: '200px' }}>{k}</td>
                    <td style={{ padding: '15px', fontWeight: '500' }}>{v}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {activeTab === 'reviews' && (() => {
            const productReviews = (allReviews as any[]).filter(r => r.productId === product.id);
            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', maxWidth: '640px' }}>
                <div style={{ padding: '16px', background: '#f8fafc', borderRadius: '8px', display: 'flex', alignItems: 'center', gap: '16px' }}>
                  <span style={{ fontSize: '28px', fontWeight: 700, color: '#10b981' }}>{product.rating} ★</span>
                  <span style={{ color: '#64748b' }}>Based on {product.reviewCount} verified customer ratings</span>
                </div>
                {productReviews.length === 0 ? (
                  <p style={{ color: '#64748b' }}>Verified buyers rated this product {product.rating} out of 5 stars.</p>
                ) : (
                  productReviews.map(rev => (
                    <div key={rev.id} style={{ padding: '16px', border: '1px solid #e2e8f0', borderRadius: '8px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                        <strong>{rev.title}</strong>
                        <span style={{ color: '#f59e0b', fontWeight: 700 }}>{rev.rating} ★</span>
                      </div>
                      <p style={{ margin: '0 0 8px 0', color: '#334155' }}>{rev.comment}</p>
                      <div style={{ fontSize: '12px', color: '#64748b' }}>Verified Buyer • {new Date(rev.date).toLocaleDateString()}</div>
                    </div>
                  ))
                )}
              </div>
            );
          })()}
        </div>
      </div>
    </div>
  );
};
