import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Product } from '../../types';
import { ProductCard } from './ProductCard';

interface Props {
  title: string;
  products: Product[];
}

export const ProductSlider: React.FC<Props> = ({ title, products }) => {
  const navigate = useNavigate();
  return (
    <section className="product-slider-section">
      <div className="section-header">
        <h2>{title}</h2>
        <button className="view-all" onClick={() => navigate('/products')}>View All</button>
      </div>
      <div className="slider-container">
        {products.map(p => (
          <ProductCard key={p.id} product={p} />
        ))}
      </div>
    </section>
  );
};
