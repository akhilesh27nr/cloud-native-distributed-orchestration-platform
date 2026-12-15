import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { ShoppingCart, Heart, User, Search, Menu, LogOut, LogIn, UserPlus } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { useWishlist } from '../../context/WishlistContext';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { NotificationCenter } from '../common/NotificationCenter';

export const Header: React.FC = () => {
  const { cart } = useCart();
  const { items: wishlistItems } = useWishlist();
  const { theme, toggleTheme } = useTheme();
  const { isAuthenticated, userName, logout, isInitialized } = useAuth();
  const [showCategories, setShowCategories] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);
  
  const [searchInput, setSearchInput] = useState(searchParams.get('q') || '');
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setSearchInput(searchParams.get('q') || '');
  }, [location.search]);

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setSearchInput(val);
    
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }
    
    typingTimeoutRef.current = setTimeout(() => {
      if (val.trim()) {
        navigate(`/products?q=${encodeURIComponent(val.trim())}`);
      } else {
        navigate('/products');
      }
    }, 500);
  };

  const handleSearchSubmit = () => {
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    if (searchInput.trim()) {
      navigate(`/products?q=${encodeURIComponent(searchInput.trim())}`);
    } else {
      navigate('/products');
    }
  };

  return (
    <header className="global-header">
      <div className="top-bar">
        <span>Free delivery above ₹499 | Daily deals</span>
        <div className="top-links">
          <Link to="/help">Customer Support</Link>
          <button onClick={toggleTheme}>
            {theme === 'light' ? 'Dark Mode' : 'Light Mode'}
          </button>
        </div>
      </div>
      
      <div className="main-header container">
        <Link to="/" className="brand">
          <h1>ShopSphere</h1>
        </Link>
        
        <div className="search-bar">
          <input 
            type="text" 
            placeholder="Search products, brands and categories..." 
            value={searchInput}
            onChange={handleSearchChange}
            onKeyDown={(e) => e.key === 'Enter' && handleSearchSubmit()}
          />
          <button onClick={handleSearchSubmit}><Search size={20} /></button>
        </div>
        
        <div className="header-actions">
          {isInitialized && isAuthenticated ? (
            <>
              <NotificationCenter />
              <Link to="/account"><User size={24} /> <span>{userName || 'Account'}</span></Link>
              <button onClick={logout} className="header-action-btn" style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                <LogOut size={24} /> <span>Logout</span>
              </button>
            </>
          ) : (
            <>
              <Link to="/login"><LogIn size={24} /> <span>Login</span></Link>
              <Link to="/register"><UserPlus size={24} /> <span>Sign Up</span></Link>
            </>
          )}
          <Link to="/wishlist" className="cart-icon">
            <Heart size={24} />
            {wishlistItems.length > 0 && <span className="cart-count">{wishlistItems.length}</span>}
            <span>Wishlist</span>
          </Link>
          <Link to="/cart" className="cart-icon">
            <ShoppingCart size={24} />
            <span className="cart-count">{cart.length}</span>
            <span>Cart</span>
          </Link>
        </div>
      </div>
      
      <nav className="category-nav">
        <div className="container" style={{ position: 'relative' }}>
          <div style={{ position: 'relative' }} onMouseLeave={() => setShowCategories(false)}>
            <button 
              className="all-categories" 
              onMouseEnter={() => setShowCategories(true)}
              onClick={() => setShowCategories(!showCategories)}
              style={{ background: 'var(--primary-color)', color: 'white', borderRadius: '4px', padding: '10px 20px' }}
            >
              <Menu size={20} /> All Categories
            </button>
            {showCategories && (
              <div style={{ position: 'absolute', top: '100%', left: 0, width: '260px', background: 'var(--bg-card)', border: '1px solid var(--border)', boxShadow: '0 10px 30px rgba(0,0,0,0.1)', zIndex: 1000, display: 'flex', flexDirection: 'column' }}>
                <Link to="/category/mobiles" style={{ padding: '15px 20px', borderBottom: '1px solid var(--border)', width: '100%' }}>📱 Mobiles</Link>
                <Link to="/category/electronics" style={{ padding: '15px 20px', borderBottom: '1px solid var(--border)', width: '100%' }}>💻 Electronics</Link>
                <Link to="/category/fashion" style={{ padding: '15px 20px', borderBottom: '1px solid var(--border)', width: '100%' }}>👗 Fashion</Link>
                <Link to="/category/home" style={{ padding: '15px 20px', borderBottom: '1px solid var(--border)', width: '100%' }}>🏡 Home & Furniture</Link>
                <Link to="/category/beauty" style={{ padding: '15px 20px', width: '100%' }}>✨ Beauty</Link>
              </div>
            )}
          </div>
          <Link to="/category/mobiles">Mobiles</Link>
          <Link to="/category/electronics">Electronics</Link>
          <Link to="/category/fashion">Fashion</Link>
          <Link to="/category/home">Home</Link>
          <Link to="/category/beauty">Beauty</Link>
          <Link to="/offers" className="offers-link">Offers</Link>
        </div>
      </nav>
    </header>
  );
};
