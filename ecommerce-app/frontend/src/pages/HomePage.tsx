import React, { useEffect } from 'react';
import type { Product } from '../types';
import { Link } from 'react-router-dom';
import { Smartphone, Laptop, Shirt, Home as HomeIcon, Sparkles } from 'lucide-react';
import { ProductSlider } from '../components/product/ProductSlider';
import { trackPageView } from '../utils/analytics';
import { useProducts } from '../hooks/useProducts';

const CATEGORY_CARDS = [
  { name: 'Mobiles', icon: <Smartphone size={30} color="#4f46e5" /> },
  { name: 'Electronics', icon: <Laptop size={30} color="#4f46e5" /> },
  { name: 'Fashion', icon: <Shirt size={30} color="#4f46e5" /> },
  { name: 'Home', icon: <HomeIcon size={30} color="#4f46e5" /> },
  { name: 'Beauty', icon: <Sparkles size={30} color="#4f46e5" /> },
];

export const HomePage: React.FC = () => {
  const { products } = useProducts();

  useEffect(() => {
    trackPageView('home');
  }, []);

  const getProductsByCondition = (condition: (p: Product) => boolean) => 
    products.filter(condition).slice(0, 8); // Slice for slider

  return (
    <div className="homepage">
      {/* 1. Hero Banner */}
      <section className="hero-banner">
        <div className="container">
          <div className="hero-content">
            <h2>The Big Billion Sale</h2>
            <p>Up to 80% off on top brands</p>
            <Link to="/products" className="btn-primary" style={{ display: 'inline-block' }}>Shop Now</Link>
          </div>
        </div>
      </section>

      {/* 2. Categories */}
      <section className="category-icons container">
        {CATEGORY_CARDS.map(cat => (
          <Link key={cat.name} to={`/category/${cat.name.toLowerCase()}`} className="cat-icon-card">
            <div className="icon-circle" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{cat.icon}</div>
            <span>{cat.name}</span>
          </Link>
        ))}
      </section>

      <div className="container">
        {/* Sliders */}
        <ProductSlider title="Trending Products" products={getProductsByCondition(p => p.trending)} />
        <ProductSlider title="Deal of the Day" products={getProductsByCondition(p => p.discountPercentage > 40)} />
        <ProductSlider title="Best Sellers" products={getProductsByCondition(p => p.featured || p.reviewCount > 300)} />
        <ProductSlider title="New Arrivals" products={getProductsByCondition(p => p.newArrival)} />
        <ProductSlider title="Top Rated Products" products={getProductsByCondition(p => Number(p.rating) >= 4.5)} />
        
        {/* Category Specific Sliders */}
        <ProductSlider title="Mobile Deals" products={getProductsByCondition(p => p.category === 'Mobiles')} />
        <ProductSlider title="Electronics Offers" products={getProductsByCondition(p => p.category === 'Electronics')} />
        <ProductSlider title="Fashion Collection" products={getProductsByCondition(p => p.category === 'Fashion')} />
        <ProductSlider title="Home and Furniture" products={getProductsByCondition(p => p.category === 'Home')} />
        <ProductSlider title="Beauty and Personal Care" products={getProductsByCondition(p => p.category === 'Beauty')} />
        
        {/* Banner Section */}
        <section className="promo-banners">
          <div className="promo-card">
            <h3>Bank Offers</h3>
            <p>10% Instant Discount</p>
          </div>
          <div className="promo-card">
            <h3>Clearance Sale</h3>
            <p>Products Under ₹499</p>
          </div>
        </section>
      </div>
    </div>
  );
};
