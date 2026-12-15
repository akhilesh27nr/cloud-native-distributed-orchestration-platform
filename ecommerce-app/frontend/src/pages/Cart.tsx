import React from 'react';
import { Link } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { Trash2 } from 'lucide-react';
import { handleProductImageError, resolveProductImage } from '../utils/imageFallback';

export const Cart: React.FC = () => {
  const { cart, cartSummary, removeFromCart, updateQuantity, cartTotal, clearCart } = useCart();
  
  const tax = cartSummary?.tax || 0;
  const delivery = cartSummary?.deliveryFee || 0;
  const finalTotal = cartSummary?.total || cartTotal;

  if (cart.length === 0) {
    return (
      <div className="container" style={{ padding: '100px 20px', textAlign: 'center' }}>
        <h2>Your Cart is Empty</h2>
        <p>Looks like you haven't added anything yet.</p>
        <Link to="/products" className="btn-primary" style={{ display: 'inline-block', marginTop: '20px' }}>
          Continue Shopping
        </Link>
      </div>
    );
  }

  return (
    <div className="cart-page container" style={{ padding: '40px 20px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '30px' }}>
        <h1 style={{ margin: 0 }}>Shopping Cart ({cart.length} items)</h1>
        <button 
          onClick={() => {
            if (window.confirm('Are you sure you want to clear your cart?')) {
              clearCart();
            }
          }} 
          style={{ background: 'none', border: '1px solid #ef4444', color: '#ef4444', padding: '8px 16px', borderRadius: '8px', cursor: 'pointer' }}
        >
          Clear Cart
        </button>
      </div>
      
      <div className="cart-layout" style={{ display: 'flex', gap: '40px' }}>
        {/* Cart Items */}
        <div className="cart-items" style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {cart.map(item => (
            <div key={item.cartItemId || item.id} className="cart-item-card" style={{ display: 'flex', gap: '20px', padding: '20px', border: '1px solid #e2e8f0', borderRadius: '12px' }}>
              <img src={resolveProductImage(item.productImageSnapshot || item.imageUrl || item.images?.[0])} alt={item.name} onError={handleProductImageError} style={{ width: '120px', height: '120px', objectFit: 'cover', borderRadius: '8px' }} />
              
              <div className="item-details" style={{ flex: 1 }}>
                <h3 style={{ margin: '0 0 10px 0' }}>
                  <Link to={`/products/${item.slug}`}>{item.productNameSnapshot || item.name}</Link>
                </h3>
                <div style={{ color: '#4f46e5', fontWeight: 'bold', fontSize: '14px', marginBottom: '5px' }}>{item.brandSnapshot || item.brand}</div>
                {item.variantSnapshot && <div style={{ color: '#10b981', fontSize: '14px', marginBottom: '5px' }}>Variant: {item.variantSnapshot}</div>}
                <div style={{ color: '#64748b', fontSize: '12px', marginBottom: '5px' }}>SKU: {item.sku}</div>
                <div style={{ color: '#64748b', fontSize: '12px', marginBottom: '10px' }}>Warehouse: {item.warehouseId || 'N/A'}</div>
                <div style={{ fontSize: '20px', fontWeight: 'bold', marginBottom: '15px' }}>₹{item.price}</div>
                
                <div className="actions" style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
                  <div className="qty-selector" style={{ display: 'flex', alignItems: 'center', gap: '10px', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '2px' }}>
                    <button onClick={() => updateQuantity(item.productId || item.id, item.quantity - 1)} style={{ border: 'none', background: 'none', cursor: 'pointer', padding: '5px 10px' }}>-</button>
                    <span>{item.quantity}</span>
                    <button onClick={() => updateQuantity(item.productId || item.id, item.quantity + 1)} style={{ border: 'none', background: 'none', cursor: 'pointer', padding: '5px 10px' }}>+</button>
                  </div>
                  
                  <button onClick={() => removeFromCart(item.productId || item.id)} style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '5px' }}>
                    <Trash2 size={16} /> Remove
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Price Summary */}
        <div className="cart-summary" style={{ width: '350px', flexShrink: 0, padding: '30px', border: '1px solid #e2e8f0', borderRadius: '12px', height: 'fit-content' }}>
          <h3 style={{ margin: '0 0 20px 0', borderBottom: '1px solid #e2e8f0', paddingBottom: '15px' }}>Price Details</h3>
          
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '15px' }}>
            <span>Price ({cart.length} items)</span>
            <span>₹{cartTotal}</span>
          </div>
          
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '15px' }}>
            <span>Estimated Tax (GST 18%)</span>
            <span>₹{tax.toFixed(2)}</span>
          </div>
          
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '15px' }}>
            <span>Delivery Fee</span>
            <span style={{ color: delivery === 0 ? '#10b981' : 'inherit' }}>{delivery === 0 ? 'FREE' : `₹${delivery}`}</span>
          </div>
          
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '20px', paddingTop: '20px', borderTop: '1px dashed #e2e8f0', fontSize: '20px', fontWeight: 'bold' }}>
            <span>Total Amount</span>
            <span>₹{finalTotal.toFixed(2)}</span>
          </div>
          
          <Link to="/checkout" className="btn-primary" style={{ display: 'block', textAlign: 'center', marginTop: '30px', padding: '15px' }}>
            Proceed to Checkout
          </Link>
        </div>
      </div>
    </div>
  );
};
