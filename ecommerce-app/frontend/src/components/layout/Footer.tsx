import React, { useState } from 'react';
import { Link } from 'react-router-dom';

export const Footer: React.FC = () => {
  const [email, setEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return;
    setSubscribed(true);
    setEmail('');
    setTimeout(() => setSubscribed(false), 3000);
  };

  return (
    <footer className="global-footer">
      <div className="container footer-grid">
        <div className="footer-section">
          <h3>About ShopSphere</h3>
          <Link to="/about">About Us</Link>
          <Link to="/careers">Careers</Link>
          <Link to="/press">Press</Link>
        </div>
        <div className="footer-section">
          <h3>Help</h3>
          <Link to="/help">Customer Support</Link>
          <Link to="/shipping-policy">Shipping Policy</Link>
          <Link to="/returns-policy">Returns Policy</Link>
          <Link to="/faq">FAQ</Link>
        </div>
        <div className="footer-section">
          <h3>Consumer Policy</h3>
          <Link to="/terms">Terms of Use</Link>
          <Link to="/privacy">Privacy Policy</Link>
        </div>
        <div className="footer-section">
          <h3>Newsletter</h3>
          <p>Subscribe for updates and offers</p>
          <form className="newsletter-form" onSubmit={handleSubscribe}>
            <input
              type="email"
              required
              placeholder="Email address"
              value={email}
              onChange={e => setEmail(e.target.value)}
            />
            <button type="submit" className="btn-primary">
              {subscribed ? 'Subscribed!' : 'Subscribe'}
            </button>
          </form>
        </div>
      </div>
      <div className="footer-bottom container">
        <p>&copy; {new Date().getFullYear()} ShopSphere Marketplace. All rights reserved.</p>
      </div>
    </footer>
  );
};
