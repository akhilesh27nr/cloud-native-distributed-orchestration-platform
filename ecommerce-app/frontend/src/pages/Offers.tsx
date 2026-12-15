import React, { useState, useEffect } from 'react';
import { Product } from '../types';
import { ProductCard } from '../components/product/ProductCard';
import { ProductSlider } from '../components/product/ProductSlider';
import { useProducts } from '../hooks/useProducts';
import { Tag, Zap, Clock, Gift } from 'lucide-react';

export const Offers: React.FC = () => {
  const { products, loading } = useProducts({ size: 100 });

  if (loading) return <div className="container" style={{ padding: '40px', textAlign: 'center' }}>Loading Offers...</div>;

  const clearanceOffers = products.filter(p => p.discountPercentage >= 60);
  const flashSale = products.filter(p => p.discountPercentage >= 40 && p.discountPercentage < 60);
  const bankOffers = products.filter(p => p.price > 10000 && p.discountPercentage > 10);

  return (
    <div className="offers-page">
      {/* Offers Hero Banner */}
      <section className="offers-hero" style={{ 
        background: 'linear-gradient(135deg, #ea580c 0%, #f97316 100%)', 
        color: 'white', 
        padding: '60px 20px', 
        textAlign: 'center',
        marginBottom: '40px'
      }}>
        <div className="container">
          <h1 style={{ fontSize: '42px', margin: '0 0 15px 0', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '15px' }}>
            <Tag size={40} /> Mega Offers Zone
          </h1>
          <p style={{ fontSize: '20px', margin: 0, opacity: 0.9 }}>Unbeatable deals, crazy discounts, and bank offers all in one place!</p>
        </div>
      </section>

      <div className="container">
        {/* Deal Categories */}
        <div className="deal-categories" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '20px', marginBottom: '50px' }}>
          <div style={{ background: '#fef3c7', border: '1px solid #fde68a', padding: '30px', borderRadius: '12px', textAlign: 'center' }}>
            <Zap size={40} color="#d97706" style={{ marginBottom: '15px' }} />
            <h3 style={{ margin: '0 0 10px 0', color: '#b45309' }}>Flash Sale</h3>
            <p style={{ margin: 0, color: '#d97706' }}>40% - 60% OFF</p>
          </div>
          <div style={{ background: '#fee2e2', border: '1px solid #fecaca', padding: '30px', borderRadius: '12px', textAlign: 'center' }}>
            <Clock size={40} color="#b91c1c" style={{ marginBottom: '15px' }} />
            <h3 style={{ margin: '0 0 10px 0', color: '#991b1b' }}>Clearance</h3>
            <p style={{ margin: 0, color: '#b91c1c' }}>60%+ OFF on Stock Clearance</p>
          </div>
          <div style={{ background: '#e0e7ff', border: '1px solid #c7d2fe', padding: '30px', borderRadius: '12px', textAlign: 'center' }}>
            <Gift size={40} color="#4338ca" style={{ marginBottom: '15px' }} />
            <h3 style={{ margin: '0 0 10px 0', color: '#3730a3' }}>Bank Offers</h3>
            <p style={{ margin: 0, color: '#4338ca' }}>Extra 10% OFF on Credit Cards</p>
          </div>
        </div>

        {/* Sliders for Top Deals */}
        <div style={{ marginBottom: '40px' }}>
          <h2 style={{ display: 'flex', alignItems: 'center', gap: '10px', color: '#b91c1c' }}><Clock size={24} /> Clearance Sale (60%+ OFF)</h2>
          <div className="slider-container" style={{ paddingBottom: '20px' }}>
            {clearanceOffers.slice(0, 10).map(p => <ProductCard key={p.id} product={p} />)}
          </div>
        </div>

        <div style={{ marginBottom: '40px' }}>
          <h2 style={{ display: 'flex', alignItems: 'center', gap: '10px', color: '#d97706' }}><Zap size={24} /> Flash Sale (40% - 60% OFF)</h2>
          <div className="slider-container" style={{ paddingBottom: '20px' }}>
            {flashSale.slice(0, 10).map(p => <ProductCard key={p.id} product={p} />)}
          </div>
        </div>

        {/* All Offers Grid */}
        <h2 style={{ marginBottom: '20px', paddingBottom: '10px', borderBottom: '2px solid #e2e8f0' }}>All Discounted Products</h2>
        <div className="product-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '20px', marginBottom: '60px' }}>
          {products.filter(p => p.discountPercentage > 0).sort((a, b) => b.discountPercentage - a.discountPercentage).map(p => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      </div>
    </div>
  );
};
