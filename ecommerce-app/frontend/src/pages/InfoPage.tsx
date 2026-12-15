import React from 'react';
import { Link } from 'react-router-dom';

interface InfoProps {
  title: string;
  body: string;
}

export const InfoPage: React.FC<InfoProps> = ({ title, body }) => (
  <div className="container" style={{ padding: '48px 20px', maxWidth: '820px', minHeight: '55vh' }}>
    <h1 style={{ marginBottom: '16px' }}>{title}</h1>
    <p style={{ color: '#475569', lineHeight: 1.7, fontSize: '16px', marginBottom: '28px' }}>{body}</p>
    <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '20px' }}>
      <h3 style={{ margin: '0 0 8px 0' }}>Need help with an order?</h3>
      <p style={{ margin: '0 0 14px 0', color: '#64748b' }}>
        View order delivery status, manage saved addresses, or cancel eligible orders anytime from your account.
      </p>
      <Link to="/account/orders" className="btn-primary">Go to My Orders</Link>
    </div>
  </div>
);
