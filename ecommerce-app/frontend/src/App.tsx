import React, { useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, useLocation } from 'react-router-dom';
import { getOrCreateShopSessionId, notifySessionActivity } from './utils/session';
import { AppProviders } from './context/AppProviders';
import { Layout } from './components/layout/Layout';
import { HomePage } from './pages/HomePage';
import { ProductListing } from './pages/ProductListing';
import { ProductDetails } from './pages/ProductDetails';
import { Cart } from './pages/Cart';
import { Checkout } from './pages/Checkout';
import { OrderSuccess } from './pages/OrderSuccess';
import { AccountDashboard } from './pages/account/AccountDashboard';
import { WishlistSection } from './pages/account/WishlistSection';
import { Offers } from './pages/Offers';
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { InfoPage } from './pages/InfoPage';

const NotFoundPage: React.FC = () => (
  <div className="container" style={{ padding: '60px 20px', minHeight: '55vh', textAlign: 'center' }}>
    <h2>Page Not Found</h2>
    <p style={{ color: '#64748b', marginBottom: '20px' }}>The page you requested could not be found.</p>
    <Link to="/" className="btn-primary">Return Home</Link>
  </div>
);

function derivePageAction(pathname: string, search: string): string {
  const params = new URLSearchParams(search);
  const category = params.get('category');
  const q = params.get('q');
  if (pathname === '/') return 'Browsing Home';
  if (pathname.startsWith('/products/')) return 'Viewing Product Details';
  if (pathname.startsWith('/products') || pathname.startsWith('/category')) {
    if (q) return `Searching "${q}"`;
    if (category) return `Browsing ${category}`;
    return 'Browsing Catalog';
  }
  if (pathname.startsWith('/offers')) return 'Viewing Offers';
  if (pathname.startsWith('/cart')) return 'Viewing Cart';
  if (pathname.startsWith('/wishlist')) return 'Viewing Wishlist';
  if (pathname.startsWith('/checkout')) return 'In Checkout';
  if (pathname.startsWith('/order-success')) return 'Order Confirmed';
  if (pathname.startsWith('/account')) return 'Managing Account';
  if (pathname.startsWith('/login')) return 'Signing In';
  if (pathname.startsWith('/register')) return 'Creating Account';
  return `Viewing ${pathname}`;
}

const SessionActivityTracker: React.FC = () => {
  const location = useLocation();

  useEffect(() => {
    getOrCreateShopSessionId();
    const page = `${location.pathname}${location.search}`;
    const action = derivePageAction(location.pathname, location.search);
    notifySessionActivity(page, action);

    const interval = window.setInterval(() => {
      if (!document.hidden) {
        notifySessionActivity(page, action);
      }
    }, 20000);

    return () => window.clearInterval(interval);
  }, [location.pathname, location.search]);

  return null;
};

function App() {
  return (
    <AppProviders>
      <Router>
        <SessionActivityTracker />
        <Routes>
          <Route path="/" element={<Layout />}>
            <Route index element={<HomePage />} />
            <Route path="products" element={<ProductListing />} />
            <Route path="products/:slug" element={<ProductDetails />} />
            <Route path="category/:slug" element={<ProductListing />} />
            <Route path="search" element={<ProductListing />} />
            <Route path="offers" element={<Offers />} />
            <Route path="cart" element={<Cart />} />
            <Route path="wishlist" element={<WishlistSection standalone />} />
            <Route path="checkout" element={<Checkout />} />
            <Route path="order-success/:orderId" element={<OrderSuccess />} />
            <Route path="login" element={<LoginPage />} />
            <Route path="register" element={<RegisterPage />} />
            <Route path="account/*" element={<AccountDashboard />} />
            <Route path="help" element={<InfoPage title="Customer Support" body="ShopSphere Customer Support is available 24/7 for order assistance, delivery updates, and returns." />} />
            <Route path="about" element={<InfoPage title="About ShopSphere" body="ShopSphere connects shoppers with trusted brands, fast delivery, and seamless customer care across India." />} />
            <Route path="shipping-policy" element={<InfoPage title="Shipping Policy" body="Enjoy free shipping on all orders above ₹499. Standard delivery takes 2–4 business days." />} />
            <Route path="returns-policy" element={<InfoPage title="Returns & Refunds Policy" body="Eligible items can be cancelled or returned within 7 days of delivery with hassle-free pickup." />} />
            <Route path="faq" element={<InfoPage title="Frequently Asked Questions" body="Track orders directly under My Account -> My Orders. Manage delivery addresses and payment methods anytime at checkout." />} />
            <Route path="terms" element={<InfoPage title="Terms of Use" body="All orders placed on ShopSphere are subject to product availability and standard marketplace guidelines." />} />
            <Route path="privacy" element={<InfoPage title="Privacy Policy" body="Your contact and address information is encrypted and used strictly to deliver your orders." />} />
            <Route path="careers" element={<InfoPage title="Careers at ShopSphere" body="We are growing fast across engineering, catalog operations, and customer experience." />} />
            <Route path="press" element={<InfoPage title="Press & Media" body="Explore recent milestones and announcements from the ShopSphere Marketplace team." />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </Router>
    </AppProviders>
  );
}

export default App;
